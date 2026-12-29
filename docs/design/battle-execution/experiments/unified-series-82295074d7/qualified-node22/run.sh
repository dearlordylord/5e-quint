#!/usr/bin/env bash
set -u
export PATH=/home/node/.local/share/mise/installs/node/22/bin:$PATH
cd /tmp/dnd-1349-current-replay

{
  printf 'PATH=%s\n' "$PATH"
  printf 'node_path=%s\n' "$(command -v node)"
  printf 'node_version=%s\n' "$(node --version)"
  printf 'pnpm_exec_node=%s\n' "$(pnpm exec node -p 'process.version + " " + process.execPath')"
} > /tmp/1349-unified-82295074d7-node22/version.txt
node --version | grep -Eq '^v22\.' || { printf 'STOP node-version-assertion 1\n' > /tmp/1349-unified-82295074d7-node22/result.txt; exit 1; }
pnpm exec node -p 'process.version' | grep -Eq '^v22\.' || { printf 'STOP pnpm-node-version-assertion 1\n' > /tmp/1349-unified-82295074d7-node22/result.txt; exit 1; }

run_one() {
  local name="$1"
  shift
  "$@" >"/tmp/1349-unified-82295074d7-node22/rawlogs/${name}.log" 2>&1
  local rc=$?
  printf '%s %s\n' "$name" "$rc" >> /tmp/1349-unified-82295074d7-node22/exitcodes.txt
  if (( rc != 0 )); then
    printf 'STOP %s %s\n' "$name" "$rc" > /tmp/1349-unified-82295074d7-node22/result.txt
    return "$rc"
  fi
}

: > /tmp/1349-unified-82295074d7-node22/exitcodes.txt
run_one composition-series pnpm exec tsx docs/design/battle-execution/experiments/composition-series/run.ts --seed 1349 --runs 512 --list-interactions || exit $?
run_one ordered-hit-pressure pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/pressure.ts || exit $?
run_one diverse-pending-work pnpm exec tsx docs/design/battle-execution/experiments/composition-series/diverse-pending-work.ts --seed 1349 --runs 32 || exit $?
run_one ordered-hit-authority pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/authority-trial.ts || exit $?
printf 'ALL 0\n' > /tmp/1349-unified-82295074d7-node22/result.txt
