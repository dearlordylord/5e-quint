set -eu
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad bash -c '
set -eu
fixture=docs/design/battle-execution/experiments/composition-series/topple-prone-brutal-strike.ts
baseline=$(git rev-parse HEAD)
echo "SOURCE $baseline"
node --version
pnpm --version
git status --porcelain
sha256sum "$fixture" packages/battle-runtime/src/ordered-hit.ts docs/design/battle-execution/experiments/ordered-hit/{core,rules}.ts
echo "COMMAND pnpm exec tsx $fixture"
pnpm exec tsx "$fixture"
echo "BASELINE FIXTURE EXIT 0"
scratch=$(mktemp -d)
cp "$fixture" "$scratch/original.ts"
restore() {
  cp "$scratch/original.ts" "$fixture"
  cmp "$scratch/original.ts" "$fixture"
  rm -r "$scratch"
}
trap restore EXIT
trap "exit 130" INT
trap "exit 143" TERM
python3 - "$fixture" <<"PY"
from pathlib import Path
import sys
p = Path(sys.argv[1])
s = p.read_text()
old = "    return mode === \"normal\" ? [] : [{ source: \"Prone target\", mode }];"
assert s.count(old) == 1
p.write_text(s.replace(old, "    return [];"))
PY
sha256sum "$fixture"
echo "CONTROL COMMAND pnpm exec tsx $fixture"
status=0
pnpm exec tsx "$fixture" > "$scratch/control.log" 2>&1 || status=$?
cat "$scratch/control.log"
echo "CONTROL FIXTURE EXIT $status"
test "$status" = 1
rg -F "failed Topple save, question 7" "$scratch/control.log"
rg -F "second forgo Advantage for Brutal Strike (Hamstring Blow)?" "$scratch/control.log"
restore
trap - EXIT
echo "RESTORED SOURCE"
sha256sum "$fixture" packages/battle-runtime/src/ordered-hit.ts docs/design/battle-execution/experiments/ordered-hit/{core,rules}.ts
git diff --exit-code
test -z "$(git status --porcelain)"
'
