#!/usr/bin/env bash
set -euo pipefail
export PATH=/home/node/.local/share/mise/installs/node/22/bin:$PATH
cd /tmp/dnd-1349-spike-runtime-admission
evidence_dir=/tmp/dnd-1349-spike-admission-evidence.WSe8Vn
. scripts/resource-lock-owner.sh
case "${1:?Specify install, reference or observer}" in
  install)
    node -v
    pnpm -v
    git show -s --format='%H %P %s'
    git status --short
    with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm install --offline --frozen-lockfile --ignore-scripts
    ;;
  reference)
    git show -s --format='%H %P %s'
    with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm --filter @dnd/battle-runtime exec vitest run src/spike-runtime-admission.test.ts --pool=threads --maxWorkers=1 -t 'native Spike Growth'
    ;;
  observer)
    git show -s --format='%H %P %s'
    with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm --filter @dnd/battle-runtime exec vitest run src/spike-runtime-admission.test.ts --pool=threads --maxWorkers=1 -t 'makes its non-hit damage available'
    ;;
esac
