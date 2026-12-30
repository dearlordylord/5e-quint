# Does the #1349 research base still pass the product's own tests?

The research base is `5155aac409`. Its earlier qualification ran 30 of the 769 non-MBT test files of `battle-runtime`.
This record runs all 1430 non-MBT test files of six packages and compares each failure with the merge base `822b65e5d7` and with `origin/master` as it stood at `0b267d62fb`.
Nothing here is repaired.

**Recommendation.** The base is safe to build on, but do not merge it or anything on it to master yet. Out of 18,430 cases, five fail for a reason other than a timeout, and they have two causes. One is a real regression: `2a9d3c86c2` refuses an empty list of table facts, so a lawful act is refused with "No open question asks for this answer." Repair that first. It is one condition in `battle-runtime-transaction.ts`, and the control below shows that the refusal the commit wanted survives. The other cause, `5a9e4017eb`, is an SRD-correct change whose two old tests were never updated. Update those expectations and keep the code. The selected release that goes around the spell execution registry in `dispatcher.ts` breaks a source boundary that the milestone quality run checks, so it needs an owner's decision before a merge. Five MBT files without a lane, three lint errors, the documentation links and one log line are housekeeping. The MBT suites themselves were outside this run.

## What fails

"Pass" and "fail" are for the whole file, run alone with one worker.

