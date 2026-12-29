#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python3 tools/port/port.py --generate
lake env lean -DwarningAsError=true oracle/StableTraversalResidual.lean
