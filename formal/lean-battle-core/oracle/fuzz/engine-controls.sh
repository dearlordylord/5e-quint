#!/usr/bin/env bash
set -euo pipefail
repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)
cd "$repo"
bash scripts/assert-resource-lock.sh broad
fuzz="$repo/formal/lean-battle-core/oracle/fuzz"
mkdir -p "$fuzz/.work/engine-controls"
logs=$(mktemp -d "$fuzz/.work/engine-controls/run.XXXXXXXX")
export READY_EVIDENCE="$logs/ready"
export SURGE_EVIDENCE="$logs/surge"
export REQUESTED_FACTS_EVIDENCE="$logs/requested-facts.transactions.json"
export REQUESTED_FACTS_ADAPTER="$repo/formal/lean-battle-core/oracle/adapters/ts.mjs"
export TMPDIR="$logs/tmp"
mkdir -p "$TMPDIR"
summary="$logs/steps.tsv"
reason=""
# Only retain Resource directories created by this invocation, never older runs.
resource_before=()
for directory in "$fuzz/../.engine"/resource-*; do
  [[ -d "$directory" ]] && resource_before+=("$directory")
done
retain_resource_receipts() {
  local directory previous existed
  for directory in "$fuzz/../.engine"/resource-*; do
    [[ -d "$directory" ]] || continue
    existed=false
    for previous in "${resource_before[@]}"; do
      [[ "$directory" != "$previous" ]] || existed=true
    done
    [[ "$existed" == false ]] || continue
    mkdir -p "$logs/resource"
    cp -a -- "$directory" "$logs/resource/" || return $?
  done
}
# Only retain Cast directories created by this invocation, never older runs.
cast_before=()
for directory in "$fuzz/../.engine"/cast-*; do
  [[ -d "$directory" ]] && cast_before+=("$directory")
done
retain_cast_receipts() {
  local directory previous existed
  for directory in "$fuzz/../.engine"/cast-*; do
    [[ -d "$directory" ]] || continue
    existed=false
    for previous in "${cast_before[@]}"; do
      [[ "$directory" != "$previous" ]] || existed=true
    done
    [[ "$existed" == false ]] || continue
    mkdir -p "$logs/cast"
    cp -a -- "$directory" "$logs/cast/" || return $?
  done
}
printf 'step\texit\n' > "$summary"
finish() {
  code=$?
  trap - EXIT
  retain_resource_receipts || { (( code != 0 )) || code=74; }
  retain_cast_receipts || { (( code != 0 )) || code=74; }
  printf '%s\n' "$code" > "$logs/runner.exit"
  printf 'Controls runner exit %s%s; durable evidence: %s\n' "$code" "${reason:+; $reason}" "$logs"
  exit "$code"
}
trap finish EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
run() {
  local name=$1 code=0
  shift
  printf '%q ' "$@" > "$logs/$name.argv"
  printf '\n' >> "$logs/$name.argv"
  printf 'START %s\n' "$name"
  if "$@" > "$logs/$name.log" 2>&1; then code=0; else code=$?; fi
  printf '%s\t%s\n' "$name" "$code" >> "$summary"
  cat "$logs/$name.log"
  if (( code != 0 )); then reason="step $name failed"; return "$code"; fi
}
export DND_REPO="$repo"
export ORACLE_ENGINE="$repo/formal/lean-battle-core/oracle/.engine/engine.mjs"
files=(
  opposed-sources-engine.test.mjs
  repeated-question-engine.test.mjs
  reaction-ledger.test.mjs
  reaction-engine.test.mjs
  shield-ledger.test.mjs
  shield-engine.test.mjs
  supervisor.test.mjs
  checkpoint.test.mjs
  unarmed-start.test.mjs
  deadline-engine.test.mjs
  downed-source-engine.test.mjs
  opening-law-report.test.mjs
  opening-accounting.test.mjs
  deadline-timing-outcomes.test.mjs
  laws.test.mjs
  attack-surge-engine.test.mjs
  requested-facts-engine.test.mjs
  opposed-roll-adapter.test.mjs
  accepted-ledgers.test.mjs
  resource-ledger.test.mjs
  resource-ledger-source-plants.test.mjs
  resource-engine.test.mjs
  ready-ledger.test.mjs
  ready-engine.test.mjs
  cast-ledger.test.mjs
  cast-engine.test.mjs
)
for file in "${files[@]}"; do
  if [[ ! -s "$fuzz/$file" ]]; then
    reason="missing or empty control $file"
    printf 'Missing or empty control: %s\n' "$file" | tee "$logs/preflight.log"
    printf 'preflight\t66\n' >> "$summary"
    exit 66
  fi