| Test                                                                                                                                 | 5155           | Merge base | Master | First bad commit | Cause                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------ | -------------- | ---------- | ------ | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `battle-runtime/src/reaction-attack-session.test.ts:1199`, Push mastery as an Opportunity Attack                                     | fail, 1 of 35  | pass       | pass   | `2a9d3c86c2`     | **Regression.** An empty list of table facts is refused. See [the empty answer](#an-empty-list-of-facts-is-refused).                                                |
| `battle-runtime/src/soundless-area.test.ts:589`, Subtle Spell leaves Counterspell nothing to react to                                | fail, 1 of 26  | pass       | pass   | `2a9d3c86c2`     | **Regression**, the same cause.                                                                                                                                     |
| `battle-runtime/src/casting-reactions.test.ts:314`, a spell released at the casting hits first                                       | fail, 1 of 6   | pass       | pass   | `5a9e4017eb`     | **Stale expectation** after a correct rule change. See [two hits](#two-windows-for-two-hits).                                                                       |
| `mcp/src/countercharm-play.test.ts:608`, the new roll when the save's Disadvantage ends in the Reaction window, on both MCP surfaces | fail, 2 of 14  | pass       | pass   | `5a9e4017eb`     | **Stale expectation**, the same cause.                                                                                                                              |
| `battle-runtime/src/saving-throw-decisions-across-reactions.test.ts:360` and `:553`                                                  | pass, 18 of 18 | pass       | pass   | none             | **Timeout beside neighbours.** Alone they take 3.1 s and 3.2 s of 5 s. The merge base is as slow, with 4.0 s for its slowest case. They passed in the full run too. |
| `surface/src/surface/stat-block-h-l-raw-fidelity.test.ts`, 2 cases                                                                   | pass, 3 of 3   | pass       | pass   | none             | **Timeout beside neighbours** at 5 s. Alone the slowest takes 2.8 s, and 2.9 s at the merge base.                                                                   |
| `surface/src/surface/stat-block-scoped-fidelity.test.ts`, 2 cases                                                                    | pass, 68 of 68 | pass       | pass   | none             | **Timeout beside neighbours**, the same way.                                                                                                                        |

Checks of the repository:

| Check                                   | 5155            | Merge base | Master | First bad commit                         | Cause                                                                                                                                                                                                               |
| --------------------------------------- | --------------- | ---------- | ------ | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `check:battle-runtime-import-ownership` | fail            | pass       | pass   | `71b659c56d`                             | **Broken boundary.** `dispatcher.ts` calls `route.resolve(...)` for a selected release and goes around the spell execution registry.                                                                                |
| `check:mbt-script-inventory`            | fail            | pass       | pass   | `2130216567`                             | That commit added the first of five MBT files that no lane runs: `movement-return-order`, `ordinary-move-spike-ray`, `ready-movement-unopposed`, `scoped-nonhit-move` and `touch-ready-ray-shield`.                 |
| `node scripts/run-oxlint.mjs`           | fail, 3 errors  | pass       | pass   | `71f40077e8`, `06e01ebffe`, `5cb133654a` | In that order: `damage-reaction-table.test-support.ts` has 465 lines and `battle-tool-transaction.ts` has 422 of the allowed 420, and `tactical-shift-core-return.test.ts` declares `finished` before its branches. |
| `check:markdown-links`                  | fail, 237 links | pass       | pass   | `e7fe715fe0`                             | Research documents link to files that are not there or to absolute paths. No product effect.                                                                                                                        |
| `check:search-ignore`                   | fail            | pass       | pass   | `383be29eb3`                             | One raw log, `tactical-shift-return/public-mcp/native-rebuke/raw/fd9a9015c7-arm.log`, has a line over 32 KiB.                                                                                                       |
| `check:test-table-facts`                | pass            | pass       | pass   | none                                     | Green. A red result on a repair branch belongs to that branch.                                                                                                                                                      |
| `check:authored-id-dispatch`            | pass            | pass       | pass   | none                                     | Green, the same.                                                                                                                                                                                                    |

These were green at 5155 as well: the type checks of all six packages, `check:complexity`, `circular`, `check:mbt-driver-closure`, `check:qnt-inventory`, `check:qnt-run-block-separation`, `check:test-lane-hygiene`, `check:battle-runtime-test-support-boundary`, `check:character-sheet-runtime-split` and `check:cleanroom-provenance`.

`claude/1349-move-route` at `562b29c933` has the same three `battle-runtime` failures and the same broken boundary. It adds none of its own among them, and its table-fact and authored-ID checks are green.

## The whole run

| Package                      | Files | Cases  | Passed | Failed          | Skipped |
| ---------------------------- | ----- | ------ | ------ | --------------- | ------- |
| `battle-runtime`             | 769   | 10,997 | 10,834 | 3               | 160     |
| `character-battle-runtime`   | 109   | 926    | 926    | 0               | 0       |
| `character-creation-runtime` | 81    | 1,161  | 1,157  | 0               | 4       |
| `character-sheet-runtime`    | 91    | 791    | 791    | 0               | 0       |
| `mcp`                        | 291   | 3,123  | 3,117  | 2               | 4       |
| `surface`                    | 89    | 1,432  | 1,428  | 4, all timeouts | 0       |

The research line deletes no test file and adds no `skip`, `todo` or `only`.
[files.tsv](files.tsv) lists every file with its run and counts.

### An empty list of facts is refused

`2a9d3c86c2` widened the check in `battle-runtime-transaction.ts` that refuses an answer to no open question.
Before it, an answer that stated no table fact was skipped (`if (tableFactsSaidBy(fill).length === 0) continue`).
The commit removed that line, so that an old Ray save sent after its question closed is refused.
It also catches a `targetSpatialFacts` answer whose list is empty, which only says that the table has nothing to report.
The act then gets `No open question asks for this answer.` and does not happen.

The shortest reproduction is `soundless-area.test.ts:589`.
A Sorcerer with Subtle Spell stands in _Silence_ and casts _Blur_.
Nobody can react to that casting, so no Counterspell question is open.
The table sends `{ kind: "targetSpatialFacts", holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID, spatialFacts: [] }`.
At the merge base the spell settles. At `5155aac409` the answer is `invalid`.

The rules allow both acts:

- `.references/srd-5.2.1/classes.md:7779`: "When you cast a spell, you can spend 1 Sorcery Point to cast it without any Verbal, Somatic, or Material components, except Material components that are consumed by the spell or that have a cost specified in the spell."
- `.references/srd-5.2.1/spells.md:1492`: "Reaction, which you take when you see a creature within 60 feet of yourself casting a spell with Verbal, Somatic, or Material components"
- `.references/srd-5.2.1/equipment.md:104`: "If you hit a creature with this weapon, you can push the creature up to 10 feet straight away from yourself if it is Large or smaller."

The SRD does not say how a table reports that it has nothing to report. That is the engine's own contract, and these two tests hold it.

Control. A disposable patch at `5155aac409` lets an answer of kind `targetSpatialFacts` with no facts pass and keeps every other refusal
([empty-facts-control.patch](empty-facts-control.patch)).
With it, both files pass, and so do `lab1349-paid-owner/composed-caller.test.ts` and `battle-runtime-transaction-admission.test.ts`,
which hold the refusal that `2a9d3c86c2` wanted: 88 of 88 cases in four files.

### Two windows for two hits

The test readies _Ray of Frost_ for a casting, casts _Fire Bolt_, lets the Ray go first, and expects one `attackHit` window.
At `5155aac409` there are two, and they are not the same window opened twice.
The state at each window names the attacker:

| Window      | Attacker                                  | Damage type | Target's HP |
| ----------- | ----------------------------------------- | ----------- | ----------- |
| `spellCast` | none                                      | none        | 30          |
| `attackHit` | the creature that releases _Ray of Frost_ | cold        | 30          |
| `attackHit` | the caster of _Fire Bolt_                 | fire        | 28          |

`.references/srd-5.2.1/spells.md:4909` gives _Shield_ a "Reaction, which you take when you are hit by an attack roll or targeted by the _Magic Missile_ spell".
The Ray is an attack roll that hits, and the target has a slot and an unspent Reaction, so the text decides for two windows.
The merge base and master never offer _Shield_ against a readied ranged cantrip. The old expectation wrote that gap down.
The test needs `windows: ["spellCast", "attackHit", "attackHit"]`. The code must not go back.

`5a9e4017eb` is titled "Open native attack defense during readied ranged cantrips", so the change was meant.

`countercharm-play.test.ts` meets the same window through MCP. A wizard who knows _Shield_ is hit by a readied _Ray of Frost_, and the test prepares the damage dice without expecting an offer.
A disposable version of the test declines _Shield_ first and then gives the same dice ([countercharm-shield-declined.patch](countercharm-shield-declined.patch)).
The curse then ends, the save keeps its new roll, and all 14 cases pass on both surfaces. The play goes on correctly through the added window.

The new window covers a readied ranged cantrip with one target (`readiedRangedCantripAttack` in `spells-resolve-release.ts`).
By reading the source, other readied attack spells still settle without it, as on master. No run here tested them.

### The release that goes around the registry

`71b659c56d` stores the identity of a selected release in the active interrupt.
When play returns to it, `dispatcher.ts` calls the selected route directly.
Every other spell execution goes through the spell execution registry, and the check exists to keep it so.
No SRD rule is involved and no product test fails for it.
The repair is a design choice: let the registry own the selected route, or change the boundary on purpose.

## How it was run

Each shard ran this, as shard `N` of `M` on Node 24. The wrapper raised the workers from one to two.

```sh
cd packages/PACKAGE
pnpm exec vitest run --exclude "**/*.mbt.test.ts" --shard=N/M --maxWorkers=1 \
  --reporter=default --reporter=json --outputFile.json=$out/PACKAGE-N.json
```

`battle-runtime` had 8 shards, `mcp` 5, `character-battle-runtime` and `surface` 2 each, and the two others 1.
Logs, scripts and JSON reports are on the server in `/srv/logs/1349-claude-bsuite-full-PACKAGE-N`.
The type checks are in `/srv/logs/1349-claude-bsuite-types` and the four named checks in `/srv/logs/1349-claude-bsuite-static`.
Shards marked `container` in `files.tsv` ran on the local ARM container and were copied there afterwards. Every shard reports commit `5155aac409` and an unchanged tree.

The comparison runs and the search for first bad commits ran in the local container in detached worktrees:

```sh
cd packages/PACKAGE && pnpm exec vitest run --maxWorkers=1 FILE
```

The search follows first parents from the merge base to 5155 and goes into a merged branch when that branch alone fails.
Its test runs used `--testTimeout=60000`, so that a slow machine could not decide a step. No test it searched for fails by timeout.

## What this does not show

- No MBT file ran. The two regressions touch `battle-runtime-transaction.ts`, which MBT drivers use.
- `origin/master` has 159 commits after the merge base. A merge with them was not tried.
- The runs say that existing tests pass. They do not say that the research code is correct where no test looks.
