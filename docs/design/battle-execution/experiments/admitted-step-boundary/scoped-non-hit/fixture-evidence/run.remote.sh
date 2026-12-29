set -euo pipefail
out=/srv/logs/1349-core-nonhit-fixture-61d650
mkdir -p "$out"
export out
rc=0
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad bash -euc '
kernel=packages/battle-runtime/src/non-hit-damage.ts
program=docs/design/battle-execution/experiments/admitted-step-boundary/non-hit-damage-fixture.ts
cmd=(pnpm exec tsx "$program")
git rev-parse HEAD "HEAD^{tree}" >"$out/revision.txt"
sha256sum "$kernel" "$program" >"$out/input.sha256"
node --version >"$out/environment.txt"
pnpm --version >>"$out/environment.txt"
uname -srm >>"$out/environment.txt"
printf "%q " "${cmd[@]}" >"$out/command.txt"
"${cmd[@]}" >"$out/positive.log" 2>&1
cp "$kernel" "$out/original.ts"
trap '\''cp "$out/original.ts" "$kernel"'\'' EXIT
node --input-type=module -e '\''
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
const file = process.argv[1];
const source = readFileSync(file, "utf8");
const original = "applied.receipt.amount > 0";
assert.equal(source.split(original).length, 2);
writeFileSync(file, source.replace(original, "applied.receipt.hpLoss > 0"));
'\'' "$kernel"
sha256sum "$kernel" >"$out/mutant.sha256"
diff -u "$out/original.ts" "$kernel" >"$out/mutant.diff" || test "$?" -eq 1
mutant_rc=0
"${cmd[@]}" >"$out/mutant.log" 2>&1 || mutant_rc=$?
printf "%s\n" "$mutant_rc" >"$out/mutant.exit"
test "$mutant_rc" -eq 1
node --input-type=module -e '\''
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (file) => readFileSync(file, "utf8");
const parseFirstLine = (file) => JSON.parse(read(file).split("\n")[0]);
const positive = parseFirstLine(process.argv[1]);
const mutant = parseFirstLine(process.argv[2]);
assert.equal(positive.first.notifications.length, 1);
assert.match(read(process.argv[2]), /A positive amount must notify after Temporary HP absorbs it/);
positive.first.notifications = [];
assert.deepEqual(mutant, positive);
'\'' "$out/positive.log" "$out/mutant.log"
cp "$out/original.ts" "$kernel"
sha256sum -c "$out/input.sha256" >"$out/restored.log"
' >"$out/lock.log" 2>&1 || rc=$?
printf '%s\n' "$rc" >"$out/exit.txt"
tar -czf "$out.tar.gz" -C /srv/logs "$(basename "$out")"
cat "$out/lock.log" "$out/revision.txt" "$out/environment.txt" "$out/input.sha256" "$out/positive.log" "$out/mutant.diff" "$out/mutant.log" "$out/restored.log" 2>/dev/null || true
exit "$rc"
