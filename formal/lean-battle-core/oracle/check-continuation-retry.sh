#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -n "${LEAN_PATH:-}" ]]; then
  lean -j1 -DwarningAsError=true oracle/ContinuationRetry.lean
else
  lake env lean -j1 -DwarningAsError=true oracle/ContinuationRetry.lean
fi
