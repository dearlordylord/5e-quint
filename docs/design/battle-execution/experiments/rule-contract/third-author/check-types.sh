#!/usr/bin/env bash
# Typechecks this folder with the prototype it plays on.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
pnpm exec tsc --noEmit --strict --types node --skipLibCheck \
  --target ES2022 --lib ES2023 --module ESNext --moduleResolution Bundler \
  --exactOptionalPropertyTypes false --pretty false \
  docs/design/battle-execution/experiments/rule-contract/third-author/*.ts
echo "third-author types check"
