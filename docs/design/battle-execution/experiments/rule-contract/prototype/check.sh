#!/usr/bin/env bash
# The checks of this prototype. Heavy, so run each part on the server, all of
# them side by side.
# Usage: check.sh rules|orders|restarts|controls|parts
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
here=docs/design/battle-execution/experiments/rule-contract/prototype
run() { pnpm exec tsx "$here/run.ts" "$@"; }
export -f run
export here
# One process for each line of the input.
each() { xargs -P 8 -I{} bash -c "run $1 {}"; }
case ${1:-} in
rules)
  "$here/check-types.sh"
  pnpm exec tsx "$here/decoding.ts"
  run scenes
  run identity
  run judge
  ;;
orders)
  run scenes | sed -n 's/^ok   \([^ ]*\)\(,.*\| (own)\)$/\1/p' | each orders
  ;;
restarts) run scenes | sed -n 's/^ok   \([^ ]*\),.*$/\1/p' | each restarts ;;
controls) run controls cores ;;
parts) run controls list | grep -v '^cores$' | each controls ;;
*)
  sed -n '4p' "$0"
  exit 64
  ;;
esac
echo "rule contract: $1 passes"
