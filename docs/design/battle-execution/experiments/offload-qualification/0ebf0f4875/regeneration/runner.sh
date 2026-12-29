#!/usr/bin/env bash
set -euo pipefail
expected=0ebf0f487586d9428a5d1531867e7c6f15c5e60b
work=/srv/logs/1349-0eb-regen-work
server_log=/srv/logs/1349-0eb-regen.log
server_exit=/srv/logs/1349-0eb-regen.exit
server_tar=/srv/logs/1349-0eb-regen.tar.gz
cd /tmp/1349-0eb-regen
mkdir -p "$work" /srv/logs
: > "$server_log"
record_metadata() {
  printf '%s\n' "$1"
  git rev-parse HEAD 'HEAD^{tree}'
  printf 'status\n'
  git status --porcelain=v1 --untracked-files=all
  node --version
  pnpm --version
  uname -srm
}
snapshot_sources() {
  python3 - "$1" <<'PY'
import hashlib
import json
import subprocess
import sys
from pathlib import Path
paths = subprocess.check_output(["git", "ls-files", "-z"]).decode().split("\0")
sources = {}
for name in paths:
    path = Path(name)
    if name and path.suffix in {".ts", ".tsx", ".qnt", ".dhall", ".sh"}:
        sources[name] = hashlib.sha256(path.read_bytes()).hexdigest()
records = [{"sha256": digest, "path": name} for name, digest in sorted(sources.items())]
Path(sys.argv[1]).write_text(json.dumps(records, indent=2) + "\n")
PY
}
run_regenerate() {
  local label=$1
  local command_status=0
  set +e
  pnpm regenerate > "$work/$label.log" 2>&1
  command_status=$?
  set -e
  cat "$work/$label.log" >> "$server_log"
  printf '%s exit %s\n' "$label" "$command_status" > "$work/$label-result.txt"
  return "$command_status"
}
record_step() {
  local label=$1
  record_metadata after >> "$work/$label-metadata.txt"
  git diff --binary > "$work/$label.patch"
  git diff --cached --binary > "$work/$label-staged.patch"
  git status --porcelain=v1 --untracked-files=all > "$work/$label-status.txt"
}
finish() {
  local finish_status=$?
  local archive_status=0
  trap - EXIT
  set +e
  record_metadata after-final >> "$work/metadata.txt"
  snapshot_sources "$work/source-after.json"
  if ! cmp -s "$work/source-before.json" "$work/source-after.json" && [ "$finish_status" -eq 0 ]; then finish_status=1; fi
  git diff --binary > "$work/working.patch"
  git diff --cached --binary > "$work/staged.patch"
  git status --porcelain=v1 --untracked-files=all > "$work/status-after.txt"
  if [ -s "$work/status-after.txt" ] && [ "$finish_status" -eq 0 ]; then finish_status=1; fi
  printf 'exit %s\n' "$finish_status" > "$work/result.txt"
  cat "$work/metadata.txt" "$work/result.txt" >> "$server_log"
  (cd "$work" && find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS)
  tar -czf "$server_tar" -C /srv/logs 1349-0eb-regen-work || archive_status=$?
  if [ "$archive_status" -ne 0 ] && [ "$finish_status" -eq 0 ]; then finish_status=$archive_status; fi
  printf '%s\n' "$finish_status" > "$server_exit"
  cat "$server_log"
  exit "$finish_status"
}
trap finish EXIT
: > "$work/first.log"
printf 'first metadata before\n' > "$work/first-metadata.txt"
record_metadata before >> "$work/first-metadata.txt"
record_metadata before > "$work/metadata.txt"
snapshot_sources "$work/source-before.json"
printf '%s\n' 'pnpm regenerate (direct; package command owns its lock)' > "$work/commands.txt"
cat "$work/commands.txt" >> "$server_log"
overall=0
first_status=0
second_status=not-run
if [ "$(git rev-parse HEAD)" != "$expected" ] || [ -n "$(git status --porcelain=v1 --untracked-files=all)" ]; then
  overall=1
else
  run_regenerate first || first_status=$?
  record_step first
  record_metadata after-first >> "$work/first-metadata.txt"
  if [ "$first_status" -ne 0 ]; then
    overall=$first_status
  elif [ "$(git rev-parse HEAD)" != "$expected" ] || [ -n "$(git status --porcelain=v1 --untracked-files=all)" ] || ! git diff --quiet || ! git diff --cached --quiet; then
    overall=1
  else
    record_metadata before > "$work/second-metadata.txt"
    second_status=0
    run_regenerate second || second_status=$?
    record_step second
    record_metadata after >> "$work/second-metadata.txt"
    if [ "$second_status" -ne 0 ]; then overall=$second_status; fi
  fi
fi
printf 'first %s\nsecond %s\n' "$first_status" "$second_status" > "$work/exits.txt"
exit "$overall"
