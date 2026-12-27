# Independent CODE renderer delta review — final sixteen-file candidate

**ACCEPT the exact final static candidate.** Reviewer is the same ONE independent CODE reviewer as `code-review.md`; this is a delta/carry, not another reviewer.

Base: `668d98dfd0ea4c0213218713038295e5e2c9fbac`. Independently hashed all sixteen files against `final16-source-manifest.json`; all match. The original fifteen files remain byte-identical to their first reviewed import. Renderer SHA256 is `4653c078811eebc141e0945acffd9685d673a53cdc02118971d694a1f3423e71`, identical to the external candidate recorded in renderer-binding.json. That historical JSON's PREP status is not execution evidence; this review inspected the actual applied diff.

## Resolution of prior finding

The prior P1 absent-renderer dependency is supplied in this exact tree. The Ready and default Cast branches now use sourceSpellName, derived from the existing selectedSpellPresentationName plus a private suffix. For Sacred Flame with one Bard class source and one spell-access grant, the suffix provides the Bard/Granted spell modifier strings expected by lore-discoveries-source-collision.test.ts. For Fire Bolt with Bard plus two separate grants, Bard gets its class/modifier suffix while the grants remain unsuffixed, matching the explicit bounded expectation of lore-triple-source-play.test.ts. This is a static contract match, not proof that character creation or the tests run successfully.

## Changed call path and preservation

Traced spellProcedurePresentationText → directSpellProcedurePresentationText and context spellPresentationSources production in character-execution-admission.ts. The two new helpers are private, receive the existing authored invocation/context/actor, and change text only. Source cardinality uses Set over class names and spellAccessRef, so repeated procedure entries do not count as extra sources. Stat-block source returns the empty suffix before querying character context. selectedSpellPresentationName remains the input, retaining stat-block Dancing Lights form wording. Existing specialized branches still use their exact original spellName bodies: spawned companion delivery, hosted-weapon spell, held-object attack/re-evoke, spatial attack, rider transfer, bonus-action Dash and metamagic. Casting-cost summaries, Light form summaries, custody selection and execution subjects/procedure identities are untouched. No export/signature or shared-state change.

No new actionable CODE defect found within the authorized three-hunk design. Earlier seven-production-file static acceptance carries to the byte-identical original fifteen files. Existing comments add no new suppression/compatibility policy; no comments/code edited during review.

## Explicit limits

Equal-grant ambiguity remains: when grantCount is greater than one, grants receive no suffix; the triple-source fixture does not distinguish their identities. Class-only collision presentation and special-branch source differentiation are not claimed as fixed. No whole-menu uniqueness, current-master qualification, source-off, typecheck, public play, generation, API, readiness or PR approval is inferred. No builds/install/checks/tests/delegation performed. Current CONTRIBUTING obligations remain separate.

## Exact sixteen-file binding

| File                                                                                  | SHA256                                                             | Final manifest |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | -------------- |
| `packages/battle-runtime/src/battle-reducer/creature-state.ts`                        | `789e8a3884da1b466aca675d52d60578de9e56c672d85a3bf448497e71414d57` | MATCH          |
| `packages/battle-runtime/src/character-battle-resources.ts`                           | `a716a0864dc0dc9428ac28812545409e65d2d50f629ec4d9449a8b5fb8a44278` | MATCH          |
| `packages/battle-runtime/src/chosen-feature-prepared-spells.test.ts`                  | `24386b4a699bde66eb33ae78899c04ca5d3b802c9d270a35d3da483859687be8` | MATCH          |
| `packages/battle-runtime/src/chosen-feature-prepared-spells.ts`                       | `a82f9b445e282e15a823bd5c237edb5a9889dbdddb8ad79b4418ba8c5b0d7093` | MATCH          |
| `packages/battle-runtime/src/two-class-spellcasting.test.ts`                          | `146713eba82c0f9880e604195d0e72cef5a195bc6bbbc67db3f8b479eadf7f89` | MATCH          |
| `packages/character-battle-runtime/src/bard-feature-sdk.test.ts`                      | `04d142448c45a49d7f65818cc829de49e77e7f74d3dc81181c55fbf10af36b15` | MATCH          |
| `packages/character-battle-runtime/src/battle-character-build-projection.ts`          | `bcd226198aa84e791bba7b1cff68cbbcfb512d9f263cc3bdd89ae54be60ee689` | MATCH          |
| `packages/character-battle-runtime/src/battle-feature-prepared-spell-accesses.ts`     | `fe2f20c30bfcaee84e1b9f31c39523ded41df18a0b05dfcc3db267d2000ba530` | MATCH          |
| `packages/character-battle-runtime/src/character-build-class-spell-battle-support.ts` | `af73d4e32140617da2dbd465812e4b28fc6f0572f14f245f2f094cb1d69cb3dd` | MATCH          |
| `packages/character-battle-runtime/src/lore-discoveries-sdk.test.ts`                  | `e1d734c613adb66ac94b633200bb05d6f5a1124e89353a1985e243afe673acc3` | MATCH          |
| `packages/character-battle-runtime/src/magical-discoveries-battle-support.test.ts`    | `c7872620072a9b222e2c554d8047e4e827b20254ee12a886f214e7d74228822e` | MATCH          |
| `packages/character-creation-runtime/src/chosen-prepared-spell-access.ts`             | `a795f4bfbc43a69d17f5f1fbd5ce6da6cbb0338b3a98b627b8ea96c652aa93dd` | MATCH          |
| `packages/mcp/src/lore-discoveries-source-collision.test.ts`                          | `373a4402336074b5c12ae9f76ae9935c44e937af5780da0ed570697c497d10f8` | MATCH          |
| `packages/mcp/src/lore-magical-discoveries-play.test.ts`                              | `e0b378b2377114c9b905c1737034d06def329c1fd1e3412d6aaeb6f42863c8cf` | MATCH          |
| `packages/mcp/src/lore-triple-source-play.test.ts`                                    | `09218d4094f1bc5eea351bcfcc4875599e665b2b689382261e4ac2d46bd8e7b9` | MATCH          |
| `packages/battle-runtime/src/battle-act-composition.ts`                               | `4653c078811eebc141e0945acffd9685d673a53cdc02118971d694a1f3423e71` | MATCH          |
