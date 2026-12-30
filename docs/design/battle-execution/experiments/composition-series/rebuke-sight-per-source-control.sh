#!/usr/bin/env bash
# Each mutation removes one part of the Rebuke eligibility rule. The case must
# then stop at that part's question. rules.ts is restored on exit.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
experiments=docs/design/battle-execution/experiments
rules=$experiments/ordered-hit/rules.ts
work=$(mktemp -d)
cp "$rules" "$work/rules.ts"
trap 'cp "$work/rules.ts" "$rules"; rm -rf "$work"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

control() {
  local label=$1 before=$2 after=$3 question=$4
  cp "$work/rules.ts" "$rules"
  python3 - "$rules" "$before" "$after" <<'PY'
import sys
path, before, after = sys.argv[1:]
source = open(path).read()
assert source.count(before) == 1, before
open(path, "w").write(source.replace(before, after))
PY
  if pnpm exec tsx "$experiments/composition-series/rebuke-sight-per-source.ts" >"$work/output" 2>&1; then
    echo "$label: the case still passes"
    exit 1
  fi
  if ! grep -F "actual: '$question'," "$work/output"; then
    cat "$work/output"
    echo "$label: stopped somewhere else"
    exit 1
  fi
  echo "$label: rejected"
}

# One registration's facts stand for every source, as before the repair.
control per-registration-facts \
  'sightBySource[source];' \
  'Object.values(sightBySource)[0];' \
  'far damage Hellish Rebuke?'
control missing-facts-read-as-seen \
  'sightBySource[source];' \
  'sightBySource[source] ?? Object.values(sightBySource)[0];' \
  'unplaced damage Hellish Rebuke?'
control no-total-cover-check \
  'if (sourceSight.spatial?.cover === "total") return;' \
  '' \
  'walled damage Hellish Rebuke?'
control no-sight-check \
  'if (sight.tag !== "sees") return;' \
  '' \
  'blinded self damage Hellish Rebuke?'
