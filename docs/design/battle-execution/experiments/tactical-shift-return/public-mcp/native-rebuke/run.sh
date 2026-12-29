#!/usr/bin/env bash
set -euo pipefail

export DND_VERIFICATION_BUDGET_GIB=22 DND_VERIFICATION_COMMANDS=2
. scripts/resource-lock-owner.sh
printf 'server=%s snapshot=%s\n' "$(hostname)" "$(git rev-parse HEAD)"
node --version
pnpm --version

case "${1:-}" in
  baseline)
    with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm run check:test-table-facts
    with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm --filter @dnd/mcp run typecheck
    with_resource_lock_owner scripts/with-broad-workspace-lock.sh \
      pnpm --filter @dnd/mcp exec vitest run src/tactical-shift-return-public.test.ts \
      --pool=threads --maxWorkers=1 --bail 1
    ;;
  native)
    with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm run check:test-table-facts
    with_resource_lock_owner scripts/with-broad-workspace-lock.sh \
      pnpm --filter @dnd/mcp exec vitest run src/tactical-shift-return-public.test.ts \
      --pool=threads --maxWorkers=1 --bail 1 -t 'native Rebuke on'
    ;;
  causal)
    with_resource_lock_owner scripts/with-broad-workspace-lock.sh bash -c '
      set -euo pipefail
      scripts/assert-resource-lock.sh broad
      source_file=packages/battle-runtime/src/lab1349-paid-owner/candidate-ray.ts
      original_sum=$(sha256sum "$source_file")
      backup=$(mktemp -d)
      cp "$source_file" "$backup/original"
      cleanup() {
        cp "$backup/original" "$source_file"
        rm -rf "$backup"
      }
      trap cleanup EXIT
      trap "exit 130" INT
      trap "exit 143" TERM

      python3 - "$source_file" <<"PY"
from pathlib import Path
import sys

path = Path(sys.argv[1])
original = """  return (yield {
    kind: "awaitNativeWindow",
    result,
  }) as BattleResolutionResult;"""
mutation = """  yield {
    kind: "awaitNativeWindow",
    result,
  };
  throw new Error("Forced failure after the native Core wait.");"""
source = path.read_text()
assert source.count(original) == 1
path.write_text(source.replace(original, mutation))
PY
      if pnpm --filter @dnd/mcp exec vitest run src/tactical-shift-return-public.test.ts \
        --pool=threads --maxWorkers=1 --bail 1 -t "native Rebuke on regular survives" \
        > "$backup/vitest.log" 2>&1; then
        cat "$backup/vitest.log"
        echo "Unexpected pass after stopping the Core return."
        exit 1
      fi
      cat "$backup/vitest.log"
      python3 -c "$1" "$backup/vitest.log"
      cp "$backup/original" "$source_file"
      test "$(sha256sum "$source_file")" = "$original_sum"
      printf "Restored source SHA-256 %s\n" "$original_sum"
    ' bash "${2:?Pass the contents of validate-causal.py}"
    ;;
  *)
    printf 'Usage: run.sh baseline | native | causal VALIDATOR_SOURCE\n' >&2
    exit 64
    ;;
esac
