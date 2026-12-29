#!/usr/bin/env bash
set -euo pipefail

ea_regeneration_expected=ea752a66a032222a7a936dbad6a57d1a1997d6a2
ea_regeneration_out=/srv/logs/1349-ea752-first-regeneration
mkdir "$ea_regeneration_out"
export CI=1 NO_COLOR=1

record_source() {
  local when="$1"
  git rev-parse HEAD 'HEAD^{tree}' > "$ea_regeneration_out/source-$when.txt" &&
    git status --porcelain=v1 --untracked-files=all > "$ea_regeneration_out/status-$when.txt" &&
    python3 - > "$ea_regeneration_out/tracked-$when.jsonl" <<'PY'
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

finish() {
  local status=$? postflight=0
  trap - EXIT
  set +e
  record_source after || postflight=$?
  git diff --no-ext-diff --binary HEAD | gzip -n > "$ea_regeneration_out/tracked.patch.gz" || postflight=$?
  git diff --no-ext-diff --cached --binary HEAD | gzip -n > "$ea_regeneration_out/staged.patch.gz" || postflight=$?
  if [[ "$status" = 0 ]] &&
    { [[ "$postflight" != 0 ]] ||
      ! cmp -s "$ea_regeneration_out/source-before.txt" "$ea_regeneration_out/source-after.txt"; }; then
    status=1
  fi
  printf '%s\n' "$postflight" > "$ea_regeneration_out/postflight.exit"
  printf '%s\n' "$status" > "$ea_regeneration_out/result.exit"
  (cd "$ea_regeneration_out" && find . -type f ! -name SHA256SUMS -print0 |
    sort -z | xargs -0 -r sha256sum -- > SHA256SUMS) ||
    { if [[ "$status" = 0 ]]; then status=1; fi; }
  tar -czf "$ea_regeneration_out.tar.gz" -C "$(dirname "$ea_regeneration_out")" "$(basename "$ea_regeneration_out")" ||
    { if [[ "$status" = 0 ]]; then status=1; fi; }
  printf '%s\n' "$status" > "$ea_regeneration_out.dispatch.exit" ||
    { if [[ "$status" = 0 ]]; then status=1; fi; }
  printf 'source %s\narchive %s.tar.gz\ndispatch exit %s\n' "$ea_regeneration_expected" "$ea_regeneration_out" "$status"
  if [[ -s "$ea_regeneration_out/generator.exit" ]]; then
    printf 'generator exit %s\n' "$(cat "$ea_regeneration_out/generator.exit")"
    tail -80 "$ea_regeneration_out/generator.log"
  fi
  exit "$status"
}
trap finish EXIT

test "$PWD" = "$(git rev-parse --show-toplevel)"
test "$(git rev-parse --path-format=absolute --git-dir)" != "$(git rev-parse --path-format=absolute --git-common-dir)"
record_source before
test "$(git rev-parse HEAD)" = "$ea_regeneration_expected"
test ! -s "$ea_regeneration_out/status-before.txt"
{
  printf 'worktree %s\n' "$PWD"
  node --version
  pnpm --version
  uname -srm
} > "$ea_regeneration_out/metadata.txt"
test "$(node -p 'process.versions.node.split(".")[0]')" = 24
printf '%s\n' 'pnpm regenerate' > "$ea_regeneration_out/command.txt"

generator_status=0
# This package entry point acquires the broad lock itself.
pnpm regenerate > "$ea_regeneration_out/generator.log" 2>&1 || generator_status=$?
printf '%s\n' "$generator_status" > "$ea_regeneration_out/generator.exit"
exit "$generator_status"
