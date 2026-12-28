#!/usr/bin/env bash
set -eu
negative=packages/battle-runtime/src/touch-ray-touch.attestation-negative.mbt.test.ts
test ! -e "$negative"
trap 'rm -f "$negative"' EXIT
python3 - "$negative" <<'PY'
from pathlib import Path
import sys
source = Path('packages/battle-runtime/src/touch-ray-touch.mbt.test.ts').read_text()
start = source.index('      consume(\n        settleBattleRuntimeTransaction({\n          ...input,\n          interruptProcedureDeployment:')
end = source.index('      expect(rayInvocations, "selected Ray resolver at release")', start)
Path(sys.argv[1]).write_text(source[:start] + '      consume(settleBattleRuntimeTransaction({ session, transaction, operation }));\n' + source[end:])
PY
pnpm --filter @dnd/battle-runtime exec vitest run src/touch-ray-touch.attestation-negative.mbt.test.ts -t 'candidate Ray Quickened.*initQuickenedHeld' --bail 1 --reporter=verbose
