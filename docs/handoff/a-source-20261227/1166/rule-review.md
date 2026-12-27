# Independent RULE static review — #1166 on 668

Verdict: ACCEPT the restricted seven-production/eight-test source candidate as a bounded rule implementation. No new rule defect found in these 15 files. This is not renderer approval, execution evidence, PR readiness, or whole-menu qualification.

Base: `668d98dfd0ea4c0213218713038295e5e2c9fbac`. Restricted patch SHA256: `b8e2939d48bf903fbd9a88f66fdab5c544ef3085ba0de6d1fcbac5c33e695cf6`. Independently recomputed all 15 current file SHA256 values; all match application-receipt.json. No production/test edits, installs, builds, runtime checks, or delegation performed.

Read issue #1166 through GitHub, current checked-out CONTRIBUTING.md, ARCHITECTURE authored-content boundary, no-comments skill and Codex mapping, authored bard_magical_discoveries.dhall, SRD classes.md:1737–1742, all production deltas and the scoped test assertions/helpers. The no-comments skill was read for review guidance; its separate comment-removal/delegation workflow was not executed under this static-only assignment.

## Rule assessment

- The authored feature owns Bard level 6, two distinct choices, Cleric/Druid/Wizard lists, cantrip-or-own-class-slot eligibility and always-prepared status. The runtime consumes those facts instead of dispatching on a Bard feature identity. No new source names or rule numbers are invented by the 15-file patch.
- Projection validates retained choices against earned grants before correlation can silently drop a missing/wrong source. It preserves the complete selected pair separately from the subset that Battle supports. Unsupported chosen records may remain unavailable; this is explicit partial support, not proof that every eligible spell executes.
- Runtime admission checks source family, owning class/level, owning class spell-slot progression, distinct selected pair, list evidence, admitted-record identity/level/support, duplicate chosen sources and presence of the owner's Spellcasting. Pooling higher multiclass slots does not expand Bard selection eligibility.
- Cantrips enter that class's cantrip list; leveled spells enter its prepared list. Deduplication occurs within a class, retaining distinct class casting sources and modifiers. Existing invocation/slot procedures pay for leveled casting; the new two-class test asserts Bard DC15 and exactly one level-3 expenditure after Fireball plus Sacred Flame.
- The new creation type change broadens the validator's accepted projection type, without changing choice/replacement rules. Replacement on gaining Bard levels remains existing creation behavior; this review does not claim fresh replacement execution.

## Negative coverage inspected (not executed)

Admission tests cover missing/wrong-family/missing-owner/unearned/repeated source, absence of owner Spellcasting, duplicate/off-list/over-level selection, wrong/duplicate/conflicting list evidence, duplicate/unselected/wrong-level admitted records, empty/partial/full supported subsets, secondary-class ability and per-class deduplication. SDK projection tests cover missing/repeated/wrong retained grants, illegal selections and absent/mismatched casting source. A pooled level-5 slot negative keeps Bard6's ceiling.

MCP tests specify both surfaces, wrong target/save/dice answers with cancellation/refusal, actual damage/slot checks and completion helpers. Source-collision fixtures cover unequal and equal modifiers with one grant, plus Bard beside two grants. These are future assertions, not successful plays at this candidate: source-labelled fixtures depend on an external renderer change that has NOT been applied. The triple-source test intentionally does not prove old grant-to-grant uniqueness: it selects one indistinguishable old grant. That limitation must stay explicit.

## External renderer design A — PREP only

Read renderer-design-A-NOT-APPLIED.patch against unchanged current directSpellProcedurePresentationText. Its finite Ready/default-cast branches preserve selectedSpellPresentationName, including current Light form names, and leave hosted attacks/continuations/metamagic branches unchanged. Actual class names and numeric casting modifiers are available; generic `Granted spell` does not invent a feature name. It distinguishes the newly added Bard casting route from two grants even at equal modifiers, but deliberately leaves the two grant routes indistinguishable. It also leaves class-only multi-source naming outside this finite change. No full-menu waiver follows. This static inspection raises no new rule defect in the proposed narrow design; application and final code review remain separately authorized work.

## Remaining qualification

No tests/typechecks/complexity/generation/source-off/MBT/MCP play/API checks were run here. Current CONTRIBUTING requires actual offered-action plays on both surfaces, wrong-answer cleanup, distinct label+summary pairs and applicable generation/owning checks before readiness or opening a PR. Neither this ACCEPT nor a future passing triple-source fixture satisfies the global uniqueness rule. Existing equal-grant ambiguity is recorded, not repaired or waived. Supplied runtime list/Unit facts are checked structurally; canonical provenance remains the build projector's boundary, as in the existing caller-supplied Unit model.

## Exact reviewed files

- `packages/battle-runtime/src/battle-reducer/creature-state.ts` — `789e8a3884da1b466aca675d52d60578de9e56c672d85a3bf448497e71414d57`
- `packages/battle-runtime/src/character-battle-resources.ts` — `a716a0864dc0dc9428ac28812545409e65d2d50f629ec4d9449a8b5fb8a44278`
- `packages/battle-runtime/src/chosen-feature-prepared-spells.test.ts` — `24386b4a699bde66eb33ae78899c04ca5d3b802c9d270a35d3da483859687be8`
- `packages/battle-runtime/src/chosen-feature-prepared-spells.ts` — `a82f9b445e282e15a823bd5c237edb5a9889dbdddb8ad79b4418ba8c5b0d7093`
- `packages/battle-runtime/src/two-class-spellcasting.test.ts` — `146713eba82c0f9880e604195d0e72cef5a195bc6bbbc67db3f8b479eadf7f89`
- `packages/character-battle-runtime/src/bard-feature-sdk.test.ts` — `04d142448c45a49d7f65818cc829de49e77e7f74d3dc81181c55fbf10af36b15`
- `packages/character-battle-runtime/src/battle-character-build-projection.ts` — `bcd226198aa84e791bba7b1cff68cbbcfb512d9f263cc3bdd89ae54be60ee689`
- `packages/character-battle-runtime/src/battle-feature-prepared-spell-accesses.ts` — `fe2f20c30bfcaee84e1b9f31c39523ded41df18a0b05dfcc3db267d2000ba530`
- `packages/character-battle-runtime/src/character-build-class-spell-battle-support.ts` — `af73d4e32140617da2dbd465812e4b28fc6f0572f14f245f2f094cb1d69cb3dd`
- `packages/character-battle-runtime/src/lore-discoveries-sdk.test.ts` — `e1d734c613adb66ac94b633200bb05d6f5a1124e89353a1985e243afe673acc3`
- `packages/character-battle-runtime/src/magical-discoveries-battle-support.test.ts` — `c7872620072a9b222e2c554d8047e4e827b20254ee12a886f214e7d74228822e`
- `packages/character-creation-runtime/src/chosen-prepared-spell-access.ts` — `a795f4bfbc43a69d17f5f1fbd5ce6da6cbb0338b3a98b627b8ea96c652aa93dd`
- `packages/mcp/src/lore-discoveries-source-collision.test.ts` — `373a4402336074b5c12ae9f76ae9935c44e937af5780da0ed570697c497d10f8`
- `packages/mcp/src/lore-magical-discoveries-play.test.ts` — `e0b378b2377114c9b905c1737034d06def329c1fd1e3412d6aaeb6f42863c8cf`
- `packages/mcp/src/lore-triple-source-play.test.ts` — `09218d4094f1bc5eea351bcfcc4875599e665b2b689382261e4ac2d46bd8e7b9`

External PREP patch SHA256: `e4d01c4777219d1849a8f5a381a8a315194495caaeca854e81375884f41c3004`.
