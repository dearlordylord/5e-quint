# Independent RULE renderer delta and 16-file carry

Verdict: ACCEPT this bounded static delta and carry the prior 15-file RULE acceptance to the exact 16-file candidate. Same independent RULE reviewer, counted once. No new rule finding. No runtime, CI, whole-menu or READY claim.

Base: `668d98dfd0ea4c0213218713038295e5e2c9fbac`.

Independently hashed all 16 current files against final16-source-manifest.json: 16/16 match. All 15 previously reviewed file hashes are unchanged from application-receipt.json. Read the actual renderer git diff against base: only pre-read design A sourceSpellName for Ready/default Cast and two private helpers.

The suffix reads same-actor/same-spell casting-source facts. Class wording comes from actual className, with that source's actual abilityModifier. A lone spell-access grant is generic `Granted spell`, avoiding invented feature identity. Ready and ordinary Cast use the same distinction. Existing tests specify Bard versus one grant at equal/unequal modifiers and newly added Bard versus two grants at equal/unequal modifiers. Numeric attack/DC/slot/damage assertions are unchanged; they still require execution.

SelectedSpellPresentationName, including stat-block Light separate/combined forms, is byte-identical to base. Spatial/held-object attack, hosted-weapon, re-evoke, transfer, bonus-Dash and metamagic branches remain unchanged. The new helper returns no suffix for stat-block casting. The renderer diff changes no Light continuation/effect correlation, cost-summary helper, custody/weapon-change text, presentation errors, subjects, options, IDs, mechanics or public shape. These are static source observations, not verified runtime behavior.

Two spell-access grants deliberately remain indistinguishable: the triple-source test asserts the new Bard route differs from old grants, not uniqueness among those grants. Class-only multiple sources and special casting branches remain outside this finite naming change. No inherited ambiguity waiver or full-menu clearance follows. Actual grant titles are unavailable from this helper's current facts and none are fabricated.

Prior rule-review.md remains applicable for authored Bard6/two-choice/list/own-slot eligibility, retained-grant admission, preparation, per-class deduplication and expected Bard modifier/resource behavior. No execution, source-off, public play, wrong-answer cleanup, MBT, generation, typecheck, complexity or API checks were run. Current CONTRIBUTING requirements remain separate; no extra gates are introduced by this report.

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
- `packages/battle-runtime/src/battle-act-composition.ts` — `4653c078811eebc141e0945acffd9685d673a53cdc02118971d694a1f3423e71`

Manifest SHA256: `e87c376287b80b498007712f99d68c5dbd9f811768a3a8a9c1d13ff6e8db7afc`.
