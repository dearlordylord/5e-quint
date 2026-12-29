#!/usr/bin/env bash
set -euo pipefail
expected=3be48e97026a238354890e0de29fb355a39c3d24
out=.audit/1349-final-3be-regeneration
mkdir -p "$out"
snapshot() {
  printf '%s\n' "$1"
  git rev-parse HEAD 'HEAD^{tree}'
  git status --porcelain
  node --version
  pnpm --version
  uname -srm
}
for label in first second; do
  test "$(git rev-parse HEAD)" = "$expected"
  test -z "$(git status --porcelain)"
  snapshot before > "$out/$label-metadata.txt"
  status=0
  pnpm regenerate > "$out/$label.log" 2>&1 || status=$?
  printf '%s exit %s\n' "$label" "$status" > "$out/$label-result.txt"
  snapshot after >> "$out/$label-metadata.txt"
  git diff --binary > "$out/$label.patch"
  git diff --cached --binary > "$out/$label-staged.patch"
  git status --porcelain > "$out/$label-status.txt"
  cat "$out/$label-result.txt"
  cat "$out/$label-status.txt"
  (( status == 0 )) || exit "$status"
  test "$(git rev-parse HEAD)" = "$expected"
  test -z "$(git status --porcelain)"
  git diff --quiet
  git diff --cached --quiet
done
