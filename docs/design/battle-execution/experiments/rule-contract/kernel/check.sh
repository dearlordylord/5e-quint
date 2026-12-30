#!/usr/bin/env bash
# The checks of this experiment. `scenes` and `boundary` are light, the rest are
# heavy and independent, so run those side by side on the server.
# Usage: check.sh rules|orders|restarts|controls
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
here=docs/design/battle-execution/experiments/rule-contract/kernel
run() { pnpm exec tsx "$here/run.ts" "$@"; }
export -f run
export here
case ${1:-} in
rules)
  "$here/check-types.sh"
  run scenes
  run boundary
  ;;
orders) seq 8 | xargs -P 8 -I{} bash -c 'run orders {}/8' ;;
restarts | controls) run "$1" ;;
*)
  sed -n '4p' "$0"
  exit 64
  ;;
esac
echo "rule kernel: $1 passes"