done
run node-version pnpm exec node --version
[[ $(cat "$logs/node-version.log") =~ ^v24\. ]] || { reason="Node 24 is required"; exit 65; }
run pnpm-version pnpm --version
run head git rev-parse HEAD
sha256sum "${files[@]/#/$fuzz/}" > "$logs/control-inputs.sha256"
run bundle bash formal/lean-battle-core/oracle/setup-ts.sh
[[ -s "$ORACLE_ENGINE" ]] || { reason="the engine was not built"; exit 66; }
cp "$ORACLE_ENGINE" "$logs/engine.mjs"
cp "$repo/formal/lean-battle-core/oracle/.engine/commit" "$logs/engine.commit"
run port bash -c 'cd formal/lean-battle-core && python3 tools/port/port.py --generate'
mkdir -p "$fuzz/.work"
run pool bash -c 'cd formal/lean-battle-core && python3 oracle/fuzz/pool.py oracle/fuzz/.work/pool.json'
[[ -s "$fuzz/.work/pool.json" ]] || { reason="the pool was not written"; exit 66; }
sha256sum "$REQUESTED_FACTS_ADAPTER" "$fuzz/requested-facts-engine.test.mjs" \
  "$fuzz/test-support/requested-facts-cases.json" "$ORACLE_ENGINE" > "$logs/requested-facts-inputs.sha256"
sha256sum "$repo/formal/lean-battle-core/oracle/adapters/ts.mjs" "$fuzz/opposed-roll-adapter.test.mjs" \
  "$fuzz/test-support/opposed-dodge-reckless.json" "$ORACLE_ENGINE" > "$logs/opposed-roll-inputs.sha256"
sha256sum "$REQUESTED_FACTS_ADAPTER" "$ORACLE_ENGINE" \
  "$fuzz/accepted-ledgers.mjs" "$fuzz/resource-ledger.mjs" "$fuzz/reaction-ledger.mjs" \
  "$fuzz/duel.mjs" "$fuzz/laws.mjs" \
  "$fuzz/test-support/resource-engine-cases.mjs" \
  "$fuzz/test-support/resource-ledger-source-plants.mjs" \
  "$repo/formal/lean-battle-core/oracle/adapters/engine-entry.ts" \
  "$repo/packages/battle-runtime/src/battle-reducer/unit-features.ts" \
  "$repo/packages/battle-runtime/src/battle-reducer/turn-boundary-lifecycle.ts" \
  > "$logs/resource-inputs.sha256"
sha256sum "$REQUESTED_FACTS_ADAPTER" "$ORACLE_ENGINE" \
  "$repo/formal/lean-battle-core/oracle/adapters/engine-entry.ts" \
  "$fuzz/accepted-ledgers.mjs" "$fuzz/cast-accepted.mjs" "$fuzz/cast-ledger.mjs" \
  "$fuzz/cast-ledger.test.mjs" "$fuzz/cast-engine.test.mjs" \
  "$fuzz/test-support/cast-engine-cases.mjs" \
  "$fuzz/duel.mjs" "$fuzz/laws.mjs" "$fuzz/reaction-ledger.mjs" \
  "$fuzz/resource-ledger.mjs" "$fuzz/duration-ledger.mjs" \
  "$repo/packages/battle-runtime/src/battle-reducer/spells-resolve-resources.ts" \
  > "$logs/cast-inputs.sha256"
sha256sum "$REQUESTED_FACTS_ADAPTER" "$ORACLE_ENGINE" \
  "$fuzz/accepted-ledgers.mjs" "$fuzz/ready-ledger.mjs" \
  "$fuzz/ready-ledger.test.mjs" "$fuzz/ready-engine.test.mjs" \
  "$fuzz/reaction-ledger.mjs" "$fuzz/cast-accepted.mjs" \
  "$fuzz/laws.mjs" "$fuzz/cast-ledger.mjs" \
  "$fuzz/resource-ledger.mjs" "$fuzz/duration-ledger.mjs" \
  "$repo/formal/lean-battle-core/oracle/sheets.generated.json" \
  "$repo/formal/lean-battle-core/oracle/sheets.json" \
  "$repo/formal/lean-battle-core/oracle/adapters/engine-entry.ts" \
  "$repo/packages/battle-runtime/src/battle-reducer/spells-resolve-release.ts" \
  > "$logs/ready-inputs.sha256"
# A red check does not hide the ones after it: all of them run, and the last line names the red ones.
red=()
for file in "${files[@]}"; do
  name=${file%.test.mjs}
  command=(pnpm exec node "$fuzz/$file")
  [[ "$file" != cast-engine.test.mjs ]] || command+=(full)
  if ! run "$name" "${command[@]}"; then
    red+=("$name")
  # Every control ends by saying what it checked. `node --test` would not notice an emptied file:
  # it counts a file without tests as one passed test.
  elif [[ ! -s "$logs/$name.log" ]]; then
    printf '%s-no-report\t65\n' "$name" >> "$summary"
    red+=("$name")
  fi
done
reason=""
if (( ${#red[@]} )); then
  reason="${#red[@]} of ${#files[@]} control files red: ${red[*]}"
  exit 1
fi
printf 'Completed %s explicit control files.\n' "${#files[@]}" | tee "$logs/completed.txt"
