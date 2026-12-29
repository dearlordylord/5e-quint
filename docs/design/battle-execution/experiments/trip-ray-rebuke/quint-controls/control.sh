#!/usr/bin/env bash
set -Eeuo pipefail

readonly evidence_dir="$(cd "$(dirname "$0")" && pwd)"
readonly frozen_head=3a5c98cb23c4b3ad05c5861a2a87fb4af217df50
readonly battle_worktree="${1:-/tmp/dnd-1349-trip-ray-rebuke-mbt}"
readonly node_bin=/home/node/.local/share/mise/installs/node/22.22.2/bin
export PATH="$node_bin:$PATH"
mkdir -p "$evidence_dir/patches"
cd "$battle_worktree"

active_path=
active_case=
mutated_digest=
active_backup="$evidence_dir/.original"

check_clean() {
  local status
  [[ "$(git rev-parse HEAD)" == "$frozen_head" ]]
  status="$(git status --porcelain=v1)"
  printf 'HEAD=%s status=%s\n' "$frozen_head" "${status:-clean}" >> "$evidence_dir/restore.log"
  [[ -z "$status" ]]
}

restore() {
  [[ -n "$active_path" ]] || return 0
  local original_digest current_digest
  original_digest="$(sha256sum "$active_backup" | cut -d ' ' -f 1)"
  current_digest="$(sha256sum "$active_path" | cut -d ' ' -f 1)"
  if [[ "$current_digest" == "$mutated_digest" ]]; then
    cp -- "$active_backup" "$active_path"
  elif [[ "$current_digest" != "$original_digest" ]]; then
    printf '%s %s has an unexpected digest: %s\n' "$active_case" "$active_path" "$current_digest" >> "$evidence_dir/restore.log"
    return 1
  fi
  cmp -- "$active_backup" "$active_path"
  git show "$frozen_head:$active_path" | cmp -- - "$active_path"
  printf '%s path=%s mutant=%s restored=%s\n' "$active_case" "$active_path" "$mutated_digest" "$original_digest" >> "$evidence_dir/restore.log"
  rm -- "$active_backup"
  active_path=
  active_case=
  mutated_digest=
  check_clean
}

at_exit() {
  local original_status=$?
  trap - EXIT
  if ! restore; then
    exit 2
  fi
  exit "$original_status"
}

trap at_exit EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

run_walk() {
  local test_case=$1
  local log_name=$2
  local status
  local -a command=(
    env NO_COLOR=1 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1 QUINT_SEED=1349
    "MBT_REACH_FILE=$evidence_dir/$log_name.reach.ndjson"
    pnpm --dir packages/battle-runtime run test:mbt:trip-ray-rebuke
    -t "$test_case" --reporter=verbose --diff.contextLines=50
  )
  printf 'case=%s cwd=%s\n' "$log_name" "$PWD" >> "$evidence_dir/commands.log"
  printf ' %q' "${command[@]}" >> "$evidence_dir/commands.log"
  printf '\n' >> "$evidence_dir/commands.log"
  if "${command[@]}" > "$evidence_dir/$log_name.log" 2>&1; then
    status=0
  else
    status=$?
  fi
  printf 'case=%s exit=%s\n' "$log_name" "$status" >> "$evidence_dir/commands.log"
  return "$status"
}

