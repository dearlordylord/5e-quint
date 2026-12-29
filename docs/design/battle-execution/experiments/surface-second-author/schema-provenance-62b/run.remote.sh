set -eu
mode=$1
expected_head=$2
expected_tree=$3
d="/srv/logs/1349-schema-provenance-$mode"
mkdir "$d"
export d mode expected_head expected_tree
printf 'offload Bash PID=%s PPID=%s BASHPID=%s\n' "$$" "$PPID" "$BASHPID" > "$d/owner.log"
rc=0
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad bash -euc '
snapshot() {
  git rev-parse HEAD "HEAD^{tree}"
  git status --untracked-files=all
  sha256sum packages/surface/src/surface/{schema,surface-schema-type-owner.test}.ts
  test "$(git rev-parse HEAD)" = "$expected_head" &&
    test "$(git rev-parse HEAD^{tree})" = "$expected_tree" &&
    test -z "$(git status --porcelain --untracked-files=all)"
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
if test "$mode" = fixed; then
  command -v dhall-to-json
  dhall-to-json --version
  test "$(dhall-to-json --version)" = 1.7.12
  pnpm --dir packages/surface exec vitest run src/surface/surface-schema-type-owner.test.ts src/surface/nonspell-schema-type-owner.test.ts src/surface/stat-block-schema-type-owner.test.ts src/surface/mixed-unit-catalog.test.ts src/surface/unit-catalog.test.ts src/mushroom-hit-dice-installation.test.ts src/mushroom-publication.test.ts --bail=1 --maxWorkers=1
fi
' > "$d/run.log" 2>&1 || rc=$?
printf '%s\n' "$rc" > "$d/exit"
tar -C /srv/logs -czf "$d.tar.gz" "${d##*/}"
cat "$d/owner.log" "$d/run.log"
exit "$rc"
