#!/usr/bin/env bash
# Battle Runtime's own sources need compiler options that the older experiments
# reject. They have their own typecheck, so only errors in experiments count.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
output=$(pnpm exec tsc --noEmit --strict --types node --skipLibCheck \
  --target ES2022 --lib ES2023 --module NodeNext --moduleResolution NodeNext \
  --allowImportingTsExtensions --pretty false \
  docs/design/battle-execution/experiments/change-lifecycle/*.ts || true)
if grep '^docs/' <<<"$output"; then exit 1; fi
grep -v '^packages/\|^ ' <<<"$output" | grep . && exit 1
echo "change-lifecycle types check"
