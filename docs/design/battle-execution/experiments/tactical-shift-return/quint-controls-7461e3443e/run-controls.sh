#!/usr/bin/env bash
set -euo pipefail

evidence_dir=/tmp/dnd-1349-tactical-shift-controls-7461e3443e-evidence
export PATH=/home/node/.local/share/mise/installs/node/22/bin:$PATH
unset MBT_STEPS
base=7461e3443ec672392e90b16ba33001b9a80323eb
[[ $(git rev-parse HEAD) = "$base" ]]
[[ -z $(git status --porcelain) ]]

mutated_file=
source_copy=
restore_source() {
  if [[ -n $mutated_file ]]; then
    cp -p "$source_copy" "$mutated_file"
    cmp "$source_copy" "$mutated_file"
    [[ $(git hash-object "$mutated_file") = $(git rev-parse "HEAD:$mutated_file") ]]
    sha256sum "$mutated_file"
    mutated_file=
  fi
}
trap restore_source EXIT

run_control() {
  local control=$1 selected_case=$2 result=0
  mutated_file=$3
  source_copy="$evidence_dir/$control.original"
  cp -p "$mutated_file" "$source_copy"
  printf 'Before %s\n' "$control"
  sha256sum "$mutated_file"
  python3 - "$control" "$mutated_file" <<'PY'
from pathlib import Path
import sys
control, name = sys.argv[1:]
p=Path(name)
text=p.read_text()
if control == 'drop-owed-heal':
    old='''  const { healingRoll, movement } = completion;
  const healed =
    healingRoll === undefined
      ? state
      : applySelfBonusActionHealing(
          state,
          owner.actor,
          owner.feature,
          healingRoll,
        );'''
    new='''  const { movement } = completion;
  const healed = state;'''
else:
    old='    hpLoss: toDamageAmount(target.hp - prepared.targetHpAfterDamage),'
    new='    hpLoss: toDamageAmount(damageAmount),'
assert text.count(old)==1
p.write_text(text.replace(old,new,1))
PY
  git diff -- "$mutated_file" > "$evidence_dir/$control.patch"
  QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1 MBT_REACH_FILE="$evidence_dir/$control.reach.jsonl" \
    pnpm --filter @dnd/battle-runtime exec vitest run src/tactical-shift-core-return.mbt.test.ts -t "$selected_case" --bail=1 --reporter=verbose > "$evidence_dir/$control.log" 2>&1 || result=$?
  printf 'Restored after %s, Vitest exit %s\n' "$control" "$result"
  restore_source
  [[ $result -eq 1 ]]
  python3 - "$control" "$selected_case" "$evidence_dir/$control.log" <<'PY'
import re
import sys
from pathlib import Path
control, selected_case, path = sys.argv[1:]
log = Path(path).read_text()
assert selected_case in log and '[mbt] Failed.' in log, log[-5000:]
field = 'hp' if control == 'drop-owed-heal' else 'hpLoss'
match = re.findall(r'^(?P<direction>[-+])\s*"'+field+r'":\s*(\d+)', log, re.M)
values = {label: int(value) for label, value in match}
assert values.keys() == {'-', '+'}, log[-5000:]
expected, observed = values['-'], values['+']
if field == 'hp':
    assert expected - observed in (7, 8, 9), log[-5000:]
else:
    assert observed - expected == 2, log[-5000:]
print(f'{control}: model {field}={expected}, mutated Runtime {field}={observed}')
PY
}

run_control drop-owed-heal initOrdinaryHit packages/battle-runtime/src/battle-reducer/self-bonus-action-healing.ts
run_control conflate-spike-loss initBufferedHit packages/battle-runtime/src/battle-reducer/damage-apply.ts
[[ -z $(git status --porcelain) ]]
printf 'Both mutations were detected and both files match %s.\n' "$base"
