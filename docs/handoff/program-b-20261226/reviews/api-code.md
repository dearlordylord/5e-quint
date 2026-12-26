# Independent CODE review: records declaration delta

Verdict: **CODE ACCEPT for the precise proposed API-baseline update**, bound to records source `ef645c02f55849367682c575e30709c9be50b234` versus `8bc571a85b0c12f50db5c1b591b22c515e32b4be`. No blocking declaration/source mismatch found. I did not author or carry these record/API sources. I authored no manifest update. This review read current CONTRIBUTING at the selected records head, the Surface/Core boundary, the complete API patch and report, corresponding source/consumer/test changes, and the independent RULE report. No build, tests, installs, MCP, API emission, or other qualification jobs were run; no repository files were edited.

## Independently checked artifact binding

Inputs `records-owning-qualification/api-declaration-diff.json` and `.patch` have SHA-256 `3de3cd1f6a0dbdba7f2018aac390ada4f1b85b57ce67a8d441e0950069824377` and `6b46fc8c96d5bb46f85312145bd27bb0ada98c5250e59c359bcdba3c772faeea` respectively.

I independently enumerated every retained declaration under `.audit/records-code-base-8bc/declarations` and `.audit/records-code-head-ef645-confirm/declarations`, hashed each file, and compared all paths/bytes. Each set contains 480 files; no path was added or removed, 478 files are byte-identical, and exactly two differ. These counts describe declaration artifacts, not 480 verified behaviors.

| Declaration | BASE SHA-256 | HEAD SHA-256 | Bytes BASE → HEAD |
| --- | --- | --- | --- |
| `packages/character-sheet-runtime/src/sheet-types.d.ts` | `ef408d48891a310bbe06c9f99178bde2595367b04bca49f6c22deea198a1adf1` | `746ca5cc3dc34c2e56fa830c9ba91bafb5b64c29ad4472241a2bf4646e431634` | 134549 → 134511 |
| `packages/surface/src/surface/schema-spell.d.ts` | `d7e65b903a1a0223bb64c6a9c157c41d500a59e2d926928dd85c4ec5cd74502e` | `d31db87ab56256e08decdabb47cb2f53008433080728f8feb9751c50d1e88015` | 2204453 → 2204815 |

I read the ledger construction in `scripts/raw-swarm/sdk-player/consumer-distribution.ts:198–229` and independently recomputed both complete ledgers from the retained bytes. Both sets have path ledger `de07b1db2c7859c6b7e995d149b7344b569f2e0c8e4c009785e38defd9a6643d`. BASE content ledger is `66bfd89176aae45544783c0fe1fccb76fe380432ce68f4035b9a8c33b8cc16a5`; HEAD content ledger is `15932c474573c3e35a0cd1b1a81f35c0a2d49010c63219260d4e010fc770424d`. Total bytes are 11008332 → 11008656, a net increase of 324. All match the retained reports.

Corresponding selected source hashes independently read in the records checkout are `sheet-types.ts` = `93772cb338f03366e1a9e537523adafc5830fcfbd65347aafe6bb86dae06b632` and `schema-spell.ts` = `a94748f64bf01d6dada0521f4842e2dde9627dfa1c1c9859f011a429b915af00`. HEAD was independently confirmed as exact `ef645…`.

## Source and consumer review

**Wall initial placement.** The one removed declaration property, `initialCreaturePush.distanceFeet: 5`, exactly follows the removed property in `CharacterSheetWallOfForceInvocation` at source line 3159. `wall-of-force.ts` also removes the matching constant and emitted property. It retains the trigger `wall_cuts_through_creature_space`, `caster_and_table` side choice, and table geometry ownership. Its supported-record check now requires the authored creation-only initial phase and rejects an extra invented force-move effect rather than quietly ignoring that effect. The focused Wall tests explicitly require the corrected invocation shape and reject invented push, missing creation, and missing ethereal blocking without slot expenditure. These tests were inspected, not executed by this reviewer. This narrows a false output promise; it does not supply movement geometry or prove Wall play.

**Caster-relative capacity.** `TemplatedCapacitySchema` at `schema-spell.ts:9020` changes its ability field from `AbilitySchema` to the existing `SpellcastingAbilityCheckAbilitySchema`. That existing union adds precisely `caster_spellcasting_ability` while retaining all six fixed ability literals. Both declaration appearances are expansions of the same reused schema. Animate Objects actually authors the new selector. The tracer consumes it through existing `describeAbilityCheck`, rendering `SPELLCASTING` rather than exposing an internal literal or selecting a hardcoded fixed ability. Fixed `int` and other original values remain representable. This is Surface data expression and presentation, not a new Core attack/procedure implementation.

**Reassert capacity.** `ReanimationReassertWindowSchema` at source line 9068 retains numeric positive-integer capacities and adds exactly `{kind: "creation_menu"}`. `hours` refactors to the existing `PositiveIntegerSchema`; its integer and minimum-one checks are identical to the replaced inline schema. Positive-integer constraints are runtime refinements and emit as `Schema.Number`, so the declaration does not imply that zero/fractional values have become valid. Both declaration appearances expand the same schema. Create Undead authors the selector; the tracer branches on numeric versus the only allowed object alternative and describes the current cast's menu, including the separately stated base-slot count. It does not print `[object Object]` or coerce the union to a numeric maximum. Source tests inspect both forms and the missing-hours rejection. No reanimation command execution is implied.

Surface owns the specific spell record vocabulary; shared procedures remain in Core. The declaration changes match the selected source and bounded consumers without adding a Core special case, identity dispatch, invented default, or old-save compatibility branch. The independent RULE report supplies the SRD assessment; this CODE acceptance does not replace it or reclassify unoffered records as supported gameplay.

## Exact baseline proposal

For **these same ef645 declaration bytes only**, the bounded update to `scripts/raw-swarm/sdk-player/public-declaration-manifest.json` is:

- `measure.bytes`: `11008332` → `11008656`.
- `contentLedgerSha256`: `66bfd89176aae45544783c0fe1fccb76fe380432ce68f4035b9a8c33b8cc16a5` → `15932c474573c3e35a0cd1b1a81f35c0a2d49010c63219260d4e010fc770424d`.

Preserve `measure.files: 480`, the existing path ledger, and the historical `comparisonBaseline` object. Do not widen file/byte limits, alter matcher logic, bypass a mismatch, or refresh unrelated declarations. This review proposes that exact update and makes no edit. The retained BASE report matches the existing reviewed baseline; the HEAD report correctly says `matchesReview: false`. That is a detected intentional API difference, not an already passing HEAD API check.

A later composed head must derive its own full declaration set and compare it with this reviewed pair before using any new manifest values. These ef645 hashes cannot be blindly copied onto a later source composition or used to accept additional differences. No new review ritual is requested beyond assessing any actual new delta.

## Limits

This is source and retained-artifact CODE acceptance, not an independent emitter run, full records source review, clean-final-composition API PASS, CI result, full spell support, or MCP readiness. The two changed declaration files do not establish that creation/reanimation actions are offered or that Wall geometry executes. Root was notified of this bounded exact-head verdict. All other agents' edits and evidence were preserved.
