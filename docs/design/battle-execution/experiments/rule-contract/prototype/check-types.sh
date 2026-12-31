#!/usr/bin/env bash
# Typechecks only this prototype. Run it on the server.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
pnpm exec tsc --noEmit --strict --types node --skipLibCheck \
  --target ES2022 --lib ES2023 --module ESNext --moduleResolution Bundler \
  --exactOptionalPropertyTypes false --pretty false \
  docs/design/battle-execution/experiments/rule-contract/prototype/*.ts
echo "rule-contract types check"
