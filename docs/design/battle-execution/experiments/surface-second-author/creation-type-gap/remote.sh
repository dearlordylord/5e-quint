set -eu
d=/srv/logs/1349-mushroom-creation-types-01
mkdir "$d"
export d
printf 'PID=%s PPID=%s BASHPID=%s\n' "$$" "$PPID" "$BASHPID" > "$d/owner.log"
rc=0
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad bash -euc '
  git rev-parse HEAD
  git status --short
  { git ls-files -m -z; git ls-files --others --exclude-standard -z; } | xargs -0 sha256sum
  node --version
  pnpm --filter @dnd/character-creation-runtime typecheck
' > "$d/run.log" 2>&1 || rc=$?
printf '%s\n' "$rc" > "$d/exit"
tar -C /srv/logs -czf "$d.tar.gz" 1349-mushroom-creation-types-01
cat "$d/run.log"
exit "$rc"
