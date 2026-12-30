set -uo pipefail
file=packages/battle-runtime/src/battle-runtime-transaction.ts
cp "$file" "$out/transaction.original.ts"
trap 'cp "$out/transaction.original.ts" "$file"' EXIT
python3 - "$file" <<'CONTROL'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text();a='''  return (
    waiting.top.parent === null &&
    selected.implementationId === waiting.top.route.implementationId &&
    selected.checkpoint === waiting.top.control.binding.nativeCheckpoint
  );''';b='''  console.info("later-child admission conditions", {
    noCoreParent: waiting.top.parent === null,
    sameImplementation: selected.implementationId === waiting.top.route.implementationId,
    sameNativeCheckpoint: selected.checkpoint === waiting.top.control.binding.nativeCheckpoint,
    window: waiting.top.control.binding.window,
    subject: waiting.top.route.subject,
    parentSubject: waiting.top.parent?.route.subject,
  });
  return true;''';assert s.count(a)==1;s=s.replace(a,b);p.write_text(s)
CONTROL
pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/readied-weapon-later-child.test.ts -t 'selected later Ready child exposes admission limit' --reporter=default --reporter=json --outputFile.json="$out/control.json" > "$out/control.log" 2>&1; control=$?
cp "$out/transaction.original.ts" "$file"
trap - EXIT
cmp -s "$file" "$out/transaction.original.ts"; restored=$?
printf '{"control":%s,"restored":%s}\n' "$control" "$restored" > "$out/exit-codes.json"
cat "$out/exit-codes.json" "$out/control.log"
[ "$control" = 1 ] && [ "$restored" = 0 ]
