out=/srv/logs/1349-core-nonhit-legacy-baseline
mkdir -p "$out"
cmd=(pnpm --filter @dnd/battle-runtime exec vitest run src/ordinary-move-spike-core-return.test.ts --maxWorkers=1 -t 'offers Ready after Spike Growth consumes only Temporary HP in native Move')
{
  git rev-parse HEAD 'HEAD^{tree}'
  git status --short
  sha256sum packages/battle-runtime/src/ordinary-move-spike-core-return.test.ts
  node --version
  pnpm --version
  uname -srm
} >"$out/metadata.txt"
git diff --binary >"$out/source.patch"
printf '%q ' "${cmd[@]}" >"$out/command.txt"
. scripts/resource-lock-owner.sh
rc=0
with_resource_lock_owner scripts/with-resource-lock.sh broad "${cmd[@]}" >"$out/vitest.log" 2>&1 || rc=$?
printf '%s\n' "$rc" >"$out/exit.txt"
tar -czf "$out.tar.gz" -C /srv/logs 1349-core-nonhit-legacy-baseline
cat "$out/vitest.log"
exit "$rc"
