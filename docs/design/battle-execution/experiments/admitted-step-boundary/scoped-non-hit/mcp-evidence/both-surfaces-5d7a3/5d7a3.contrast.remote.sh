set -eu
expected=$1
name=$2
failing=$3
passing=$4
out=/srv/logs/$name
mkdir "$out"
finish() {
  rc=$?
  git rev-parse HEAD 'HEAD^{tree}' >"$out/after.txt"
  git status --porcelain >>"$out/after.txt"
  printf '%s\n' "$rc" >"$out/exit.txt"
  tar -czf "$out.tar.gz" -C /srv/logs "$name"
  cat "$out/exit.txt"
}
trap finish EXIT
guard() {
  test "$(git rev-parse HEAD)" = "$expected"
  test -z "$(git status --porcelain)"
}
guard
{
  git rev-parse HEAD 'HEAD^{tree}' HEAD^
  git status --porcelain
  command -v node
  command -v pnpm
  node --version
  pnpm --version
  uname -srm
} >"$out/metadata.txt"
git diff HEAD^ HEAD >"$out/mutation.diff"
. scripts/resource-lock-owner.sh
run() {
  local phase=$1 pattern=$2 rc=0
  set -- env NO_COLOR=1 pnpm --filter @dnd/mcp exec vitest run src/scoped-nonhit-move-public.test.ts --maxWorkers=1 --bail=1 -t "$pattern"
  printf '%q ' "$@" >"$out/$phase.command"
  with_resource_lock_owner scripts/with-resource-lock.sh broad "$@" >"$out/$phase.log" 2>&1 || rc=$?
  printf '%s\n' "$rc" >"$out/$phase.exit"
  guard
}
run expected-stop "$failing"
test "$(cat "$out/expected-stop.exit")" = 1
rg -F 'AssertionError: Spike Growth consumed 4 Temporary HP and should offer Ready' "$out/expected-stop.log" > "$out/first-assertion.txt"
run other-route "$passing"
test "$(cat "$out/other-route.exit")" = 0
rg -F '1 passed | 3 skipped (4)' "$out/other-route.log" > "$out/complement.txt"