verify_failure() {
  python3 - "$1" "$evidence_dir/$1.log" <<'PY'
import re
import sys
from pathlib import Path

case, path = sys.argv[1:]
log = Path(path).read_text()
if "AssertionError: expected { actor: 'R'" not in log:
    raise SystemExit(f"{case}: no Runtime state comparison failure")
try:
    diff = log.split("- Expected\n+ Received\n", 1)[1].split("\n ❯", 1)[0]
except IndexError:
    raise SystemExit(f"{case}: no expected/received state diff")

changes = {
    sign: dict(re.findall(r'^' + re.escape(sign) + r' +"([^"]+)": (.*),?$', diff, flags=re.M))
    for sign in ('-', '+')
}
common = dict(re.findall(r'^ +"([^"]+)": (.*),?$', diff, flags=re.M))

def require(actual, expected, field):
    if actual != expected:
        raise SystemExit(f"{case}: {field} expected {expected!r}, received {actual!r}")

def common_field(field, value):
    require(common.get(field, '').removesuffix(','), value, field)

common_field('actor', '"R"')
common_field('rogueHp', '26')
common_field('warlockSlots', '0')
common_field('warlockTempHp', '0')
if case == 'drop-parent-events':
    common_field('warlockHp', '6')
    expected_changes = {'frontier', 'amount', 'hitNaturalD20', 'hitTotal', 'hpLoss', 'source', 'target'}
    require(set(changes['-']), expected_changes, 'expected changed fields')
    require(set(changes['+']), expected_changes, 'received changed fields')
    require(changes['-']['frontier'].removesuffix(','), '"afterDamage:V:castTriggeredReactionSpell"', 'expected frontier')
    require(changes['+']['frontier'].removesuffix(','), '"settled"', 'received frontier')
    print('PASS drop-parent-events: after doDeclineRayResponse and before responding as V, V ordinary HP 6 and R ordinary HP 26 stayed equal; V Rebuke and the Dagger receipt disappeared.')
elif case == 'amount-as-hp-loss':
    common_field('warlockHp', '16')
    common_field('amount', '18')
    common_field('frontier', '"afterDamage:V:castTriggeredReactionSpell"')
    require(set(changes['-']), {'hpLoss'}, 'expected changed fields')
    require(set(changes['+']), {'hpLoss'}, 'received changed fields')
    require(changes['-']['hpLoss'].removesuffix(','), '8', 'expected hpLoss')
    require(changes['+']['hpLoss'].removesuffix(','), '18', 'received hpLoss')
    print('PASS amount-as-hp-loss: after doDeclineRayResponse and before responding as V, V ordinary HP 16 and Dagger amount 18 stayed equal; reported HP loss was 18 instead of 8.')
else:
    raise SystemExit(f"unknown mutation: {case}")
PY
}

negative() {
  local name=$1
  local test_case=$2
  local path=$3
  local from=$4
  local to=$5
  local status
  check_clean
  git show "$frozen_head:$path" > "$active_backup"
  cmp -- "$active_backup" "$path"
  active_path=$path
  active_case=$name
  python3 - "$path" "$from" "$to" <<'PY'
import sys
from pathlib import Path

path = Path(sys.argv[1])
before, after = (s.encode() for s in sys.argv[2:])
contents = path.read_bytes()
assert contents.count(before) == 1
path.write_bytes(contents.replace(before, after, 1))
PY
  mutated_digest="$(sha256sum "$path" | cut -d ' ' -f 1)"
  git diff --no-ext-diff --binary -- "$path" > "$evidence_dir/patches/$name.patch"
  if run_walk "$test_case" "$name"; then
    status=0
  else
    status=$?
  fi
  restore
  if [[ "$status" != 1 ]]; then
    printf '%s: expected Vitest exit 1, got %s\n' "$name" "$status" | tee -a "$evidence_dir/validation.log" >&2
    return 1
  fi
  verify_failure "$name" | tee -a "$evidence_dir/validation.log"
}

: > "$evidence_dir/restore.log"
: > "$evidence_dir/commands.log"
: > "$evidence_dir/validation.log"
node --version >> "$evidence_dir/commands.log"
check_clean

negative drop-parent-events initNoTempHp \
  packages/battle-runtime/src/battle-reducer/interrupt-execution.ts \
  'continuation: retainedAfterDamageSequence(sequence, sequence.events),' \
  'continuation: retainedAfterDamageSequence(sequence, []),'

negative amount-as-hp-loss initPartialTempHp \
  packages/battle-runtime/src/battle-reducer/damage-relationship-decisions.ts \
  'hpLoss: toDamageAmount(target.hp - prepared.targetHpAfterDamage),' \
  'hpLoss: toDamageAmount(damageAmount),'

run_walk initPartialTempHp clean-partial
python3 - "$evidence_dir/clean-partial.reach.ndjson" <<'PY' | tee -a "$evidence_dir/validation.log"
import json
import sys
from pathlib import Path

rows = [json.loads(line) for line in Path(sys.argv[1]).read_text().splitlines()]
assert len(rows) == 1
reached = rows[0]["reached"]
assert len(reached) == 20 and reached[0] == "initPartialTempHp" and reached[-1] == "doRogueEndTurn", reached
assert {"doRestoreRay", "doRejectRay", "doRebukeDagger"}.issubset(reached)
print("PASS clean-partial: one walk reached real End Turn after restoring and correcting Ray and answering Rebuke.")
PY
check_clean
sha256sum "$evidence_dir"/patches/*.patch "$evidence_dir"/*.log "$evidence_dir"/clean-partial.reach.ndjson > "$evidence_dir/SHA256SUMS"
