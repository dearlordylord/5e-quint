set -eu
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad bash -c '
set -eu
fixture=docs/design/battle-execution/experiments/composition-series/healing-and-slow-fall.ts
git rev-parse HEAD
node --version
pnpm --version
sha256sum "$fixture" docs/design/battle-execution/experiments/ordered-hit/core.ts
scratch=$(mktemp -d)
cp "$fixture" "$scratch/original"
restore() { cp "$scratch/original" "$fixture"; cmp "$scratch/original" "$fixture"; }
finish() { restore; rm -r "$scratch"; }
trap finish EXIT
trap "exit 130" INT
trap "exit 143" TERM
for mode in life slow-fall; do
  python3 - "$fixture" "$mode" <<"PY"
from pathlib import Path
import sys
p = Path(sys.argv[1])
s = p.read_text()
old, new = {
  "life": ("? yield* heal(\"cleric\", levelOneSlotBonus)", "? 0"),
  "slow-fall": (" - reduction);", ");"),
}[sys.argv[2]]
assert s.count(old) == 1
p.write_text(s.replace(old, new))
PY
  sha256sum "$fixture"
  status=0
  echo "control pnpm exec tsx $fixture $mode"
  pnpm exec tsx "$fixture" "$mode" > "$scratch/$mode.log" 2>&1 || status=$?
  cat "$scratch/$mode.log"
  echo "control $mode exit $status"
  test "$status" = 1
  case "$mode" in
    life) rg -qF "0 !== 3" "$scratch/$mode.log" && rg -F "Blessed Healer" "$scratch/$mode.log" ;;
    slow-fall) rg -qF "30 !== 10" "$scratch/$mode.log" && rg -F "fall damage before Cure Wounds" "$scratch/$mode.log" ;;
  esac
  restore
done
echo "baseline pnpm exec tsx $fixture"
pnpm exec tsx "$fixture"
echo "baseline exit 0"
sha256sum "$fixture" docs/design/battle-execution/experiments/ordered-hit/core.ts
git diff --exit-code
test -z "$(git status --porcelain)"
'
