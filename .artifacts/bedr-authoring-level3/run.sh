#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
d=.artifacts/bedr-authoring-level3
export XDG_CACHE_HOME="$PWD/$d/.cache"
git rev-parse HEAD
pnpm exec node --version
pnpm exec dhall-to-json --version
tsc=node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js
pnpm exec node "$tsc" --noEmit --strict --allowImportingTsExtensions --module nodenext --target es2023 --skipLibCheck "$d"/*.mts
pnpm exec node "$d/check.mjs"
pnpm exec node "$d/surface.mjs"
