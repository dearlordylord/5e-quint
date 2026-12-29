out=/srv/logs/1349-0eb-runtime-corrected-work
mkdir -p "$out"
bash -c 'set -euo pipefail
out=/srv/logs/1349-0eb-runtime-corrected-work
expected=0ebf0f487586d9428a5d1531867e7c6f15c5e60b
guard() {
 test "$(git rev-parse HEAD)" = "$expected"
 test -z "$(git status --porcelain=v1 --untracked-files=all)"
}
metadata() {
 git rev-parse HEAD '"'"'HEAD^{tree}'"'"'
 git status --porcelain=v1 --untracked-files=all
 node --version
 pnpm --version
 uname -srm
}
guard
metadata > "$out/before.txt"
. scripts/resource-lock-owner.sh
record() {
 label=$1
 shift
 printf '"'"'%s\n'"'"' "$*" >> "$out/commands.txt"
 status=0
 with_resource_lock_owner scripts/with-resource-lock.sh broad "$@" > "$out/$label.log" 2>&1 || status=$?
 printf '"'"'%s %s\n'"'"' "$label" "$status" >> "$out/exits.txt"
 cat "$out/$label.log"
 guard
 return "$status"
}
record typecheck pnpm --filter @dnd/battle-runtime typecheck
mapfile -t files < docs/design/battle-execution/experiments/offload-qualification/3be-runtime/files.txt
record vitest pnpm --filter @dnd/battle-runtime exec vitest run --maxWorkers=1 --bail=1 "${files[@]}"
record complexity pnpm check:complexity
record circular pnpm circular
record table pnpm check:test-table-facts
record authored pnpm check:authored-id-dispatch
guard
metadata > "$out/after.txt"
git diff --binary > "$out/working.patch"
git diff --cached --binary > "$out/staged.patch"' > /srv/logs/1349-0eb-runtime-corrected.log 2>&1
result=$?
printf '%s\n' "$result" > /srv/logs/1349-0eb-runtime-corrected.exit
tar -czf /srv/logs/1349-0eb-runtime-corrected.tar.gz -C /srv/logs 1349-0eb-runtime-corrected-work
printf '%s\n' "$?" > /srv/logs/1349-0eb-runtime-corrected.tar.exit
cat /srv/logs/1349-0eb-runtime-corrected.log
exit "$result"
