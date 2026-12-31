#!/usr/bin/env bash
set -euo pipefail
sha=${1:?SHA}
tree=${2:?tree}
run=${3:?run ID}
[[ "$sha" =~ ^[0-9a-f]{40}$ && "$tree" =~ ^[0-9a-f]{40}$ && "$run" =~ ^[A-Za-z0-9_-]+$ ]]
out=/srv/logs/1349-runtime-quality-$sha-$run
mkdir "$out"
export CI=1 NO_COLOR=1
record_source() {
  local when="$1"
  git rev-parse HEAD 'HEAD^{tree}' > "$out/source-$when.txt" &&
    git status --porcelain=v1 --untracked-files=all > "$out/status-$when.txt" &&
    python3 - > "$out/tracked-$when.jsonl" <<'PY'
import hashlib
import json
import os
from pathlib import Path
import subprocess

index_paths = subprocess.check_output(["git", "ls-files", "--cached", "-z"])
for raw_name in sorted(set(index_paths.split(b"\x00")) - {b""}):
    name = os.fsdecode(raw_name)
    path = Path(name)
    if path.is_symlink():
        record = {"path": name, "kind": "symlink", "sha256": hashlib.sha256(os.readlink(raw_name)).hexdigest()}
    elif path.is_dir():
        continue
    elif path.is_file():
        with path.open("rb") as handle:
            record = {"path": name, "kind": "file", "sha256": hashlib.file_digest(handle, "sha256").hexdigest()}
    elif not path.exists():
        record = {"path": name, "kind": "missing"}
    else:
        raise TypeError(f"Unsupported tracked path: {name}")
    print(json.dumps(record))
PY
}

export out sha tree
phases=(preflight manifest complexity circular table authored)
current=preflight
source_guard() {
  local when=$1
  record_source "$when" || return
  printf '%s\n%s\n' "$sha" "$tree" | cmp - "$out/source-$when.txt" || return
  [[ ! -s "$out/status-$when.txt" ]] || return
  if [[ "$when" != before ]]; then
    cmp "$out/tracked-before.jsonl" "$out/tracked-$when.jsonl" || return
  fi
}
export -f record_source source_guard

finish() {
  local result=$? guard=0 phase
  trap - EXIT
  set +e
  if [[ -s "$out/tracked-before.jsonl" ]]; then
    source_guard after > "$out/after.log" 2>&1 || guard=$?
    printf '%s\n' "$guard" > "$out/after.exit" || guard=1
    if (( result == 0 && guard != 0 )); then result=$guard; current=final-source-guard; fi
  fi
  if (( result != 0 )); then printf '%s %s\n' "$current" "$result" > "$out/first-stop.txt"; fi
  for phase in "${phases[@]}"; do
    [[ ! -f "$out/$phase.exit" ]] || continue
    if [[ "$phase" == "$current" && "$result" != 0 ]]; then
      printf '%s\n' "$result" > "$out/$phase.exit"
    else
      printf 'UNRUN\n' > "$out/$phase.exit"
    fi
  done
  printf '%s\n' "$result" > "$out/result.exit" || result=1
  (cd "$out" && find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 -r sha256sum -- > SHA256SUMS) || result=1
  tar -czf "$out.tar.gz" -C /srv/logs "${out##*/}" || result=1
  sha256sum -- "$out.tar.gz" > "$out.tar.gz.sha256" || result=1
  printf '%s\n' "$result" > "$out.dispatch.exit" || result=1
  printf 'archive %s.tar.gz\ndispatch exit %s\n' "$out" "$result"
  if [[ -f "$out/first-stop.txt" ]]; then
    cat "$out/first-stop.txt"
    [[ ! -f "$out/$current.log" ]] || tail -30 "$out/$current.log"
  fi
  exit "$result"
}
trap finish EXIT

