set -eu
d=/srv/logs/1349-mushroom-coinstall-c70-finish-guard
mkdir "$d"
export d
printf 'offload Bash PID=%s PPID=%s BASHPID=%s\n' "$$" "$PPID" "$BASHPID" > "$d/owner.log"
rc=0
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad bash -euc '
  set -x
  printf "guarded Bash PID=%s PPID=%s owner=%s\n" "$$" "$PPID" "$DND_RESOURCE_LOCK_OWNER_PID" >> "$d/owner.log"
  test "$(git rev-parse HEAD)" = c70a08a63a41e41703543b36ec54a135298bde5e
  test "$(git rev-parse HEAD^{tree})" = 226607d60675a6e76f264f7e9c57f0c558dbe7ff
  test -z "$(git status --porcelain)"
  node --version
  pnpm --filter @dnd/surface typecheck
  command -v dhall-to-json
  dhall-to-json --version
  test "$(dhall-to-json --version)" = 1.7.12
  pnpm --dir packages/surface exec vitest run src/surface/mixed-unit-catalog.test.ts src/surface/unit-catalog.test.ts --bail=1 --maxWorkers=1
  pnpm check:complexity
  pnpm circular
  printf "Final checkout identity under the broad lock\n"
  git rev-parse HEAD "HEAD^{tree}"
  git status --untracked-files=all
  sha256sum packages/surface/src/surface/unit-catalog-core.ts packages/surface/src/surface/mixed-unit-catalog.test.ts
  test "$(git rev-parse HEAD)" = c70a08a63a41e41703543b36ec54a135298bde5e
  test "$(git rev-parse HEAD^{tree})" = 226607d60675a6e76f264f7e9c57f0c558dbe7ff
  test -z "$(git status --porcelain --untracked-files=all)"
' > "$d/run.log" 2>&1 || rc=$?
printf '%s\n' "$rc" > "$d/exit"
tar -C /srv/logs -czf "$d.tar.gz" 1349-mushroom-coinstall-c70-finish-guard
cat "$d/owner.log" "$d/run.log"
exit "$rc"
