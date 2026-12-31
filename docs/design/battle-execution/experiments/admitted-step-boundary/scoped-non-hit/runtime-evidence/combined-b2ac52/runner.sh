set -eu
out=/srv/logs/1349-core-nonhit-combined-b2ac52
mkdir -p "$out"
finish() {
  rc=$?
  git rev-parse HEAD 'HEAD^{tree}' >"$out/after.txt"
  git status --porcelain >>"$out/after.txt"
  printf '%s\n' "$rc" >"$out/exit.txt"
  tar -czf "$out.tar.gz" -C /srv/logs 1349-core-nonhit-combined-b2ac52
}
trap finish EXIT
expected=b2ac5224ec68b40fb3a533e9c25f866924b34486
guard() {
  test "$(git rev-parse HEAD)" = "$expected"
  test -z "$(git status --porcelain)"
}
guard
model=packages/battle-runtime/battle-runtime-scoped-nonhit-move.mbt.qnt
driver=packages/battle-runtime/src/scoped-nonhit-move.mbt.test.ts
{
  git rev-parse HEAD 'HEAD^{tree}'
  git status --porcelain
  node --version
  pnpm --version
  uname -srm
  sha256sum "$model" "$driver" packages/battle-runtime/src/non-hit-damage.ts
} >"$out/metadata.txt"
. scripts/resource-lock-owner.sh
record() {
  local name=$1 lock=$2 rc=0
  shift 2
  printf '%q ' "$@" >"$out/$name.command"
  if [ "$lock" = mbt ]; then
    with_resource_lock_owner scripts/with-mbt-lock.sh "$@" >"$out/$name.log" 2>&1 || rc=$?
  else
    with_resource_lock_owner scripts/with-resource-lock.sh broad "$@" >"$out/$name.log" 2>&1 || rc=$?
  fi
  printf '%s\n' "$rc" >"$out/$name.exit"
  guard
  return "$rc"
}
record runtime broad pnpm --filter @dnd/battle-runtime exec vitest run src/ordinary-move-spike-core-return.test.ts --maxWorkers=1 --bail=1
record fixture broad pnpm exec tsx docs/design/battle-execution/experiments/admitted-step-boundary/non-hit-damage-fixture.ts
record quint-typecheck mbt pnpm exec quint typecheck "$model"
record mbt mbt env MBT_REACH_FILE="$out/reach.jsonl" MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1 QUINT_SEED=1349 pnpm --dir packages/battle-runtime exec vitest run src/scoped-nonhit-move.mbt.test.ts --maxWorkers=1 --bail=1
record runtime-typecheck broad pnpm --filter @dnd/battle-runtime typecheck
record qnt-inventory broad pnpm check:qnt-inventory
record mbt-closure broad pnpm check:mbt-driver-closure
guard
