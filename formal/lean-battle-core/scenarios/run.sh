#!/usr/bin/env bash
# Replays every scenario and diffs it against its expected output.
set -uo pipefail
export PATH="$HOME/.elan/bin:$PATH"
cd "$(dirname "$0")/.."
python3 tools/port/port.py --generate || { echo "SCENARIOS FAIL: tools/port/port.py --generate"; exit 1; }
lake build battle >/dev/null || { echo "SCENARIOS FAIL: build"; exit 1; }
status=0
for input in scenarios/*.txt; do
  expected="${input%.txt}.expected"
  if diff -u "$expected" <(.lake/build/bin/battle < "$input"); then echo "ok $input"
  else echo "FAIL $input"; status=1; fi
done
exit $status
