#!/usr/bin/env bash
set -euo pipefail

experiments=docs/design/battle-execution/experiments
series="$experiments/composition-series"
script="$series/diverse-pending-work.ts"
ordered_hit=packages/battle-runtime/src/ordered-hit.ts
comparison=$(mktemp -d)
trap 'rm -rf "$comparison"' EXIT

printf 'Revision: %s\n' "$(git rev-parse HEAD)"
node --version
printf 'Local shared ordered hit: %s\n' "$(realpath "$ordered_hit")"
pnpm --silent plan:verification --base 040a3259260d0954c507f7d6f0eacb7deac1740c > "$comparison/plan.json"
pnpm exec prettier --check "$script" "$experiments/composition-series-diverse-evidence/expectations.md"
pnpm exec tsc --noEmit --strict --types node --skipLibCheck --target ES2023 \
  --module NodeNext --moduleResolution NodeNext "$script"
printf 'Focused strict TypeScript check passed.\n'

pnpm exec tsx "$script" --seed 1349 --runs 32 > "$comparison/new.json"
cat "$comparison/new.json"
pnpm exec tsx "$series/run.ts" --seed 1349 --runs 0 --list-interactions > "$comparison/prior.json"
python3 - "$comparison/prior.json" "$comparison/new.json" <<'PY'
import json
import sys
from pathlib import Path

prior, _ = json.JSONDecoder().raw_decode(Path(sys.argv[1]).read_text())
current = json.loads(Path(sys.argv[2]).read_text())
state = prior["owners"]
existing = {key for owner in state.values() for key in owner["configuredKeys"]}
new = {entry["configured"] for entry in current["sets"]}
assert existing.isdisjoint(new), existing & new
print(json.dumps({
    "priorConfiguredSets": {owner: counts["interactions"] for owner, counts in state.items()},
    "priorAllVariantsPassedSets": {owner: counts["configuredSetsWithAllRunsPassing"] for owner, counts in state.items()},
    "newConfiguredKeys": sorted(new),
    "configuredKeysInCommon": sorted(existing & new),
}, indent=2))
PY

# Copy the frozen sources. Only this scratch copy gets the control change.
git archive HEAD "$experiments/ordered-hit" "$series/scenarios.ts" "$script" "$ordered_hit" |
  tar -xf - -C "$comparison"
core="$comparison/$experiments/ordered-hit/core.ts"
python3 - "$core" <<'PY'
import sys
from pathlib import Path

path = Path(sys.argv[1])
source = path.read_text()
old = "current.aura?.id === effectId"
assert source.count(old) == 1
path.write_text(source.replace(old, "current.aura !== undefined"))
PY

if pnpm exec tsx "$comparison/$script" --only aura-replacement > "$comparison/control.log" 2>&1; then
  printf 'Control failed to distinguish stale cleanup.\n' >&2
  exit 1
fi
rg -F 'Variant aura-replacement diverged' "$comparison/control.log"
rg -F 'stale cleanup of Aura I must preserve Aura II' "$comparison/control.log"
pnpm exec tsx "$comparison/$script" --only aura-ends > "$comparison/decline.json"
printf 'The same cleanup mutation still passes when replacement is declined.\n'
