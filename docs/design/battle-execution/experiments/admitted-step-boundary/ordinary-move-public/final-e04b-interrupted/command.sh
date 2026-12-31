#!/usr/bin/env bash
set -euo pipefail
expected_sha=${1:?Provide the exact final commit SHA}
raw_log=${2:?Provide the path for the ARM transcript}
test "$(git rev-parse HEAD)" = "$expected_sha"
test -z "$(git status --porcelain)"
qualification_exit=0
/workspace/.bedr-offload/offload --pull --node 24 bash -c '
  set -euo pipefail
  report_snapshot() {
    printf "snapshot=%s\n" "$1"
    git rev-parse HEAD HEAD^{tree}
    git rev-parse HEAD:packages/mcp/src/ordinary-move-core-ray-public.test.ts HEAD:packages/mcp/src/play-session-continuation-descriptor.gen.ts
    node --version
    pnpm --version
    uname -m
    git status --porcelain
  }
  test "$(git rev-parse HEAD)" = "$1"
  report_snapshot before
  . scripts/resource-lock-owner.sh
  check_exit=0
  with_resource_lock_owner scripts/with-resource-lock.sh broad bash -c "
    pnpm --dir packages/mcp typecheck &&
    pnpm --dir packages/mcp exec vitest run \
      src/selected-ray-public-admission.test.ts \
      src/suspended-grease-shield-play.test.ts \
      src/trip-ray-rebuke-public.test.ts \
      src/tactical-shift-return-public.test.ts \
      src/ready-ray-shield-public.test.ts \
      src/two-core-rays-cold-public.test.ts \
      src/two-core-rays-public.test.ts \
      src/deflect-raging-attacker-play.test.ts \
      src/ordinary-move-core-ray-public.test.ts \
      --maxWorkers=1 --bail 1
  " || check_exit=$?
  report_snapshot after
  test "$(git rev-parse HEAD)" = "$1"
  test -z "$(git status --porcelain)"
  printf "qualification_exit=%s\n" "$check_exit"
  exit "$check_exit"
' final-mcp-evidence "$expected_sha" 2>&1 | tee "$raw_log" || qualification_exit=$?
{
  printf 'local-after-pull\n'
  git rev-parse HEAD HEAD^{tree}
  git status --porcelain
  printf 'offload_exit=%s\n' "$qualification_exit"
} | tee -a "$raw_log"
test "$(git rev-parse HEAD)" = "$expected_sha"
test -z "$(git status --porcelain)"
exit "$qualification_exit"
