#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
lean_command=(lake env lean)
if [[ -n "${LEAN_PATH:-}" ]]; then
  lean_command=(lean)
fi
"${lean_command[@]}" -j1 -DwarningAsError=true oracle/ReactiveArmorLaw.lean
"${lean_command[@]}" -j1 -DwarningAsError=true oracle/SyntheticDefense.lean
