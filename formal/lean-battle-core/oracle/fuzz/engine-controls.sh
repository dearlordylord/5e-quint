#!/usr/bin/env bash
set -euo pipefail
repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)
cd "$repo"
bash scripts/assert-resource-lock.sh broad
fuzz="$repo/formal/lean-battle-core/oracle/fuzz"
mkdir -p "$fuzz/.work/engine-controls"
logs=$(mktemp -d "$fuzz/.work/engine-controls/run.XXXXXXXX")
export TMPDIR="$logs/tmp"
mkdir -p "$TMPDIR"
summary="$logs/steps.tsv"
printf 'step\texit\n' > "$summary"
finish() {
  code=$?
  trap - EXIT
  printf '%s\n' "$code" > "$logs/runner.exit"
  printf 'Controls runner exit %s; durable evidence: %s\n' "$code" "$logs"
  exit "$code"
}
trap finish EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
run() {
  local name=$1 code=0
  shift
  printf 'START %s\n' "$name"
  if "$@" > "$logs/$name.log" 2>&1; then code=0; else code=$?; fi
  printf '%s\t%s\n' "$name" "$code" >> "$summary"
  cat "$logs/$name.log"
  if (( code != 0 )); then return "$code"; fi
}
export DND_REPO="$repo"
export ORACLE_ENGINE="$repo/formal/lean-battle-core/oracle/.engine/engine.mjs"
files=(
  opposed-sources-engine.test.mjs
  repeated-question-engine.test.mjs
  reaction-ledger.test.mjs
  reaction-engine.test.mjs
  supervisor.test.mjs
  checkpoint.test.mjs
  unarmed-start.test.mjs
  deadline-engine.test.mjs
  downed-source-engine.test.mjs
  opening-law-report.test.mjs
  laws.test.mjs
)
for file in "${files[@]}"; do
  if [[ ! -s "$fuzz/$file" ]]; then
    printf 'Missing nonempty control: %s\n' "$file" > "$logs/preflight.log"
    printf 'preflight\t66\n' >> "$summary"
    exit 66
  fi
done
run node-version pnpm exec node --version
[[ $(cat "$logs/node-version.log") =~ ^v24\. ]] || exit 65
run pnpm-version pnpm --version
run head git rev-parse HEAD
sha256sum "${files[@]/#/$fuzz/}" > "$logs/control-inputs.sha256"
run bundle bash formal/lean-battle-core/oracle/setup-ts.sh
[[ -s "$ORACLE_ENGINE" ]] || exit 66
run port bash -c 'cd formal/lean-battle-core && python3 tools/port/port.py --generate'
mkdir -p "$fuzz/.work"
run pool bash -c 'cd formal/lean-battle-core && python3 oracle/fuzz/pool.py oracle/fuzz/.work/pool.json'
[[ -s "$fuzz/.work/pool.json" ]] || exit 66
for file in "${files[@]}"; do
  name=${file%.test.mjs}
  run "$name" pnpm exec node --test --test-reporter=tap --test-concurrency=1 "$fuzz/$file"
  if ! awk '/^# tests [0-9]+$/ {tests=$3;seenTests=1} /^# pass [0-9]+$/ {passed=$3;seenPass=1} /^# fail [0-9]+$/ {failed=$3;seenFail=1} /^# cancelled [0-9]+$/ {cancelled=$3;seenCancelled=1} END {exit !(seenTests && seenPass && seenFail && seenCancelled && tests>0 && passed>0 && failed==0 && cancelled==0)}' "$logs/$name.log"; then
    printf '%s-tap-count\t65\n' "$name" >> "$summary"
    exit 65
  fi
done
printf 'Completed %s explicit control files.\n' "${#files[@]}" > "$logs/completed.txt"
