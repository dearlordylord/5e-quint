set -eu
durable=/srv/logs/1349-scoped-nonhit-quint-sol-c4fb01
mkdir -p "$durable"
exec > >(tee "$durable/bridge.log") 2>&1
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-mbt-lock.sh env MBT_REACH_FILE="$durable/reach.jsonl" MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1 QUINT_SEED=1349 bash -c '
set -eu
git rev-parse HEAD
node --version
pnpm --version
model=packages/battle-runtime/battle-runtime-scoped-nonhit-move.mbt.qnt
driver=packages/battle-runtime/src/scoped-nonhit-move.mbt.test.ts
sha256sum "$model" "$driver"
pnpm exec quint typecheck "$model"
pnpm --filter @dnd/battle-runtime typecheck
pnpm check:qnt-inventory
pnpm check:mbt-driver-closure
pnpm exec quint run "$model" --max-samples=1 --max-steps=16 --witnesses=terminalWitness --verbosity=1
pnpm --dir packages/battle-runtime exec vitest run src/scoped-nonhit-move.mbt.test.ts --bail=1
cat "$MBT_REACH_FILE"
'
