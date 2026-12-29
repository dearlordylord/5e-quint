#!/usr/bin/env bash
# Random battles in both engines, see README.md.
#   oracle/fuzz/run.sh 1 300      these seeds
#   oracle/fuzz/run.sh 17         one seed
#   FUZZ_KEEP=1                   write the new cases to oracle/fuzz/found/ and not to oracle/fuzz/.work/new/
#   FUZZ_JOBS=3                   processes
# Exit status 0 if nothing is new, 1 if something is, or if fewer than 95% of requested seeds reach a winner or command horizon. The summary is the last line.
set -uo pipefail
cd "$(dirname "$0")/../.."
export PATH="$HOME/.elan/bin:$PATH"
. oracle/pin.sh
[[ $# -ge 1 ]] || { sed -n 2,7p "$0"; exit 2; }
work=oracle/fuzz/.work
mkdir -p "$work"
engine="${ORACLE_ENGINE:-oracle/.engine/engine.mjs}"
[[ -n ${ORACLE_ENGINE:-} ]] || oracle/setup-ts.sh || exit 2
python3 tools/port/port.py --generate || exit 2
if [[ ${FUZZ_ENGINE_ONLY:-0} != 1 ]]; then
  lake build oracle-lean >"$work/build.log" 2>&1 || { cat "$work/build.log"; exit 2; }
fi
python3 oracle/fuzz/pool.py "$work/pool.json" || exit 2
node -e 'const j = (f) => JSON.parse(require("fs").readFileSync(f, "utf8"));
  console.log(JSON.stringify({ ...j("oracle/sheets.generated.json"), ...j("oracle/sheets.json") }))' >"$work/sheets.json"
export ORACLE_ENGINE="$(realpath "$engine")" FUZZ_LEAN="$PWD/.lake/build/bin/oracle-lean"
timeout --kill-after=5s 60s node oracle/fuzz/laws-engine.test.mjs || exit $?
timeout --kill-after=5s 60s node oracle/fuzz/automatic-work-engine.test.mjs || exit $?
exec node oracle/fuzz/fuzz.mjs "$@"
