# Independent CODE static review — restricted #1166 import on 668

Base: `668d98dfd0ea4c0213218713038295e5e2c9fbac`. Imported patch: `b8e2939d48bf903fbd9a88f66fdab5c544ef3085ba0de6d1fcbac5c33e695cf6`.

Verdict: **ACCEPT the seven production-file delta as an isolated source candidate; the complete fifteen-file bundle has an explicit unresolved test/renderer dependency below. No readiness or PR qualification.**

## Finding

**P1 — The two collision play files require a renderer that is absent from this restricted import.** `packages/mcp/src/lore-discoveries-source-collision.test.ts:195` requires labels beginning `Ready Sacred Flame (Bard;` and `(Granted spell;`, with modifier text; its subsequent selections require those same strings. `lore-triple-source-play.test.ts:167` similarly requires five Bard-labelled Fire Bolt offers before it can play. The current renderer at `packages/battle-runtime/src/battle-act-composition.ts:213` only appends casting details to repeated summaries, never these source/modifier label suffixes. `castingParts` at line261 names only an explicitly present className and cost. Thus the new source-aware casts cannot satisfy these assertions/selectors on this exact fifteen-file tree. This is a static source incompatibility, not an executed test failure. Keep these files pending the separately authorized renderer contract, or explicitly separate their pending qualification from the restricted production source. Do not weaken the source-identity assertions to make this tree pass. External renderer-design-A-NOT-APPLIED.patch was not applied or approved here.

## Production review

Read all seven production deltas, all eight test files including all six untracked files, and followed both changed helper signatures to every repository caller. The Result return is handled at initialization validation and creature admission; the correlated `{access, spellcastingSource}` helper return is consumed consistently by the projector and support-report reader. The owner class is retained when adding cantrips and leveled prepared spells, with within-class deduplication and owning-class slot ceilings rather than pooled-slot ceilings. Creation validation rejects missing/repeated/stale/off-list chosen grants before correlation can silently omit them. Supported subsets remain distinct from the complete selected pair, including zero supported records.

No additional actionable production defect found in this static review. Existing Light/custody renderer source is untouched by this patch; no runtime preservation claim follows from that fact. Equal-grant ambiguity remains unresolved and the triple-source test explicitly does not distinguish the two old grants.

## Comments and limits

Read current CONTRIBUTING.md and no-comments SKILL.md/platform mapping. Existing added comments explain provenance/test arithmetic rather than substitute for admission checks; no new suppression or compatibility path found. No comments deleted or restored, no code edited. A separate comment-sicko run was not performed; this is the requested independent static CODE review, not a completed no-comments implementation workflow.

No installs, builds, typechecks, tests, generations, public plays or checks were run. Hashing and source inspection only. Runtime/types/generated/API/full-menu/public consequences remain pending. In particular imported MCP tests are authored intentions, not played receipts. This report adds no gate above CONTRIBUTING and does not authorize the renderer or broaden this source scope.

## Exact reviewed file hashes

| File                                                                                  | SHA256                                                             | Receipt comparison |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------ |
| `packages/battle-runtime/src/battle-reducer/creature-state.ts`                        | `789e8a3884da1b466aca675d52d60578de9e56c672d85a3bf448497e71414d57` | MATCH              |
| `packages/battle-runtime/src/character-battle-resources.ts`                           | `a716a0864dc0dc9428ac28812545409e65d2d50f629ec4d9449a8b5fb8a44278` | MATCH              |
| `packages/battle-runtime/src/chosen-feature-prepared-spells.test.ts`                  | `24386b4a699bde66eb33ae78899c04ca5d3b802c9d270a35d3da483859687be8` | MATCH              |
| `packages/battle-runtime/src/chosen-feature-prepared-spells.ts`                       | `a82f9b445e282e15a823bd5c237edb5a9889dbdddb8ad79b4418ba8c5b0d7093` | MATCH              |
| `packages/battle-runtime/src/two-class-spellcasting.test.ts`                          | `146713eba82c0f9880e604195d0e72cef5a195bc6bbbc67db3f8b479eadf7f89` | MATCH              |
| `packages/character-battle-runtime/src/bard-feature-sdk.test.ts`                      | `04d142448c45a49d7f65818cc829de49e77e7f74d3dc81181c55fbf10af36b15` | MATCH              |
| `packages/character-battle-runtime/src/battle-character-build-projection.ts`          | `bcd226198aa84e791bba7b1cff68cbbcfb512d9f263cc3bdd89ae54be60ee689` | MATCH              |
| `packages/character-battle-runtime/src/battle-feature-prepared-spell-accesses.ts`     | `fe2f20c30bfcaee84e1b9f31c39523ded41df18a0b05dfcc3db267d2000ba530` | MATCH              |
| `packages/character-battle-runtime/src/character-build-class-spell-battle-support.ts` | `af73d4e32140617da2dbd465812e4b28fc6f0572f14f245f2f094cb1d69cb3dd` | MATCH              |
| `packages/character-battle-runtime/src/lore-discoveries-sdk.test.ts`                  | `e1d734c613adb66ac94b633200bb05d6f5a1124e89353a1985e243afe673acc3` | MATCH              |
| `packages/character-battle-runtime/src/magical-discoveries-battle-support.test.ts`    | `c7872620072a9b222e2c554d8047e4e827b20254ee12a886f214e7d74228822e` | MATCH              |
| `packages/character-creation-runtime/src/chosen-prepared-spell-access.ts`             | `a795f4bfbc43a69d17f5f1fbd5ce6da6cbb0338b3a98b627b8ea96c652aa93dd` | MATCH              |
| `packages/mcp/src/lore-discoveries-source-collision.test.ts`                          | `373a4402336074b5c12ae9f76ae9935c44e937af5780da0ed570697c497d10f8` | MATCH              |
| `packages/mcp/src/lore-magical-discoveries-play.test.ts`                              | `e0b378b2377114c9b905c1737034d06def329c1fd1e3412d6aaeb6f42863c8cf` | MATCH              |
| `packages/mcp/src/lore-triple-source-play.test.ts`                                    | `09218d4094f1bc5eea351bcfcc4875599e665b2b689382261e4ac2d46bd8e7b9` | MATCH              |
