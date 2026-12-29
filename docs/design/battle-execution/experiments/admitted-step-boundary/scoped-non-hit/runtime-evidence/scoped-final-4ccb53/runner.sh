set -eu
out=/srv/logs/1349-core-nonhit-scoped-final-4ccb53
mkdir -p "$out"
{
  git rev-parse HEAD 'HEAD^{tree}'
  git status --short
  git diff --binary
  node --version
  pnpm --version
  uname -srm
} >"$out/metadata.txt"
. scripts/resource-lock-owner.sh
record() {
  local name=$1 want=$2 rc=0
  shift 2
  printf '%q ' "$@" >"$out/$name.command"
  with_resource_lock_owner scripts/with-resource-lock.sh broad "$@" >"$out/$name.log" 2>&1 || rc=$?
  printf '%s\n' "$rc" >"$out/$name.exit"
  test "$rc" -eq "$want"
}
runtime=(pnpm --filter @dnd/battle-runtime exec vitest run src/ordinary-move-spike-core-return.test.ts --maxWorkers=1 --bail=1)
fixture=(pnpm exec tsx docs/design/battle-execution/experiments/admitted-step-boundary/non-hit-damage-fixture.ts)
kernel=packages/battle-runtime/src/non-hit-damage.ts
owner=packages/battle-runtime/src/battle-reducer/movement-procedures.ts
transaction=packages/battle-runtime/src/battle-runtime-transaction.ts
cp "$transaction" "$out/transaction.original"
cp "$kernel" "$out/kernel.original"
cp "$owner" "$out/owner.original"
finish() {
  rc=$?
  cp "$out/transaction.original" "$transaction"
  cp "$out/kernel.original" "$kernel"
  cp "$out/owner.original" "$owner"
  printf '%s\n' "$rc" >"$out/exit.txt"
  tar -czf "$out.tar.gz" -C /srv/logs 1349-core-nonhit-scoped-final-4ccb53
}
trap finish EXIT
expected=4ccb53630424ca4a5711feebb15265de3fadb677
test "$(git rev-parse HEAD)" = "$expected"
test -z "$(git status --porcelain)"
record complexity 0 pnpm check:complexity
record runtime 0 "${runtime[@]}"
record fixture 0 "${fixture[@]}"
sed -i 's/applied.receipt.amount > 0/applied.receipt.hpLoss > 0/' "$kernel"
git diff -- "$kernel" >"$out/shared-mutant.patch"
record shared-selected 1 "${runtime[@]}" -t 'retains the scoped Move damage callee'
rg -F 'Expected afterDamage decision, got settled.' "$out/shared-selected.log"
record shared-fixture 1 "${fixture[@]}"
rg -F 'A positive amount must notify after Temporary HP absorbs it' "$out/shared-fixture.log"
record shared-retained 0 "${runtime[@]}" -t 'offers Ready after Spike|shares the non-hit decision'
cp "$out/kernel.original" "$kernel"
sed -i 's/damage.amount <= 0/damage.hpLoss <= 0/' "$owner"
git diff -- "$owner" >"$out/legacy-mutant.patch"
record legacy-only 1 "${runtime[@]}" -t 'offers Ready after Spike'
rg -F 'Expected afterDamage decision, got settled.' "$out/legacy-only.log"
record legacy-selected 0 "${runtime[@]}" -t 'retains the scoped Move damage callee|shares the non-hit decision'
record legacy-fixture 0 "${fixture[@]}"
cp "$out/owner.original" "$owner"
python3 - "$transaction" <<'PY_MUTATION'
from pathlib import Path
import sys
p = Path(sys.argv[1])
s = p.read_text()
loop = """    for (const retained of continuation.sessions) {
      yield* validateRetainedSession(retained);
    }
"""
assert s.count(loop) == 1
p.write_text(s.replace(loop, ""))
PY_MUTATION
git diff -- "$transaction" >"$out/retained-validation-mutant.patch"
record retained-validation-mutant 1 "${runtime[@]}" -t 'refuses a retained Spike Growth whose casting is missing'
rg -F 'Saved lasting spell has no retained casting.' "$out/retained-validation-mutant.log"
cp "$out/transaction.original" "$transaction"
record typecheck 0 pnpm --filter @dnd/battle-runtime typecheck
test "$(git rev-parse HEAD)" = "$expected"
test -z "$(git status --porcelain)"
