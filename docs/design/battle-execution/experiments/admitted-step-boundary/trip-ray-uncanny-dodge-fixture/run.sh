#!/usr/bin/env bash
set -euo pipefail
cd /tmp/1349-mcp-trip-dodge-fixture
/workspace/.bedr-offload/offload --node 24 bash -c '
set -eu
git rev-parse HEAD HEAD^{tree}
git status --short
node --version
pnpm --version
uname -m
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --dir packages/mcp exec vitest run src/trip-ray-rebuke-public.test.ts --maxWorkers=1 --reporter=verbose
'