{
  root=$(git rev-parse --show-toplevel)
  git_dir=$(git rev-parse --path-format=absolute --git-dir)
  common_dir=$(git rev-parse --path-format=absolute --git-common-dir)
  [[ "$PWD" == "$root" && "$git_dir" != "$common_dir" ]]
  if git symbolic-ref --quiet HEAD; then exit 1; else [[ $? == 1 ]]; fi
  printf 'cwd=%s pid=%s ppid=%s\n' "$PWD" "$$" "$PPID"
  date -u
  uname -srm
  node --version
  pnpm --version
  if command -v dhall-to-json; then dhall-to-json --version; fi
  major=$(node -p 'process.versions.node.split(".")[0]')
  [[ "$major" == 24 ]]
  source_guard before
  . scripts/resource-lock-owner.sh
} > "$out/preflight.log" 2>&1
printf '0\n' > "$out/preflight.exit"

locked_phase() {
  current=$1
  shift
  local status=0
  printf '%q ' "$@" > "$out/$current.command"
  printf '\n' >> "$out/$current.command"
  with_resource_lock_owner scripts/with-resource-lock.sh broad bash -euo pipefail -c '
    phase=$1
    shift
    end_guard() {
      local command_status=$? guard_status=0
      trap - EXIT
      source_guard "$phase-after" || guard_status=$?
      printf "%s\n" "$guard_status" > "$out/$phase.guard.exit" || exit 1
      if (( command_status != 0 )); then exit "$command_status"; fi
      exit "$guard_status"
    }
    trap end_guard EXIT
    source_guard "$phase-before"
    "$@"
  ' runtime-lock "$current" "$@" > "$out/$current.log" 2>&1 || status=$?
  printf '%s\n' "$status" > "$out/$current.exit"
  return "$status"
}

orig=/srv/logs/1349-qualified-runtime-$sha-qualification
(cd "$orig" && sha256sum --quiet -c SHA256SUMS)
cmp "$orig/tracked-before.jsonl" "$out/tracked-before.jsonl"
cp "$orig/vitest.json" "$orig/vitest-files.txt" "$out/"
current=manifest
python3 - "$out" > "$out/manifest.log" 2>&1 <<'PY'
import json
from collections import Counter
from pathlib import Path
import sys

out = Path(sys.argv[1])
files = (out / "vitest-files.txt").read_text().splitlines()
report = json.loads((out / "vitest.json").read_text())
assert len(files) == len(set(files)) == 30
assert report["success"], "Vitest JSON did not report success"
expected = [
    "returns to the original Move through 'direct Ray'",
    "returns to the original Move through 'nested Ready Move before Ray'",
    "offers Ready after Spike Growth consumes only Temporary HP in native Move",
    "refuses a retained Spike Growth whose casting is missing",
    "retains the scoped Move damage callee through Ready and a fresh crossing",
    "shares the non-hit decision for 'positive HP loss'",
    "shares the non-hit decision for 'zero damage from immunity'",
    "restores pending Spike before the same new crossing",
    "returns Tactical Shift's earlier movement before the nested Ready Move",
    "restores ordinary Move ownership with an earlier Ready movement in the result",
    "reports a nested Ready Move without an Opportunity Attack",
]
actual_files = []
total = 0
for suite in report["testResults"]:
    raw_name = suite["name"]
    matches = [name for name in files if raw_name == name or raw_name.endswith("/" + name)]
    assert len(matches) == 1, raw_name
    name = matches[0]
    actual_files.append(name)
    results = suite["assertionResults"]
    assert suite["status"] == "passed" and results, (name, suite["status"])
    for case in results:
        assert case["status"] == "passed", (name, case["fullName"], case["status"])
    if name == "src/ordinary-move-spike-core-return.test.ts":
        actual = Counter(case["title"] for case in results)
        assert actual == Counter(expected), actual
    print(f"{name} {len(results)} passed")
    total += len(results)
assert Counter(actual_files) == Counter(files), actual_files
assert total == report["numPassedTests"] == report["numTotalTests"], total
print(f"{len(actual_files)} files, {total} passed cases, {len(expected)} scoped cases")
PY
printf '0\n' > "$out/manifest.exit"
locked_phase complexity pnpm check:complexity
locked_phase circular pnpm circular
locked_phase table pnpm check:test-table-facts
locked_phase authored pnpm check:authored-id-dispatch
