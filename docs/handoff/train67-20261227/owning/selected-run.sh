#!/usr/bin/env bash
set -euo pipefail
E=[private execution evidence]
cd [isolated checkout]
source scripts/resource-lock-owner.sh
export COREPACK_ENABLE_NETWORK=0
with_resource_lock_owner scripts/with-broad-workspace-lock.sh [private resource runner] lint 2 900 [isolated checkout] python3 [private execution evidence] root-oxlint node scripts/run-oxlint.mjs
with_resource_lock_owner scripts/with-broad-workspace-lock.sh [private resource runner] tsc 2 900 [isolated checkout] python3 [private execution evidence] workspace-typecheck pnpm run typecheck:turbo
with_resource_lock_owner scripts/with-broad-workspace-lock.sh [private resource runner] lint 2 900 [isolated checkout] python3 [private execution evidence] complexity pnpm check:complexity
