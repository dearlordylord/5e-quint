set -eu
expected=f0c909c542e485dfa33bcd229e9d66e4ab344cd3
name=1349-scoped-nonhit-mcp-f0c909-checks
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
  git rev-parse HEAD 'HEAD^{tree}'
  git status --porcelain
  command -v node
  command -v pnpm
  node --version
  pnpm --version
  uname -srm
} >"$out/metadata.txt"
. scripts/resource-lock-owner.sh
record() {
  local phase=$1 rc=0
  shift
  printf '%q ' "$@" >"$out/$phase.command"
  with_resource_lock_owner scripts/with-resource-lock.sh broad "$@" >"$out/$phase.log" 2>&1 || rc=$?
  printf '%s\n' "$rc" >"$out/$phase.exit"
  guard
  return "$rc"
}
record mcp-typecheck pnpm --filter @dnd/mcp typecheck
record regular-sqlite pnpm --filter @dnd/mcp exec vitest run src/scoped-nonhit-move-public.test.ts --maxWorkers=1 --bail=1
