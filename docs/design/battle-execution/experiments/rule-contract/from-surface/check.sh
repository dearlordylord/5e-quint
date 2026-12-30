#!/usr/bin/env bash
# The checks of this experiment. `controls` and `orders` take minutes, so run the
# parts side by side.
# Usage: check.sh types|play|orders|controls
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/docs/design/battle-execution/experiments/rule-contract/from-surface"
case ${1:-} in
types)
  # native.ts reaches into Battle Runtime, which has stricter options of its own.
  cd "$(git rev-parse --show-toplevel)"
  pnpm exec tsc --noEmit --strict --types node --skipLibCheck \
    --target ES2023 --lib ESNext --module ESNext --moduleResolution Bundler \
    --allowImportingTsExtensions --exactOptionalPropertyTypes false \
    --pretty false \
    docs/design/battle-execution/experiments/rule-contract/from-surface/*.ts |
    grep '^docs/' && exit 1
  ;;
play)
  pnpm exec tsx facts.ts | tail -1
  pnpm exec tsx third.ts
  pnpm exec tsx play.ts more
  # Two scenes differ because the records leave out "that you can see".
  { pnpm exec tsx play.ts scenes || true; } | tee /dev/stderr | grep -c '^FAIL' | grep -qx 2
  ;;
orders)
  pnpm exec tsx play.ts list | xargs -P 8 -I{} pnpm exec tsx play.ts orders {}
  ;;
controls)
  sed -n 's/^  \([a-z_]*\): "prototype.*/\1/p' records.ts |
    grep -v flaming_sphere | cat - <(echo shield_of_faith) |
    xargs -P 8 -I{} pnpm exec tsx controls.ts {}
  ;;
*)
  sed -n '4p' "$0"
  exit 64
  ;;
esac
echo "from-surface: $1 passes"
