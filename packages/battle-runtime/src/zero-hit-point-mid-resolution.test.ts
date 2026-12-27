// RAW trace:
// - .references/srd-5.2.1/playing-the-game.md#Dropping to 0 Hit Points:
//   a creature that reaches 0 Hit Points and does not die instantly gains the
//   Unconscious condition.
// - .references/srd-5.2.1/rules-glossary.md#Unconscious: Unconscious implies
//   Incapacitated.
// - .references/srd-5.2.1/rules-glossary.md#Concentration and #Incapacitated:
//   Concentration ends when the creature has the Incapacitated condition.
// - .references/srd-5.2.1/spells.md#Shield of Faith:
//   the concentrating spell grants +2 AC to a selected creature.
// - .references/srd-5.2.1/spells.md#Eldritch Blast:
//   separate attack rolls resolve for separate beams.
// - UBIQUITOUS_LANGUAGE.md: Hit Points, Unconscious, Incapacitated,
//   Concentration, Spell Effect.
// Boundary: bounded fixture-world composition witness for same-resolution
// ordering; not exhaustive spell-attack sequence or same-timing coverage.
import { battleProcedureExecutionRefForTest } from "./battle-runtime.test-support.ts";
import { describe, expect, it } from "vitest";
import { type ReducerRouteEvent } from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { secondSkeletonId, skeletonId } from "./battle-runtime.test-support.ts";
import { spellId, type BattleState } from "./index.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  createZeroHitPointMidResolutionDriver,
  observeZeroHitPointMidResolutionPublicRoute,
  battleWithConcentratingShieldOfFaithSource,
  shieldOfFaithUnitId,
} from "./zero-hit-point-mid-resolution.test-support.ts";

describe("zero-Hit-Point mid-resolution", () => {
  it("replays the bounded zero-Hit-Point mid-resolution seam deterministically", async () => {
    const driver = createZeroHitPointMidResolutionDriver()();
    expect(driver.getState?.(), "before the first beam").toEqual({
      scenario: "init",
      sourceHp: 4,
      sourceUnconscious: false,
      sourceConcentrating: true,
      shieldOfFaithPresent: true,
      protectedTargetHp: 12,
      sourceDamage: 0,
      protectedTargetDamage: 0,
      protectedTargetDamageIfShieldOfFaithRemained: 0,
      zeroHpAppliedBeforeSecondBeam: false,
      teardownBeforeSecondBeam: false,
      remainderUsedPostTeardownState: false,
    });
    await driver.actions.doResolveEldritchBlast.handler({});
    const runtime = driver.getState?.();
    if (runtime === undefined) {
      throw new Error(
        "Zero-Hit-Point mid-resolution driver must expose getState.",
      );
    }
    expect(runtime).toEqual({
      scenario: "spellAttackSequenceResolved",
      sourceHp: 0,
      sourceUnconscious: true,
      sourceConcentrating: false,
      shieldOfFaithPresent: false,
      protectedTargetHp: 8,
      sourceDamage: 6,
      protectedTargetDamage: 4,
      protectedTargetDamageIfShieldOfFaithRemained: 0,
      zeroHpAppliedBeforeSecondBeam: true,
      teardownBeforeSecondBeam: true,
      remainderUsedPostTeardownState: true,
    });
  });

  it("does not route readied-spell concentration cleanup as Spell Effect teardown", () => {
    const projection = observeZeroHitPointMidResolutionPublicRoute(
      battleWithReadiedSpellConcentrationSource(),
    );

    expect(
      zeroHitPointSpellEffectTeardownEvents(projection.route),
    ).toHaveLength(0);
  });
});

function battleWithReadiedSpellConcentrationSource(): BattleState {
  const base = battleWithConcentratingShieldOfFaithSource();
  const source = requireCombatant(base, skeletonId);
  const protectedTarget = requireCombatant(base, secondSkeletonId);
  return {
    ...base,
    combatants: new Map(base.combatants)
      .set(skeletonId, {
        ...source,
        concentration: {
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            String(spellId(shieldOfFaithUnitId)),
          ),
          effectKind: "readiedSpell",
        },
      })
      .set(secondSkeletonId, {
        ...protectedTarget,
        activeEffects: protectedTarget.activeEffects.filter(
          (effect) =>
            !(
              effect.kind === "spellArmorClassBonus" &&
              effect.sourceProcedureRef ===
                battleProcedureExecutionRefForTest(
                  String(shieldOfFaithUnitId),
                ) &&
              effect.sourceCombatantId === skeletonId
            ),
        ),
      }),
  };
}

function zeroHitPointSpellEffectTeardownEvents(
  route: readonly ReducerRouteEvent[],
): readonly Extract<
  ReducerRouteEvent,
  { readonly kind: "resolveBattleSubjectWithoutFill" }
>[] {
  return route.filter(
    (
      event,
    ): event is Extract<
      ReducerRouteEvent,
      { readonly kind: "resolveBattleSubjectWithoutFill" }
    > =>
      event.kind === "resolveBattleSubjectWithoutFill" &&
      event.subject === "zeroHitPointSpellEffectTeardown",
  );
}
