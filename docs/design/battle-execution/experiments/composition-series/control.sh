#!/usr/bin/env bash
set -euo pipefail

root=$(git rev-parse --show-toplevel)
cd "$root"
experiments=docs/design/battle-execution/experiments
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/$experiments" "$work/packages/battle-runtime/src"
cp -r "$experiments/ordered-hit" "$experiments/composition-series" "$work/$experiments"
cp packages/battle-runtime/src/ordered-hit.ts "$work/packages/battle-runtime/src/"
suite="$work/$experiments/composition-series/run.ts"
output="$work/forced-miss.log"

pnpm exec tsx "$suite" --only attack --runs 0
python3 - "$work/packages/battle-runtime/src/ordered-hit.ts" <<'PYTHON'
from pathlib import Path
import sys

core = Path(sys.argv[1])
source = core.read_text()
before = "if (!(yield* operations.wouldHit(roll))) return yield* operations.miss(roll);"
assert before in source
after = "if (yield* operations.wouldHit(roll)) return yield* operations.miss(roll);"
core.write_text(source.replace(before, after, 1))
PYTHON
if pnpm exec tsx "$suite" --only attack --runs 0 > "$output" 2>&1; then
  cat "$output"
  echo "Forced miss in shared Core left the expected hit standing." >&2
  exit 1
fi
cat "$output"
rg -q '"unexpectedFailures": 1' "$output"
rg -q '"label":"procedure stopped","actual":"Unused fixture answers","expected":"swing damage weapon"' "$output"
