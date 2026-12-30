#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python3 tools/port/port.py --generate
lake build +Dnd.Run:olean
lake env lean -DwarningAsError=true -R oracle -o .lake/build/lib/lean/StablePhaseRelation.olean oracle/StablePhaseRelation.lean
lake env lean -DwarningAsError=true oracle/StableFiniteTraversal.lean
