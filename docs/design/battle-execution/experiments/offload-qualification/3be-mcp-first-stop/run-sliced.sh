#!/usr/bin/env bash
set -euo pipefail
expected=3be48e97026a238354890e0de29fb355a39c3d24
out=.audit/1349-final-3be-mcp
mkdir -p "$out"
. scripts/resource-lock-owner.sh
snapshot() {
  printf '%s\n' "$1"
  git rev-parse HEAD 'HEAD^{tree}'
  git status --porcelain
  node --version
  pnpm --version
  uname -srm
}
unchanged() {
  test "$(git rev-parse HEAD)" = "$expected"
  test -z "$(git status --porcelain)"
}
unchanged
snapshot before > "$out/metadata.txt"
status=0
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --dir packages/mcp typecheck > "$out/typecheck.log" 2>&1 || status=$?
printf 'typecheck %s\n' "$status" > "$out/exits.txt"
(( status == 0 )) || exit "$status"
files=(
 selected-ray-public-admission.test.ts
 suspended-grease-shield-play.test.ts
 trip-ray-rebuke-public.test.ts
 tactical-shift-return-public.test.ts
 ready-ray-shield-public.test.ts
 two-core-rays-cold-public.test.ts
 two-core-rays-public.test.ts
 deflect-raging-attacker-play.test.ts
 ordinary-move-core-ray-public.test.ts
)
for file in "${files[@]}"; do
  unchanged
  status=0
  with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --dir packages/mcp exec vitest run "src/$file" --maxWorkers=1 --bail 1 > "$out/$file.log" 2>&1 || status=$?
  printf '%s %s\n' "$file" "$status" >> "$out/exits.txt"
  cat "$out/$file.log"
  unchanged
  (( status == 0 )) || exit "$status"
done
snapshot after >> "$out/metadata.txt"
