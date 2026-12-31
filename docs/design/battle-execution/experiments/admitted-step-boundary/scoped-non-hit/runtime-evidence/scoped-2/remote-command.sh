out=/srv/logs/1349-core-nonhit-scoped-2
mkdir -p "$out"
{
  git rev-parse HEAD 'HEAD^{tree}'
  git status --short
  git diff --binary
  sha256sum packages/battle-runtime/src/{non-hit-damage,move-damage-deployment}.ts
  node --version
  pnpm --version
  uname -srm
} >"$out/metadata.txt"
. scripts/resource-lock-owner.sh
record() {
  local name=$1 rc=0
  shift
  printf '%q ' "$@" >"$out/$name.command"
  with_resource_lock_owner scripts/with-resource-lock.sh broad "$@" >"$out/$name.log" 2>&1 || rc=$?
  printf '%s\n' "$rc" >"$out/$name.exit"
  cat "$out/$name.log"
  return "$rc"
}
rc=0
record typecheck pnpm --filter @dnd/battle-runtime typecheck || rc=$?
if [ "$rc" -eq 0 ]; then
  record test pnpm --filter @dnd/battle-runtime exec vitest run src/ordinary-move-spike-core-return.test.ts --maxWorkers=1 --bail=1 || rc=$?
fi
printf '%s\n' "$rc" >"$out/exit.txt"
tar -czf "$out.tar.gz" -C /srv/logs 1349-core-nonhit-scoped-2
exit "$rc"
