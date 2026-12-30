#!/usr/bin/env bash
# The checks of this experiment. `restarts` and `controls` take minutes.
# Usage: check.sh types|play|controls|restarts
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
here=docs/design/battle-execution/experiments/rule-contract/opaque-host
run() { pnpm exec tsx "$here/run.ts" "$1"; }
case ${1:-} in
types)
  # count.ts reaches into Battle Runtime, which has stricter options of its own.
  pnpm exec tsc --noEmit --strict --types node --skipLibCheck \
    --target ES2023 --lib ESNext --module ESNext --moduleResolution Bundler \
    --allowImportingTsExtensions --exactOptionalPropertyTypes false \
    --pretty false "$here"/*.ts | grep '^docs/' && exit 1
  ;;
play)
  run scenes
  run hidden
  run orders
  run emptied
  run unknown
  pnpm exec tsx "$here/count.ts"
  ;;
controls | restarts) run "$1" ;;
*)
  sed -n '3p' "$0"
  exit 64
  ;;
esac
echo "opaque-host: $1 passes"
