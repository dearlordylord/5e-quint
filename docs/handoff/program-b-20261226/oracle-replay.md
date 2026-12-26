# Unchanged F79/F80/F82/F86 oracle replay plan

Preparation only: no comparison, build, bundle, install, or other qualification job was executed. No source, case, known, generated, or cache file was edited. The JSON companion contains complete case inputs/rosters, per-case and canonical-input hashes, exact source hashes, and known rows.

The current integrator49 head is **`5761c74a4f1b62c074093d3d648a9bec41dc0adc`**, independently resolved from the local `prepare/b6-fix-verify49` worktree. Its parents are `f020ddbd00442932c7e3464efd4c1984f1f94b64` (48) and `1d28977dce4331cd4681f20e3115987f10f29d1d` (F79 / #1624). The four cases are byte-identical between this tree and the original F79 source tree, including all existing known metadata. No abbreviated `5761` hash should be used as a git ref: that prefix is ambiguous in the object database.

| Finding / exact case stem | Unchanged case SHA-256 |
| --- | --- |
| F79 / `F79-leave-reach` | `c5593a8ab9ee1d3640e026f5de9b30677044ec45d9cf77814aa8a07c46f2ac4e` |
| F80 / `F80-bardic-inspiration` | `52b2e6eceeb4bfe941ccbf146389f050d434cfcecc6d1025674d9cc05b37f2f3` |
| F82 / `F82-end` | `b06e3332eaa7f34071b7091cb443895f313320732066b347a6b734b3d06be757` |
| F86 / `F86-cure-wounds` | `d04e718f2542c7fc1745c16be2447de90b0d5a5d321ebddf016019c49df4a8c7` |

Paths are `formal/lean-battle-core/oracle/fuzz/found/<stem>.json`. The original F79 block is `leave-reach paladin`, `opportunity-attack`, `d20 10`, `dice 1`, after the original preceding attack/roll. Its existing expected difference is an unwanted off-turn Searing Smite question. F80 rejects Bardic Inspiration for an unconscious ally; F82 exercises Hideous Laughter expiry and remaining Prone; F86 heals an already-full target with the original bundled `blessed-healer/1` word. No input is to be inserted, removed, renamed, or answered differently.

## Owning route and preparation after root's existing build

Execute **inside integrator root's existing owner/resource route**, after its own exact49 generation/build. This plan starts no waiter and borrows no old63f cache. Root supplies absolute `QUAL_REPO`, fresh external `QUAL_OUT`, exact49 `QUAL_ENGINE`, and just-built `QUAL_LEAN`; these parameter names are not literal filesystem locations. No public output should include private workspace paths or credentials.

Use **generated-content mode** (`--content`) for all four. F80 does not explicitly mark its bard `with.content`; omitting this flag can test the handwritten feature instead of its repaired generated translation. Other cases explicitly mark some casters as content, but uniform explicit mode is the current generated-rule qualification. Record this mode; do not silently mix it with a prior run's mode.

The documented full wrapper for one case is, from `formal/lean-battle-core`:

```sh
ORACLE_CASES=oracle/fuzz/found ORACLE_CONTENT=1 VERBOSE=1 oracle/run.sh F79-leave-reach
```

That wrapper regenerates and builds before comparing. For this already-built root batch, use its existing component CLIs below to avoid another generation/build. They are the same TS adapter, Lean binary, sheets merge order, and comparator used by `oracle/run.sh`, with outputs isolated per exact case. They do not call a runtime helper or alter comparison policy.

Before starting, require exact HEAD, unchanged tracked source/case/vocabulary inputs, root's source/install/build receipt, and fresh generated `Dnd/Content`, sheets, vocabulary, and oracle binary from this tree. The JSON companion lists sixteen tracked source hashes. Root must capture the **post-build** binary, engine bundle, generated input/module, combined sheets, and toolchain hashes; this preparation does not attest existing ignored artifacts. Reuse an already root-qualified exact49 TS engine bundle. If it has not yet been made, the existing owning command is `DND_REPO="$QUAL_REPO" oracle/setup-ts.sh` from the formal directory, once under that same route, followed by bundle/source hash binding. Never reuse an unbound bundle from another tree.

```sh
cd "$QUAL_REPO/formal/lean-battle-core"
test "$(git rev-parse HEAD)" = 5761c74a4f1b62c074093d3d648a9bec41dc0adc
test -f "$QUAL_ENGINE"
test -x "$QUAL_LEAN"
mkdir "$QUAL_OUT"
node -e 'const fs=require("fs"); const j=f=>JSON.parse(fs.readFileSync(f,"utf8")); console.log(JSON.stringify({...j("oracle/sheets.generated.json"),...j("oracle/sheets.json")}));' > "$QUAL_OUT/sheets.json"

for QUAL_ID in F79-leave-reach F80-bardic-inspiration F82-end F86-cure-wounds; do
  QUAL_FINDING=${QUAL_ID%%-*}
  mkdir "$QUAL_OUT/$QUAL_FINDING"
  QUAL_TS_EXIT=0
  timeout --kill-after=5s 60s node oracle/adapters/ts.mjs "$QUAL_ENGINE" "oracle/fuzz/found/$QUAL_ID.json" > "$QUAL_OUT/$QUAL_FINDING/ts.ndjson" 2> "$QUAL_OUT/$QUAL_FINDING/ts.stderr" || QUAL_TS_EXIT=$?
  QUAL_LEAN_EXIT=0
  timeout --kill-after=5s 60s "$QUAL_LEAN" --content "$QUAL_OUT/sheets.json" "oracle/fuzz/found/$QUAL_ID.json" > "$QUAL_OUT/$QUAL_FINDING/lean.ndjson" 2> "$QUAL_OUT/$QUAL_FINDING/lean.stderr" || QUAL_LEAN_EXIT=$?
  QUAL_COMPARE_EXIT=0
  timeout --kill-after=5s 15s node oracle/compare.mjs "$QUAL_OUT/$QUAL_FINDING/ts.ndjson" "$QUAL_OUT/$QUAL_FINDING/lean.ndjson" oracle/fuzz/found --verbose --logs "$QUAL_OUT/$QUAL_FINDING" > "$QUAL_OUT/$QUAL_FINDING/compare.stdout" 2> "$QUAL_OUT/$QUAL_FINDING/compare.stderr" || QUAL_COMPARE_EXIT=$?
  printf '{"ts":%s,"lean":%s,"stockComparator":%s}\n' "$QUAL_TS_EXIT" "$QUAL_LEAN_EXIT" "$QUAL_COMPARE_EXIT" > "$QUAL_OUT/$QUAL_FINDING/exits.json"
done
```

The per-case commands explicitly capture child exits, including under shell `errexit`, and continue to the next case. The block's shell exit is not a qualification verdict; the retained child exits and underlying comparisons are authoritative. Setup failures/timeouts must be recorded as failures and not mistaken for a known difference. Each process is bounded; these are four saved cases, not new fuzz seeds or a campaign.

## Preserve actual agreement separately from unchanged known metadata

All four original cases have `known.finding`/`known.says`. The stock comparator deliberately reports:

- A matching recorded DIFF can return **exit 0**. This is a known difference, not agreement.
- Underlying agreement with old known text becomes **DIFF / exit 1**, saying the engines agree now. This is stale metadata, not a new gameplay difference.
- Another actual difference or setup/SKIP is separate and must retain its raw reason.

`oracle/fuzz/known.json` contains one row for each of these findings (indices and complete rows are in the JSON). That file is used by fuzz classification; the one-case `compare.mjs` CLI uses the **case's own** known text. Do not remove or refresh either source of metadata during this run.

After raw execution, use the existing exported `compareCase` function to retain the underlying comparison independently of the CLI's known policy. This is postprocessing of the actual raw observations, not another engine run or a new comparator. Example from the same formal-root cwd:

```sh
node --input-type=module - "$QUAL_OUT" <<'JS'
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { compareCase } from './oracle/compare.mjs';
const out = process.argv[2];
const ids = ['F79-leave-reach','F80-bardic-inspiration','F82-end','F86-cure-wounds'];
const reports = [];
for (const id of ids) {
  const finding = id.split('-')[0], dir = path.join(out, finding);
  const testCase = JSON.parse(fs.readFileSync(`oracle/fuzz/found/${id}.json`, 'utf8'));
  const read = name => fs.readFileSync(path.join(dir, name), 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
  const tsRows = read('ts.ndjson'), leanRows = read('lean.ndjson');
  assert.equal(tsRows.length, 1); assert.equal(leanRows.length, 1);
  const ts = tsRows[0], lean = leanRows[0];
  assert.equal(ts.case, id); assert.equal(lean.case, id);
  const exits = JSON.parse(fs.readFileSync(path.join(dir, 'exits.json'), 'utf8'));
  assert.equal(exits.ts, 0); assert.equal(exits.lean, 0);
  assert(ts.log?.length && lean.log?.length);
  const compared = compareCase(testCase, ts, lean);
  const note = compared.text ?? compared.error ?? '';
  const literalKnownMatch = !!testCase.known && note === testCase.known.says;
  const actualOk = compared.status === 'ok' && !ts.error && !lean.error;
  const classification = actualOk
    ? 'ACTUAL_AGREEMENT_WITH_STALE_CASE_KNOWN_METADATA'
    : literalKnownMatch ? 'RECORDED_KNOWN_DIFFERENCE_NOT_AGREEMENT'
    : compared.status === 'SKIP' ? 'SKIP_OR_SETUP_NOT_AGREEMENT'
    : 'CURRENT_DIFFERENCE_NOT_AGREEMENT';
  const report = { id, finding, exits, actualOk, classification,
    originalKnown: testCase.known, literalKnownMatch,
    tsError: ts.error ?? null, leanError: lean.error ?? null,
    tsFinalState: ts.log.at(-1).state, leanFinalState: lean.log.at(-1).state,
    ...compared };
  fs.writeFileSync(path.join(dir, 'underlying-comparison.json'), JSON.stringify(report, null, 2)+'\n');
  reports.push({ id, actualOk, classification, status: compared.status, exits });
}
fs.writeFileSync(path.join(out, 'four-case-summary.json'), JSON.stringify({ cases: reports,
  actualAgreements: reports.filter(x=>x.actualOk).length,
  actualNonAgreements: reports.filter(x=>!x.actualOk).length }, null, 2)+'\n');
JS
```

If postprocessing fails because a child printed missing/malformed output, preserve that failure and primary raw files; do not repair the case or call it an agreement. `compareCase` still applies the existing N1–N14 normalization boundaries documented by the owning README: this is not a claim of raw-state identity. Retain both normalized `.ts.log` and `.lean.log` plus full raw NDJSON and the complete returned blocks/verdict, not only the summary count.

Record the actual F79 question/damage/movement/resource trace, F80 rejection and question frontier, F82 end/save/Prone trace, and F86 HP/slot/action/frontier plus bundled automatic-word verdict. Prior F80/F82 agreement on63f and F86's earlier matched HP but protocol disagreement are historical evidence only; none is a prediction of current49 output. Capture input/source hashes again afterwards and require no changes. Any actual difference must be attributed to current inputs/adapter/model using these logs, without expected-output refresh.

This qualification remains four saved oracle cases under the existing model/TS adapters. It is not MCP play, all #1473 findings, a full new fuzz campaign, or authorization to remove known rows. Root coordinates execution and assesses the actual receipt.
