#!/usr/bin/env bash
# Every check of this prototype. Heavy, so run it on the server.
# Usage: check.sh [COMMIT]   COMMIT holds the frozen fight if this tree does not.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
contract=docs/design/battle-execution/experiments/rule-contract
here=$contract/prototype
if [ $# -gt 0 ]; then
  frozen=$PWD/node_modules/.cache/rule-contract/frozen-$1
  mkdir -p "$frozen"
  git cat-file -e "$1^{commit}" || git fetch -q origin "$1"
  git archive "$1" "$contract/expectations" | tar -x -C "$frozen"
  export EXPECTATIONS=$frozen/$contract/expectations
fi
run() { pnpm exec tsx "$here/run.ts" "$@"; }
export -f run
export here
"$here/check-types.sh"
pnpm exec tsx "$here/decoding.ts"
run scenes
run scenes | sed -n 's/^ok   \([^ ]*\)\(,.*\| (own)\)$/\1/p' |
  xargs -P 8 -I{} bash -c 'run orders {}'
run restarts
run controls
echo "rule contract: all checks pass"
