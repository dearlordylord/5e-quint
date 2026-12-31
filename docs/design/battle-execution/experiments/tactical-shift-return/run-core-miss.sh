#!/usr/bin/env bash
set -euo pipefail
core=packages/battle-runtime/src/ordered-hit.ts
backup="$(mktemp)"
cp "$core" "$backup"
trap 'cp "$backup" "$core"; rm -f "$backup"; git diff --exit-code -- "$core"' EXIT
python3 - "$core" <<'PY'
import sys
from pathlib import Path

path = Path(sys.argv[1])
source = path.read_text()
before = "  yield* operations.defend(roll);\n  if (!(yield* operations.wouldHit(roll))) return yield* operations.miss(roll);"
after = "  yield* operations.defend(roll);\n  if (!(yield* operations.wouldHit(roll)) || true) return yield* operations.miss(roll);"
assert source.count(before) == 1
path.write_text(source.replace(before, after))
PY
git diff -- "$core"
pnpm --filter @dnd/battle-runtime exec vitest run src/tactical-shift-core-return.test.ts --pool=threads --maxWorkers=1 --testTimeout="$DND_TACTICAL_SHIFT_TEST_TIMEOUT_MS"
