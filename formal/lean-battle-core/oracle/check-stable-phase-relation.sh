#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python3 tools/port/port.py --generate
lake build +Dnd.Invariant:olean
lake env lean -DwarningAsError=true oracle/StablePhaseRelation.lean
