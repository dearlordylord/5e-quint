set -eu
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-mbt-lock.sh bash -c '
set -eu
git rev-parse HEAD
node --version
pnpm --version
model=packages/battle-runtime/battle-runtime-scoped-nonhit-move.mbt.qnt
sha256sum "$model"
pnpm exec quint typecheck "$model"
pnpm exec quint run "$model" --max-samples=1 --max-steps=16 --witnesses=terminalWitness --verbosity=1
'
