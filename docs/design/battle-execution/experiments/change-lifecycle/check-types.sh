#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
pnpm exec tsc --noEmit --strict --types node --skipLibCheck --target esnext \
  --module NodeNext --moduleResolution NodeNext --allowImportingTsExtensions \
  docs/design/battle-execution/experiments/change-lifecycle/*.ts
