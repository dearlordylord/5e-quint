#!/usr/bin/env bash
# Lean model against the TypeScript engine (cases) and against Quint (primitives).
#   oracle/run.sh                    everything
#   oracle/run.sh shield 'bane-*'    cases whose name starts so
#   oracle/run.sh quint:roll-mode    one primitive
#   ORACLE_CASES=dir                 other cases, see tools/port/bulk.py
#   ORACLE_CONTENT=1                 the rules that tools/port generates, for all creatures
#   VERBOSE=1                        whole texts and what the engines said
# One line per case. Exit status 1 for a disagreement or a SKIP that is not on record.
set -uo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.elan/bin:$PATH"
. oracle/pin.sh
engine="${ORACLE_ENGINE:-oracle/.engine/engine.mjs}"
logs=oracle/.logs
dir="${ORACLE_CASES:-oracle/cases}"
mkdir -p "$logs"

cases=() primitives=() status=0
for word in "$@"; do
  if [[ $word == --all ]]; then cases=("$dir"/*.json); continue; fi
  if [[ $word == quint:* ]]; then primitives+=("${word#quint:}"); continue; fi
  found=("$dir"/$word*.json)
  if [[ -e ${found[0]} ]]; then cases+=("${found[@]}"); else echo "no case starts with $word"; exit 2; fi
done
[[ $# -eq 0 ]] && cases=("$dir"/*.json)

python3 tools/port/port.py --generate || exit 2
lake build oracle-lean oracle-primitives >"$logs/build.log" 2>&1 || { cat "$logs/build.log"; exit 2; }

if [[ ${#cases[@]} -gt 0 ]]; then
  [[ -n ${ORACLE_ENGINE:-} ]] || oracle/setup-ts.sh || exit 2
  built="$(cat "$(dirname "$engine")/commit" 2>/dev/null || echo unknown)"
  echo "content of 5e-quint $pin, engine of $built" | tee "$logs/commit"
  node -e 'require("fs").writeFileSync(process.argv[1], JSON.stringify(process.argv.slice(2).map((file) => require("path").resolve(file))))' "$logs/manifest.json" "${cases[@]}"
  node oracle/adapters/ts.mjs "$engine" "${cases[@]}" >"$logs/ts.ndjson" || status=2
  node -e 'const j = (f) => JSON.parse(require("fs").readFileSync(f, "utf8"));
    console.log(JSON.stringify({ ...j("oracle/sheets.generated.json"), ...j("oracle/sheets.json") }))' >"$logs/sheets.json"
  .lake/build/bin/oracle-lean ${ORACLE_CONTENT:+--content} "$logs/sheets.json" "${cases[@]}" >"$logs/lean.ndjson" || status=2
  node oracle/compare.mjs "$logs/ts.ndjson" "$logs/lean.ndjson" "$dir" --logs "$logs" --manifest "$logs/manifest.json" --revision "$(git -C "$repo" rev-parse HEAD)" ${VERBOSE:+--verbose} || { [[ $status -eq 2 ]] || status=1; }
fi
if [[ $# -eq 0 || ${#primitives[@]} -gt 0 ]]; then
  PATH="$repo/node_modules/.bin:$PATH" node oracle/primitives.mjs "$repo" .lake/build/bin/oracle-primitives "${primitives[@]}" || { [[ $status -eq 2 ]] || status=1; }
fi
exit $status
