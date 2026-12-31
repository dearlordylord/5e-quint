set -eu
mode=$1
expected_head=$2
expected_tree=$3
d="/srv/logs/1349-mushroom-creation-$mode"
mkdir "$d"
export d mode expected_head expected_tree
printf 'offload Bash PID=%s PPID=%s BASHPID=%s\n' "$$" "$PPID" "$BASHPID" > "$d/owner.log"
rc=0
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad bash -euo pipefail -c '
snapshot() {
  git rev-parse HEAD "HEAD^{tree}" || return
  git status --untracked-files=all || return
  git diff --name-only -z c70a08a63a41e41703543b36ec54a135298bde5e HEAD |
    xargs -0 sha256sum || return
  head=$(git rev-parse HEAD) || return
  tree=$(git rev-parse "HEAD^{tree}") || return
  status=$(git status --porcelain --untracked-files=all) || return
  test "$head" = "$expected_head" &&
    test "$tree" = "$expected_tree" &&
    test -z "$status"
}
finish() {
  body_rc=$?
  trap - EXIT
  printf "Final checkout identity under broad lock (body exit %s)\n" "$body_rc"
  if ! snapshot; then exit 126; fi
  exit "$body_rc"
}
trap finish EXIT
set -x
printf "guarded Bash PID=%s PPID=%s owner=%s\n" "$$" "$PPID" "$DND_RESOURCE_LOCK_OWNER_PID" >> "$d/owner.log"
snapshot
node --version
pnpm --filter @dnd/surface typecheck
pnpm --filter @dnd/character-creation-runtime typecheck
pnpm --dir packages/character-creation-runtime exec vitest run src/mushroom-class-grant.test.ts --bail=1 --maxWorkers=1
pnpm --dir packages/character-creation-runtime exec vitest run src/progression-class-path.test.ts src/rogue-level-path-comparison.test.ts src/character-build-equipment.test.ts src/wizard-level-path-comparison.test.ts --bail=1 --maxWorkers=1
command -v dhall-to-json
dhall-to-json --version
test "$(dhall-to-json --version)" = 1.7.12
pnpm --dir packages/surface exec vitest run src/surface/surface-schema-type-owner.test.ts src/surface/mixed-unit-catalog.test.ts src/surface/unit-catalog.test.ts src/mushroom-publication.test.ts --bail=1 --maxWorkers=1
pnpm check:complexity
pnpm circular
' > "$d/run.log" 2>&1 || rc=$?
printf '%s\n' "$rc" > "$d/exit"
tar -C /srv/logs -czf "$d.tar.gz" "${d##*/}"
cat "$d/owner.log" "$d/run.log"
exit "$rc"
