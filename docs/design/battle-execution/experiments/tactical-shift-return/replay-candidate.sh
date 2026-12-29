#!/usr/bin/env bash
set -euo pipefail
export PATH=/home/node/.local/share/mise/installs/node/22/bin:$PATH
cd /tmp/dnd-1349-tactical-shift-core-return
. scripts/resource-lock-owner.sh
node -v
pnpm -v
git show -s --format='%H %P %s'
git status --short
realpath packages/battle-runtime/node_modules/@dnd/surface packages/battle-runtime/node_modules/@dnd/shared
export DND_TACTICAL_SHIFT_TEST_TIMEOUT_MS="${2:-5000}"
printf "Vitest test timeout %s ms\n" "$DND_TACTICAL_SHIFT_TEST_TIMEOUT_MS"
case "${1:?Use candidate or core-miss}" in
  candidate)
    with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm --filter @dnd/battle-runtime exec vitest run src/tactical-shift-core-return.test.ts --pool=threads --maxWorkers=1 --testTimeout="$DND_TACTICAL_SHIFT_TEST_TIMEOUT_MS"
    ;;
  core-miss)
    with_resource_lock_owner scripts/with-broad-workspace-lock.sh bash /tmp/dnd-1349-tactical-shift-evidence/run-core-miss.sh
    ;;
esac
