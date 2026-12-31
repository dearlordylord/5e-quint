#!/usr/bin/env bash
set -euo pipefail

locked=false
if [[ "${1:-}" == --locked ]]; then
  locked=true
  shift
fi
if (( $# != 5 )); then
  printf 'Usage: bash %s WORKTREE BASE_SHA FIXTURE_SHA ZERO_FIX_SHA LOG_DIR\n' "$0" >&2
  printf 'Use the project-pinned Node and pnpm, with the worktree dependencies installed.\n' >&2
  exit 64
fi

script=$(realpath "${BASH_SOURCE[0]}")
worktree=$(cd "$1" && pwd)
base=$2
fixture=$3
zero_fix=$4
mkdir -p "$5"
log_dir=$(cd "$5" && pwd)
cd "$worktree"
[[ -x node_modules/.bin/tsx ]]
base=$(git rev-parse --verify "$base^{commit}")
fixture=$(git rev-parse --verify "$fixture^{commit}")
zero_fix=$(git rev-parse --verify "$zero_fix^{commit}")

if [[ "$locked" == false ]]; then
  source scripts/resource-lock-owner.sh
  with_resource_lock_owner scripts/with-broad-workspace-lock.sh bash "$script" --locked "$worktree" "$base" "$fixture" "$zero_fix" "$log_dir"
  exit
fi

scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
experiments=docs/design/battle-execution/experiments
ordered="$experiments/ordered-hit"
composition="$experiments/composition-series"
shared=packages/battle-runtime/src/ordered-hit.ts

archive() {
  local revision=$1 directory=$2
  mkdir -p "$directory"
  git archive "$revision" "$ordered" "$composition" "$shared" | tar -xf - -C "$directory"
}

series() {
  local checkout=$1 scenario=$2 log=$3
  pnpm exec tsx "$scratch/$checkout/$composition/run.ts" --only "$scenario" --runs 0 > "$log_dir/$log" 2>&1
}

archive "$base" "$scratch/base"
archive "$fixture" "$scratch/fixture"
archive "$zero_fix" "$scratch/zero-fix"
printf 'Worktree %s\nBaseline %s\nFixture %s\nZero-damage follow-up %s\n' "$worktree" "$base" "$fixture" "$zero_fix" > "$log_dir/revisions.log"

series base attack+observer+rebuke base-rebuke.log
rg -q '"label":"observer misses non-hit damage","actual":\[\{"source":"striker","target":"target","loss":4,"hit":"swing"\}\]' "$log_dir/base-rebuke.log"
series base observer+spikeDamage base-spike.log
rg -q '"label":"no general damage receipt","actual":3' "$log_dir/base-spike.log"
series fixture attack+observer+rebuke rebuke.log
rg -q '"passing": 2' "$log_dir/rebuke.log"
series fixture observer+spikeDamage spike.log
rg -q '"passing": 1' "$log_dir/spike.log"
pnpm exec tsx "$scratch/fixture/$ordered/trial.ts" > "$log_dir/trial.log" 2>&1
pnpm exec tsx "$scratch/fixture/$ordered/authority-trial.ts" > "$log_dir/authority.log" 2>&1
rg -q 'A fresh caller-supplied ID let the same Spark harm the caster twice' "$log_dir/authority.log"

core="$scratch/fixture/$ordered/core.ts"
cp "$core" "$scratch/original-core.ts"
python3 - "$core" <<'PY'
from pathlib import Path
import sys

path = Path(sys.argv[1])
text = path.read_text()
dispatch = "for (const response of responses) yield* response(result);"
assert text.count(dispatch) == 1
path.write_text(text.replace(dispatch, f"if (result.hit) {{ {dispatch} }}"))
PY
if series fixture attack+observer+rebuke hit-only.log; then
  exit 1
fi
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
if series fixture observer+spikeDamage amount-for-loss.log; then
  exit 1
fi
rg -q '"label":"Spike Growth damage result","actual":\{"id":"spikes","source":"ally","target":"target","amount":4,"hpLoss":4\},"expected":\{"id":"spikes","source":"ally","target":"target","amount":4,"hpLoss":3\}' "$log_dir/amount-for-loss.log"

cp "$scratch/original-core.ts" "$core"
cp "$scratch/zero-fix/$ordered/trial.ts" "$scratch/fixture/$ordered/trial.ts"
if pnpm exec tsx "$scratch/fixture/$ordered/trial.ts" > "$log_dir/zero-base.log" 2>&1; then
  exit 1
fi
rg -q '^Error: Missing answer: hazard Concentration DC 10 at Advantage fails\?$' "$log_dir/zero-base.log"
pnpm exec tsx "$scratch/zero-fix/$ordered/trial.ts" > "$log_dir/zero-candidate.log" 2>&1
printf 'Bounded fixture checks passed. Logs in %s\n' "$log_dir"
