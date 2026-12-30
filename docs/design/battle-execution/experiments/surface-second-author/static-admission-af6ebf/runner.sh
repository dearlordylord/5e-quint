set -euo pipefail
export expected=c308de4647088fc37d14ce00d4f3dad1d0e0ef32 tree=e8d764a5b137c31ff0598178d36bc641479714bb
export out=/srv/logs/1349-mushroom-static-c308de-$1; mkdir "$out"
. scripts/resource-lock-owner.sh
rc=0
with_resource_lock_owner scripts/with-resource-lock.sh broad bash -euo pipefail -c '
guard() { [ "$(git rev-parse HEAD)" = "$expected" ] && [ "$(git rev-parse "HEAD^{tree}")" = "$tree" ] && [ -z "$(git status --porcelain --untracked-files=all)" ]; }
finish() { r=$?; trap - EXIT; guard || { echo "source guard failed"; exit 126; }; exit "$r"; }
guard; trap finish EXIT
node --version; pnpm --version
fail=0
phase() { local n=$1 r=0; shift; printf "%q " "$@" > "$out/$n.command"; "$@" > "$out/$n.log" 2>&1 || r=$?; echo "$r" > "$out/$n.exit"; echo "$n $r"; [ "$r" = 0 ] || fail=1; }
phase tsc-scripts pnpm exec tsc -p scripts/mushroom-static-installation.tsconfig.json
phase static-installation pnpm exec vitest run scripts/mushroom-static-installation.test.ts --maxWorkers=1
phase types-surface pnpm --filter @dnd/surface typecheck
phase types-creation pnpm --filter @dnd/character-creation-runtime typecheck
phase types-battle pnpm --filter @dnd/battle-runtime typecheck
phase tests-surface pnpm --dir packages/surface exec vitest run src/surface/catalog-install.test.ts src/surface/mixed-unit-catalog.test.ts src/surface/unit-catalog.test.ts src/surface/surface-schema-type-owner.test.ts src/mushroom-publication.test.ts --maxWorkers=1
phase tests-creation pnpm --dir packages/character-creation-runtime exec vitest run src/character-definition-projection.test.ts src/mushroom-class-grant.test.ts --maxWorkers=1
phase tests-battle pnpm --dir packages/battle-runtime exec vitest run src/stat-block-mechanics-admission.test.ts src/unit-feature-support-refusals.test.ts src/unit-feature-support-resource-owned-boundary.test.ts --maxWorkers=1
phase complexity pnpm check:complexity
phase circular pnpm circular
exit $fail
' > "$out/runner.log" 2>&1 || rc=$?
echo "$rc" > "$out/runner.exit"
(cd "$out" && sha256sum -- * > /tmp/$$.sums && mv /tmp/$$.sums SHA256SUMS)
tar -C /srv/logs -czf "$out.tar.gz" "${out##*/}"; echo "$rc" > "$out.dispatch.exit"
cat "$out/runner.log"; exit "$rc"
