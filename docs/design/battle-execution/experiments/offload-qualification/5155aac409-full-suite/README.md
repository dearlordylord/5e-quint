# Does the #1349 research base still pass the product's own tests?

The research base is `5155aac409`. Its earlier qualification ran 30 of the 768 non-MBT test files of `battle-runtime`.
This record runs the rest and compares each failure with the merge base `822b65e5d7` and with `origin/master` as it stood at `0b267d62fb`.
Nothing here is repaired.

**Status: first part.** The rows below are settled. The whole-suite runs are still in progress, and their raw list follows in the next commit.

## Failures that decide what may be merged

Each file ran alone, one worker, in the local container. "Pass" and "fail" are for the whole file.

| Test                                                                                                  | 5155           | Merge base | Master | First bad commit                               | Cause                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------- | -------------- | ---------- | ------ | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `battle-runtime/src/reaction-attack-session.test.ts:1199`, Push mastery as an Opportunity Attack      | fail, 1 of 35  | pass       | pass   | `2a9d3c86c2`                                   | **Regression.** An empty list of table facts is now refused. See [the empty answer](#an-empty-list-of-facts-is-refused).                                |
| `battle-runtime/src/soundless-area.test.ts:589`, Subtle Spell leaves Counterspell nothing to react to | fail, 1 of 26  | pass       | pass   | `2a9d3c86c2`                                   | **Regression**, the same cause.                                                                                                                         |
| `battle-runtime/src/casting-reactions.test.ts:314`, a spell released at the casting hits first        | fail, 1 of 6   | pass       | pass   | `f74608519d` or its parent, search in progress | **Intended rule change with a stale expectation.** The second window belongs to another attack roll. See [two hits](#two-windows-for-two-hits).         |
| `battle-runtime/src/saving-throw-decisions-across-reactions.test.ts:360` and `:553`                   | pass, 18 of 18 | pass       | pass   | none                                           | **Timeout beside neighbours only.** Alone these cases take 3.1 s and 3.2 s of the 5 s limit. The merge base is as slow: its slowest case takes 4.0 s.   |
| `check:battle-runtime-import-ownership`                                                               | fail           | pass       | pass   | `71b659c56d`                                   | **Regression of a source boundary.** `dispatcher.ts` calls `route.resolve(...)` for a selected release and so goes around the spell execution registry. |
| `check:markdown-links`                                                                                | fail           | pass       | pass   | `e7fe715fe0`                                   | Links in the research documents point at files that are not there. No product effect.                                                                   |
| `check:test-table-facts`                                                                              | pass           | pass       | pass   | none                                           | Green at the base.                                                                                                                                      |
| `check:authored-id-dispatch`                                                                          | pass           | pass       | pass   | none                                           | Green at the base.                                                                                                                                      |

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
