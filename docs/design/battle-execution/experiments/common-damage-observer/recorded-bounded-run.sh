#!/usr/bin/env bash
set -euo pipefail
experiments=docs/design/battle-execution/experiments
base=/tmp/1349-core-damage-base
scratch=$(mktemp -d /tmp/1349-core-observation-controls.XXXXXX)
trap 'rm -rf "$scratch"' EXIT
core="$scratch/$experiments/ordered-hit/core.ts"
series="$experiments/composition-series/run.ts"
log_dir=/tmp/1349-core-damage-logs
mkdir -p "$scratch/$experiments" "$scratch/packages/battle-runtime/src" "$log_dir"
cp -r "$experiments/ordered-hit" "$experiments/composition-series" "$scratch/$experiments"
cp packages/battle-runtime/src/ordered-hit.ts "$scratch/packages/battle-runtime/src/"
cp "$core" "$scratch/original-core.ts"

pnpm exec tsx "$base/$series" --only attack+observer+rebuke --runs 0 | tee "$log_dir/base-rebuke.log"
rg -q '"knownFailures": 1' "$log_dir/base-rebuke.log"
rg -q '"label":"observer misses non-hit damage","actual":\[\{"source":"striker","target":"target","loss":4,"hit":"swing"\}\]' "$log_dir/base-rebuke.log"
pnpm exec tsx "$base/$series" --only observer+spikeDamage --runs 0 | tee "$log_dir/base-spike.log"
rg -q '"label":"no general damage receipt","actual":3' "$log_dir/base-spike.log"

pnpm exec tsx "$series" --only attack+observer+rebuke --runs 0 | tee "$log_dir/rebuke.log"
rg -q '"passing": 2' "$log_dir/rebuke.log"
pnpm exec tsx "$series" --only observer+spikeDamage --runs 0 | tee "$log_dir/spike.log"
rg -q '"passing": 1' "$log_dir/spike.log"
pnpm exec tsx "$experiments/ordered-hit/trial.ts" | tee "$log_dir/trial.log"
pnpm exec tsx "$experiments/ordered-hit/authority-trial.ts" | tee "$log_dir/authority.log"

python3 - "$core" <<'PY'
from pathlib import Path
import sys

path = Path(sys.argv[1])
text = path.read_text()
dispatch = "for (const response of responses) yield* response(result);"
assert text.count(dispatch) == 1
path.write_text(text.replace(dispatch, f"if (result.hit) {{ {dispatch} }}"))
PY
if pnpm exec tsx "$scratch/$series" --only attack+observer+rebuke --runs 0 > "$log_dir/hit-only.log" 2>&1; then
  cat "$log_dir/hit-only.log"
  exit 1
fi
cat "$log_dir/hit-only.log"
rg -q '"label":"damage observed","actual":\[\{"source":"striker","target":"target","amount":4,"hpLoss":4,"hit":"swing"\}\]' "$log_dir/hit-only.log"

cp "$scratch/original-core.ts" "$core"
python3 - "$core" <<'PY'
from pathlib import Path
import sys

path = Path(sys.argv[1])
text = path.read_text()
loss = "          hpLoss,\n"
assert text.count(loss) == 1
path.write_text(text.replace(loss, "          hpLoss: amount,\n"))
PY
if pnpm exec tsx "$scratch/$series" --only observer+spikeDamage --runs 0 > "$log_dir/amount-for-loss.log" 2>&1; then
  cat "$log_dir/amount-for-loss.log"
  exit 1
fi
cat "$log_dir/amount-for-loss.log"
rg -q '"label":"Spike Growth damage result","actual":\{"id":"spikes","source":"ally","target":"target","amount":4,"hpLoss":4\},"expected":\{"id":"spikes","source":"ally","target":"target","amount":4,"hpLoss":3\}' "$log_dir/amount-for-loss.log"
