set -euo pipefail
export probe_commit=55a56f2ce1c843a46723ae03e9c7c01c6e141240
export probe_tree="$1"
export probe_out=/srv/logs/1349-aura-blinded-rebuke-55a56f2ce1
mkdir "$probe_out"
. scripts/resource-lock-owner.sh
probe_rc=0
with_resource_lock_owner scripts/with-resource-lock.sh broad bash -euo pipefail -c '
snapshot() {
  local observed_head observed_tree observed_status
  observed_head=$(git rev-parse HEAD) &&
  observed_tree=$(git rev-parse "HEAD^{tree}") &&
  observed_status=$(git status --porcelain --untracked-files=all) &&
  printf "HEAD=%s\ntree=%s\nstatus=%s\n" "$observed_head" "$observed_tree" "$observed_status" &&
  test "$observed_head" = "$probe_commit" &&
  test "$observed_tree" = "$probe_tree" &&
  test -z "$observed_status" &&
  sha256sum "$probe_file" docs/design/battle-execution/experiments/ordered-hit/{core,rules}.ts packages/battle-runtime/src/{ordered-hit,d20-test-circumstance}.ts
}
finish() {
  local body_rc=$?
  trap - EXIT
  snapshot > "$probe_out/after.txt" || exit 126
  cmp "$probe_out/before.txt" "$probe_out/after.txt" || exit 126
  exit "$body_rc"
}
probe_file=docs/design/battle-execution/experiments/composition-series/aura-blinded-rebuke.ts
snapshot > "$probe_out/before.txt"
trap finish EXIT
node --version
pnpm --version
test "$(node -p "process.versions.node.split(String.fromCharCode(46))[0]")" = 24
overall=0
for variant in sighted blinded drop-live-source; do
  printf "pnpm exec tsx %s %s\n" "$probe_file" "$variant" >> "$probe_out/commands.txt"
  trace_rc=0
  pnpm exec tsx "$probe_file" "$variant" > "$probe_out/$variant.log" 2>&1 || trace_rc=$?
  printf "%s\n" "$trace_rc" > "$probe_out/$variant.exit"
  if ((overall == 0 && trace_rc != 0)); then overall=$trace_rc; fi
done
exit "$overall"
' > "$probe_out/guarded.log" 2>&1 || probe_rc=$?
printf '%s\n' "$probe_rc" > "$probe_out/runner.exit"
(cd "$probe_out" && sha256sum -- * > ../"${probe_out##*/}.SHA256SUMS" && mv ../"${probe_out##*/}.SHA256SUMS" SHA256SUMS)
tar -C /srv/logs -czf "$probe_out.tar.gz" "${probe_out##*/}"
printf '%s\n' "$probe_rc" > "$probe_out.dispatch.exit"
cat "$probe_out/guarded.log"
for variant in sighted blinded drop-live-source; do
  if test -f "$probe_out/$variant.exit"; then
    printf '\n%s exit %s\n' "$variant" "$(cat "$probe_out/$variant.exit")"
    cat "$probe_out/$variant.log"
  fi
done
exit "$probe_rc"
