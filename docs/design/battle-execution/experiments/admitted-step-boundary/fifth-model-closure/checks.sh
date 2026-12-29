#!/usr/bin/env bash
set -uo pipefail
set -x
git rev-parse HEAD 'HEAD^{tree}'
git status --porcelain=v1
node --version
pnpm --version
. scripts/resource-lock-owner.sh
export CI=1 NO_COLOR=1
with_resource_lock_owner scripts/with-broad-workspace-lock.sh bash -c '
  result=0
  for check in check:qnt-inventory check:mbt-driver-closure check:qnt-proof-closure; do
    status=0
    pnpm "$check" || status=$?
    printf "%s exit %s\n" "$check" "$status"
    ((status == 0)) || result="$status"
  done
  exit "$result"
'
static_result=$?
quint=/workspace/typescript/dnd/node_modules/.bin/quint
model=packages/battle-runtime/battle-runtime-ready-movement-unopposed.mbt.qnt
evidence=/tmp/1349-fifth-closure-evidence
with_resource_lock_owner scripts/with-mbt-lock.sh bash -eux -c '
  pnpm exec "$1" --version
  pnpm exec "$1" typecheck "$2"
  pnpm exec "$1" run "$2" --main battleRuntimeReadyMovementUnopposedMbt --init initUnopposedChild --step stepUnopposed --max-steps 23 --max-samples 1 --n-traces 1 --n-threads 1 --seed 1349 --backend rust --mbt --observation "scene.phase == NextRound" --out-itf "$3/repaired-{seq}.itf.json" --verbosity 1
' _ "$quint" "$model" "$evidence"
model_result=$?
printf 'Static exit %s\nModel exit %s\n' "$static_result" "$model_result"
git status --porcelain=v1
((static_result == 0 && model_result == 0))
