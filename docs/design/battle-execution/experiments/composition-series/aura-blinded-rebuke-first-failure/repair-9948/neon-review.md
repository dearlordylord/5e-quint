**(1) Concrete rule or logic errors**

1. **Per-registration `sourceSight` ignores which `source` dealt damage** ([rules.ts:131-143](file:///tmp/1349-aura-blinded-rebuke-series/docs/design/battle-execution/experiments/ordered-hit/rules.ts#L131-L143), [fixture-observer-sight.ts:26-34](file:///tmp/1349-aura-blinded-rebuke-series/docs/design/battle-execution/experiments/ordered-hit/fixture-observer-sight.ts#L26-L34)) — _read in code_:
   - Sequence: Register `hellishRebuke(holder, suppliedAdjacentSight)` ([aura-blinded-rebuke.ts:108](file:///tmp/1349-aura-blinded-rebuke-series/docs/design/battle-execution/experiments/composition-series/aura-blinded-rebuke.ts#L108)). A second creature in `world.creatures` at >60 ft, Invisible, Hidden, or out of sight line damages `holder`. `damageTaken` reads the fixed `sourceSight.spatial?.distanceFeet` (`5`) and calls `fixtureObserverSight(holder, source, sourceSight)`, which only checks `creatures[target]` exists.
   - Expected ([spells.md:3129](file:///tmp/1349-aura-blinded-rebuke-series/.references/srd-5.2.1/spells.md#L3129)): Check sight and 60-foot range for the actual damage `source`.
   - Actual: Every creature in `world.creatures` reuses the single registration-time `sourceSight` and gets the offer.

2. **Self-sight with omitted `spatial` rejected** ([fixture-observer-sight.ts:39-41](file:///tmp/1349-aura-blinded-rebuke-series/docs/design/battle-execution/experiments/ordered-hit/fixture-observer-sight.ts#L39-L41), [rules.ts:138-139](file:///tmp/1349-aura-blinded-rebuke-series/docs/design/battle-execution/experiments/ordered-hit/rules.ts#L138-L139)) — _read in code_:
   - Sequence: Self-damage runs with `spatial: undefined`. `resolveObserverSight` returns `{ tag: "sees" }` ([observer-sight.ts:311](file:///tmp/1349-aura-blinded-rebuke-series/packages/battle-runtime/src/battle-reducer/observer-sight.ts#L311)), then `fixture-observer-sight.ts:39-41` converts it to `{ tag: "needsSpatialFacts" }`; `rules.ts:139` returns early on `distance === undefined`.
   - Expected ([space-sight-movement-and-areas.md:47](file:///tmp/1349-aura-blinded-rebuke-series/docs/assumptions/space-sight-movement-and-areas.md#L47), [aura-blinded-rebuke.md:54](file:///tmp/1349-aura-blinded-rebuke-series/docs/design/battle-execution/experiments/composition-series/aura-blinded-rebuke.md#L54) "for a different creature"): A sighted creature seeing itself needs no spatial facts and is at 0 ft.
   - Actual: Suppresses self-source Rebuke unless callers supply `distanceFeet: 0` ([rebuke-self-source-control.ts:14-19](file:///tmp/1349-aura-blinded-rebuke-series/docs/design/battle-execution/experiments/composition-series/rebuke-self-source-control.ts#L14-L19)).

3. **Transparent Total Cover not rejected** ([rules.ts:138-143](file:///tmp/1349-aura-blinded-rebuke-series/docs/design/battle-execution/experiments/ordered-hit/rules.ts#L138-L143), [observer-sight.ts:291-314](file:///tmp/1349-aura-blinded-rebuke-series/packages/battle-runtime/src/battle-reducer/observer-sight.ts#L291-L314)) — _read in code_:
   - Sequence: A source within 60 ft with `cover: "total"` and `hasSightLine: true` damages sighted `holder`. Vision checks `hasSightLine` and `obscuredBy`, not `cover`, returning `{ tag: "sees" }`.
   - Expected ([spells.md:228](file:///tmp/1349-aura-blinded-rebuke-series/.references/srd-5.2.1/spells.md#L228)): Total Cover blocks targeting; no offer.
   - Actual: Hellish Rebuke is offered.

**(2) Wrong implementations still accepted**

Every caller passes only `suppliedAdjacentSight` (`5` ft, clear, visible) or `selfSight` (`0` ft, clear, visible) (_read in code_: [aura-blinded-rebuke.ts:108](file:///tmp/1349-aura-blinded-rebuke-series/docs/design/battle-execution/experiments/composition-series/aura-blinded-rebuke.ts#L108), [rebuke-self-source-control.ts:7-20,44](file:///tmp/1349-aura-blinded-rebuke-series/docs/design/battle-execution/experiments/composition-series/rebuke-self-source-control.ts#L7-L20), [scenarios.ts:98](file:///tmp/1349-aura-blinded-rebuke-series/docs/design/battle-execution/experiments/composition-series/scenarios.ts#L98), [diverse-pending-work.ts:198](file:///tmp/1349-aura-blinded-rebuke-series/docs/design/battle-execution/experiments/composition-series/diverse-pending-work.ts#L198), [pressure.ts:214](file:///tmp/1349-aura-blinded-rebuke-series/docs/design/battle-execution/experiments/ordered-hit/pressure.ts#L214), [trial.ts:66](file:///tmp/1349-aura-blinded-rebuke-series/docs/design/battle-execution/experiments/ordered-hit/trial.ts#L66)). Checks still accept (_inferred_):

- Omitting `distance > 60` and `spatial === undefined` checks.
- Replacing `fixtureObserverSight`/`resolveObserverSight` with `if (creatures[holder].blinded) return;` (ignoring Invisible/Hidden/Ethereal targets, Darkness/Heavy Obscurement, closed sight line, Unconscious observer, and Blindsight overriding Blinded).
- Omitting `!creatures[target]` (allowing Rebuke against non-creature damage).
- Exempting `source === holder` from sight/Blinded checks ([rebuke-self-source-control.ts:21-27](file:///tmp/1349-aura-blinded-rebuke-series/docs/design/battle-execution/experiments/composition-series/rebuke-self-source-control.ts#L21-L27) tests only a sighted holder).

**(3) Independence of expected questions**

Yes for eligibility and sequence (_read in code_): prompts in [aura-blinded-rebuke.ts:75-93,112-124](file:///tmp/1349-aura-blinded-rebuke-series/docs/design/battle-execution/experiments/composition-series/aura-blinded-rebuke.ts#L75-L93) and [rebuke-self-source-control.ts:28-32,45-47](file:///tmp/1349-aura-blinded-rebuke-series/docs/design/battle-execution/experiments/composition-series/rebuke-self-source-control.ts#L28-L32) are hardcoded from the pre-run trace ([aura-blinded-rebuke.md:21-27](file:///tmp/1349-aura-blinded-rebuke-series/docs/design/battle-execution/experiments/composition-series/aura-blinded-rebuke.md#L21-L27)) and checked before answering, never computed from `hellishRebuke` or `fixtureObserverSight`. They remain coupled to fixture prompt strings (_inferred_).

**(4) Verdict**

**BLOCK** (_inferred_): `hellishRebuke(holder, sourceSight)` ([rules.ts:131-143](file:///tmp/1349-aura-blinded-rebuke-series/docs/design/battle-execution/experiments/ordered-hit/rules.ts#L131-L143), _read in code_) binds one static `FixtureSightPremises` at registration rather than per damage `source`, so multi-source scenarios apply one creature's sight/range to all damage sources.
