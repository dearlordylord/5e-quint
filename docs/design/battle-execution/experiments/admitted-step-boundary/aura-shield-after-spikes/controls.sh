#!/usr/bin/env bash
set -euo pipefail
scene=docs/design/battle-execution/experiments/composition-series/aura-shield-after-spikes.ts
core=packages/battle-runtime/src/ordered-hit.ts
scratch=$(mktemp -d)
cp "$scene" "$scratch/scene"
cp "$core" "$scratch/core"
cleanup() {
  cp "$scratch/scene" "$scene"
  cp "$scratch/core" "$core"
  rm -rf "$scratch"
}
trap cleanup EXIT
printf 'Base %s\n' "$(git rev-parse HEAD)"
sha256sum "$scene" "$core"
printf '\nPositive: pnpm exec tsx %s\n' "$scene"
pnpm exec tsx "$scene"
control() {
  local expected=$1
  if pnpm exec tsx "$scene" >"$scratch/control.log" 2>&1; then
    cat "$scratch/control.log"
    printf 'Control unexpectedly passed\n'
    return 1
  fi
  cat "$scratch/control.log"
  rg -Fq "$expected" "$scratch/control.log"
}
printf '\nMutation: pin roll mode to initial aura\n'
sed -i 's/rollMode: liveAura ?/rollMode: aura ?/' "$scene"
control 'aura ends and Shield blocks, question 3'
cp "$scratch/scene" "$scene"
printf '\nMutation: remove second wouldHit check after defend in shared ordered-hit\n'
python3 - "$core" <<'PY'
from pathlib import Path
import sys

path = Path(sys.argv[1])
source = path.read_text()
text = "  yield* operations.defend(roll);\n  if (!(yield* operations.wouldHit(roll))) return yield* operations.miss(roll);"
assert source.count(text) == 1
path.write_text(source.replace(text, "  yield* operations.defend(roll);"))
PY
control "actual: 'Ray damage Ray of Frost'"
cp "$scratch/core" "$core"
printf '\nRestored source hashes\n'
sha256sum "$scene" "$core"
git diff --exit-code -- "$core"
