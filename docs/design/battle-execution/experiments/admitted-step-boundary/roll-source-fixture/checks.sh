#!/usr/bin/env bash
set -euo pipefail
out=/tmp/1349-roll-source-evidence-sol
ordered=docs/design/battle-execution/experiments/ordered-hit
series=docs/design/battle-execution/experiments/composition-series
file="$ordered/core.ts"
record() {
  local label="$1" result=0
  shift
  printf '%s\n' "$*"
  "$@" > "$out/$label.log" 2>&1 || result=$?
  printf '%s exit %d\n' "$label" "$result"
  return "$result"
}
git rev-parse HEAD
node --version
pnpm --version
sha256sum "$ordered"/{core,rules,roll-mode-probe,brutal-strike-roll-sources}.ts packages/battle-runtime/src/ordered-hit.ts
for test in roll-mode-probe brutal-strike-roll-sources authority-trial pressure; do
  record "$test.final" pnpm exec tsx "$ordered/$test.ts"
done
for test in aura-shield-after-spikes aura-replacement-ray-shield; do
  record "$test.final" pnpm exec tsx "$series/$test.ts"
done
record diverse-pending-work.final pnpm exec tsx "$series/diverse-pending-work.ts" --seed 1349 --runs 32
record series-512.final pnpm exec tsx "$series/run.ts" --seed 1349 --runs 512 --list-interactions

cp "$file" "$out/core.backup.ts"
restore() {
  cp "$out/core.backup.ts" "$file"
  cmp "$out/core.backup.ts" "$file"
}
trap restore EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
mutate() {
  python3 - "$file" "$1" <<'PY'
from pathlib import Path
import sys
path = Path(sys.argv[1])
s = path.read_text()
if sys.argv[2] == 'reckless-only':
    old = '    mode = "normal";'
    new = '''    mode = combineD20TestRollMode(
      D20TestRollModeSourcesMonoid.combineAll(
        contributions
          .filter(({ source }) => source !== "Reckless Attack")
          .map(({ mode }) => mechanicalD20TestRollModeSources(mode)),
      ),
    );'''
else:
    old = '''  let mode = combineD20TestRollMode(
    D20TestRollModeSourcesMonoid.combineAll(
      contributions.map(({ mode }) => mechanicalD20TestRollModeSources(mode)),
    ),
  );'''
    new = '''  let mode = combineD20TestRollMode(
    mechanicalD20TestRollModeSources(contributions.at(-1)?.mode),
  );'''
assert s.count(old) == 1
path.write_text(s.replace(old, new))
PY
}
check_mutant() {
  local mutant="$1" test="$2" expected="$3" status=0
  mutate "$mutant"
  sha256sum "$file"
  record "$mutant.negative" pnpm exec tsx "$ordered/$test.ts" || status=$?
  test "$status" = 1
  rg -F "$expected" "$out/$mutant.negative.log"
  restore
}
check_mutant reckless-only brutal-strike-roll-sources 'Invalid fixture answer: swing attack (advantage)'
check_mutant last-writer roll-mode-probe 'First-question projection must preserve SRD roll mode in both orders'
sha256sum "$file"
git diff --check
