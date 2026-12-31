#!/usr/bin/env bash
set -euo pipefail

mbt_qualification_expected=${1:?full frozen SHA required}
run_id=${2:?unique run ID required}
[[ "$mbt_qualification_expected" =~ ^[0-9a-f]{40}$ && "$run_id" =~ ^[A-Za-z0-9_-]+$ ]]
mbt_qualification_durable="/srv/logs/1349-next-unified-mbt-$mbt_qualification_expected-$run_id"
mkdir "$mbt_qualification_durable"
printf 'durable %s\n' "$mbt_qualification_durable" >&2
. scripts/resource-lock-owner.sh

exec_phase() {
  set -euo pipefail
  local worktree tree
  worktree=$(git rev-parse --show-toplevel)
  tree=$(git rev-parse 'HEAD^{tree}')
  export CI=1 NO_COLOR=1 QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1
  unset MBT_STEPS
  : > "$mbt_qualification_durable/exits.tsv"

  record_source() {
    local when="$1"
    git rev-parse HEAD 'HEAD^{tree}' > "$mbt_qualification_durable/source-$when.txt" &&
      git status --porcelain=v1 --untracked-files=all > "$mbt_qualification_durable/status-$when.txt" &&
      git ls-files -z -- '*.ts' '*.tsx' '*.qnt' '*.dhall' '*.sh' |
        sort -z | xargs -0 -r sha256sum -- > "$mbt_qualification_durable/source-$when.sha256"
  }

  finish() {
    local status=$?
    local postflight=0
    trap - EXIT
    set +e
    record_source after || postflight=$?
    git diff --binary > "$mbt_qualification_durable/working.patch" || postflight=$?
    git diff --cached --binary > "$mbt_qualification_durable/staged.patch" || postflight=$?
    if [[ "$status" = 0 ]]; then
      if [[ "$postflight" != 0 ]] ||
        ! cmp -s "$mbt_qualification_durable/source-before.txt" "$mbt_qualification_durable/source-after.txt" ||
        ! cmp -s "$mbt_qualification_durable/source-before.sha256" "$mbt_qualification_durable/source-after.sha256" ||
        [[ -s "$mbt_qualification_durable/status-after.txt" ]]; then
        status=1
      fi
    fi
    printf '%s\n' "$status" > "$mbt_qualification_durable/result.exit" || {
      if [[ "$status" = 0 ]]; then status=1; fi
    }
    printf 'locked result %s\n' "$status"
    exit "$status"
  }
  trap finish EXIT
  record_source before
  test "$(git rev-parse HEAD)" = "$mbt_qualification_expected"
  test ! -s "$mbt_qualification_durable/status-before.txt"
  {
    printf 'worktree %s\ncommit %s\ntree %s\n' "$worktree" "$mbt_qualification_expected" "$tree"
    printf 'QUINT_SEED=%s MBT_BACKEND=%s MBT_TRACES=%s MBT_MAX_SAMPLES=%s\n' \
      "$QUINT_SEED" "$MBT_BACKEND" "$MBT_TRACES" "$MBT_MAX_SAMPLES"
    node --version
    pnpm --version
    pnpm exec quint --version
    pnpm --dir packages/battle-runtime exec vitest --version
  } > "$mbt_qualification_durable/metadata.txt"
  cat "$mbt_qualification_durable/metadata.txt"
  test "$(node -p 'process.versions.node.split(".")[0]')" = 24

  run_phase() {
    local label="$1" expected_count="$2"
    shift 2
    local rc=0
    export MBT_REACH_FILE="$mbt_qualification_durable/$label.reach.jsonl"
    : > "$MBT_REACH_FILE"
    local report="$mbt_qualification_durable/$label.vitest.json"
    local -a argv=(pnpm --dir packages/battle-runtime exec vitest run "$@" --maxWorkers=1 --bail=1
      --reporter=verbose --reporter=json "--outputFile.json=$report")
    for file in "$@"; do test -f "packages/battle-runtime/$file"; done
    printf '%q ' "${argv[@]}" > "$mbt_qualification_durable/$label.command.sh"
    printf '\n' >> "$mbt_qualification_durable/$label.command.sh"
    "${argv[@]}" > "$mbt_qualification_durable/$label.log" 2>&1 || rc=$?
    printf '%s\n' "$rc" > "$mbt_qualification_durable/$label.exit"
    printf '%s\t%s\n' "$label" "$rc" >> "$mbt_qualification_durable/exits.tsv"
    if [[ "$rc" != 0 ]]; then
      tail -80 "$mbt_qualification_durable/$label.log"
      return "$rc"
    fi

    python3 - "$label" "$expected_count" "$report" "$MBT_REACH_FILE" "$@" > "$mbt_qualification_durable/$label.traces.json" <<'PY'
from collections import Counter
import json
from pathlib import Path
import sys

label, count, report_path, reach_path, *files = sys.argv[1:]
count = int(count)
report = json.loads(Path(report_path).read_text())
reach = [json.loads(line) for line in Path(reach_path).read_text().splitlines()]
assert report["numTotalTests"] == report["numPassedTests"] == count, report
assert len(reach) == count, (label, len(reach), count)
expected_files = {str(Path("packages/battle-runtime") / file) for file in files}
assert {row["file"] for row in reach} == expected_files, reach
assert all(row["reached"] and set(row["reached"]) <= set(row["actions"]) for row in reach)
passed = []
for result in report["testResults"]:
    name = str(Path(result["name"]).resolve().relative_to(Path.cwd()))
    for test in result["assertionResults"]:
        assert test["status"] == "passed", test
        passed.append({"file": name, "test": test["fullName"], "status": "passed"})
assert len(passed) == count
per_file = {
    "rule-core-movement.mbt.test.ts": 1,
    "cunning-strike-source-pools.mbt.test.ts": 4,
    "suspended-grease-shield.mbt.test.ts": 6,
    "touch-ray-touch.mbt.test.ts": 24,
    "trip-ray-rebuke.mbt.test.ts": 3,
    "rule-core-reactions.mbt.test.ts": 1,
    "tactical-shift-core-return.mbt.test.ts": 8,
    "touch-ready-ray-shield.mbt.test.ts": 1,
    "ordinary-move-spike-ray.mbt.test.ts": 2,
    "movement-return-order.mbt.test.ts": 2,
    "ready-movement-unopposed.mbt.test.ts": 1,
    "scoped-nonhit-move.mbt.test.ts": 1,
}
assert (
    Counter(test["file"] for test in passed)
    == Counter(row["file"] for row in reach)
    == {file: per_file[Path(file).name] for file in expected_files}
)
if label == "scoped-nonhit":
    expected = [
        "init", "castSpike", "endDruid", "readyRay", "endRay",
        "startFirst", "enterFirst", "rollFirstSpike", "declineFirst",
        "startSecond", "enterSecond", "rollSecondSpike", "releaseRay",
        "targetRay", "hitRay", "rollCold", "endMover",
    ]
    assert reach[0]["reached"] == expected, reach
print(json.dumps({"phase": label, "passedTests": passed, "reach": reach}, indent=2))
PY
    printf '%s %s traces passed\n' "$label" "$expected_count"
  }

  run_phase historical-movement 1 src/rule-core-movement.mbt.test.ts
  run_phase historical-rest 38 \
    src/cunning-strike-source-pools.mbt.test.ts \
    src/suspended-grease-shield.mbt.test.ts \
    src/touch-ray-touch.mbt.test.ts \
    src/trip-ray-rebuke.mbt.test.ts \
    src/rule-core-reactions.mbt.test.ts
  run_phase current 9 \
    src/tactical-shift-core-return.mbt.test.ts \
    src/touch-ready-ray-shield.mbt.test.ts
  run_phase movement 5 \
    src/ordinary-move-spike-ray.mbt.test.ts \
    src/movement-return-order.mbt.test.ts \
    src/ready-movement-unopposed.mbt.test.ts
  run_phase scoped-nonhit 1 src/scoped-nonhit-move.mbt.test.ts
  printf '54 passed trace/replay records on %s\n' "$mbt_qualification_expected"
}

with_resource_lock_owner scripts/with-mbt-lock.sh bash -c \
  "$(declare -f exec_phase)
mbt_qualification_expected=\$1
mbt_qualification_durable=\$2
exec_phase" locked "$mbt_qualification_expected" "$mbt_qualification_durable" > "$mbt_qualification_durable/runner.log" 2>&1 || rc=$?
rc=${rc:-0}
(cd "$mbt_qualification_durable" && find . -type f ! -name SHA256SUMS -print0 |
  sort -z | xargs -0 sha256sum > SHA256SUMS) || { if [[ "$rc" = 0 ]]; then rc=1; fi; }
tar -czf "$mbt_qualification_durable.tar.gz" -C "$(dirname "$mbt_qualification_durable")" "$(basename "$mbt_qualification_durable")" ||
  { if [[ "$rc" = 0 ]]; then rc=1; fi; }
printf '%s\n' "$rc" > "$mbt_qualification_durable.dispatch.exit"
cat "$mbt_qualification_durable/runner.log"
printf 'dispatch exit %s, archive %s\n' "$rc" "$mbt_qualification_durable.tar.gz"
exit "$rc"
