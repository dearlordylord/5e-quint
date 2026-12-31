#!/usr/bin/env bash
# Types, decoding, the frozen judge and my own plays. Run it on the server.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
here=docs/design/battle-execution/experiments/rule-contract/second-author
pnpm exec tsc --noEmit --strict --types node --skipLibCheck \
  --target ES2022 --lib ES2023 --module ESNext --moduleResolution Bundler \
  --allowImportingTsExtensions --exactOptionalPropertyTypes false \
  --pretty false $here/*.ts
echo "types check"
pnpm exec tsx $here/decode.ts
pnpm exec tsx $here/judge.ts
pnpm exec tsx $here/own.ts
