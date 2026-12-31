#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
pnpm exec tsc --noEmit --strict --target es2022 --module nodenext --allowImportingTsExtensions --skipLibCheck cases/controls.ts
pnpm exec tsx run.mjs "$@"
