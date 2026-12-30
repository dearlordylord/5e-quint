#!/usr/bin/env bash
# Typechecks only this experiment.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
pnpm exec tsc --noEmit --strict --types node --skipLibCheck \
  --target ES2022 --lib ES2023,ESNext.Collection --module ESNext \
  --moduleResolution Bundler --allowImportingTsExtensions \
  --exactOptionalPropertyTypes false --pretty false \
  docs/design/battle-execution/experiments/rule-contract/opaque-host/*.ts
echo "opaque host types check"
