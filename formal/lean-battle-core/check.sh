#!/usr/bin/env bash
# Gate for every branch: build, then reject escape hatches.
set -uo pipefail
export PATH="$HOME/.elan/bin:$PATH"
cd "$(dirname "$0")"
python3 tools/port/port.py --generate || { echo "GATE FAIL: tools/port/port.py --generate"; exit 1; }
out=$(lake build 2>&1); code=$?
echo "$out" | tail -30
[ $code -eq 0 ] || { echo "GATE FAIL: build"; exit 1; }
if echo "$out" | grep -qE "declaration uses 'sorry'|warning"; then echo "GATE FAIL: warnings or sorry in build output"; exit 1; fi
if grep -rnE '\b(sorry|admit|native_decide|unsafe|partial|implemented_by)\b|^\s*axiom\b' --include='*.lean' Dnd Dnd.lean Main.lean 2>/dev/null | grep -v '^\S*:[0-9]*:\s*--'; then
  echo "GATE FAIL: escape hatch found above"; exit 1; fi
echo "GATE PASS"
