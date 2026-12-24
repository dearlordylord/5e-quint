// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.TIMED_CONDITION_ON_HIT
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Bone Devil, "Infernal Sting":
// "the target has the Poisoned condition until the start of the devil's next
// turn. While Poisoned, the target can't regain Hit Points." Otyugh, "Bite":
// "the target has the Poisoned condition. Whenever the Poisoned target finishes
// a Long Rest, it is subjected to the following effect."
import { difficultyClass } from "@dnd/shared/types";
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import {
  STAT_BLOCK_ATTACK_TIMED_CONDITIONS,
  type StatBlockAttackTimedConditionEffect,
  type StatBlockAttackTimedConditionRider,
  type StatBlockAttackTimedConditions,
  type StatBlockAttackTurnConditionEffect,
  type SupportedAttackActionOption,
  type SupportedCreatureAttackRollMechanics,
} from "./battle-action-options.ts";
import { optionalProperty } from "./optional-property.ts";

type CreatureAttackHitEffect = CreatureAttackRollMechanics["onHit"][number];
type CreatureAttackHitEffects = Pick<CreatureAttackRollMechanics, "onHit">;

export function statBlockAttackHitEffectIsTimedCondition(
  effect: CreatureAttackHitEffect,
): effect is StatBlockAttackTimedConditionEffect {
  return (
    statBlockAttackEffectIsTurnCondition(effect) ||
    (effect.kind === "apply_condition_until_long_rest_save" &&
      effect.condition === "poisoned")
  );
}

/** A condition until a turn, which a failed saving throw can give too. */
export function statBlockAttackEffectIsTurnCondition(
  effect: CreatureAttackHitEffect,
): effect is StatBlockAttackTurnConditionEffect {
  return (
    effect.kind === "apply_condition" &&
    "expiresAt" in effect &&
    STAT_BLOCK_ATTACK_TIMED_CONDITIONS.some(
      (condition) => condition === effect.condition,
    )
  );
}

/** A Storm Giant's Thunderbolt gives two, the most any attack does. */
const MOST_TIMED_CONDITIONS = 2;

/**
 * The conditions a hit gives for a time: its last effects, after base damage
 * alone. An empty list is a hit without one; `null` is one the battle can't
 * place.
 */
export function supportedStatBlockAttackTimedConditionRiders(
  attack: SupportedCreatureAttackRollMechanics,
): readonly StatBlockAttackTimedConditionRider[];
export function supportedStatBlockAttackTimedConditionRiders(
  attack: CreatureAttackHitEffects,
): readonly StatBlockAttackTimedConditionRider[] | null;
export function supportedStatBlockAttackTimedConditionRiders(
  attack: CreatureAttackHitEffects,
): readonly StatBlockAttackTimedConditionRider[] | null {
  const effects = attack.onHit.filter(statBlockAttackHitEffectIsTimedCondition);
  if (effects.length === 0) return [];
  if (effects.length > MOST_TIMED_CONDITIONS) return null;
  const damageCount = attack.onHit.length - effects.length;
  return attack.onHit
    .slice(0, damageCount)
    .every((effect) => effect.kind === "damage")
    ? effects.map(statBlockAttackTimedConditionRider)
    : null;
}

/** The effect, of a hit or of a failed saving throw, as the attack's rider. */
export function statBlockAttackTimedConditionRider(
  effect: StatBlockAttackTimedConditionEffect,
): StatBlockAttackTimedConditionRider {
  if (effect.kind === "apply_condition_until_long_rest_save") {
    return {
      condition: effect.condition,
      expiresAt: "after_battle",
      laterSave: {
        ability: effect.ability,
        dc: difficultyClass(effect.dc),
        comes: { kind: "afterEachLongRest" },
        failureHitPointMaximumDecrease:
          effect.onFail.hitPointMaximumDecrease.expr,
      },
    };
  }
  return {
    condition: effect.condition,
    expiresAt: effect.expiresAt.kind,
    ...optionalProperty(
      "preventsHitPointRegain",
      effect.preventsHitPointRegain,
    ),
  };
}

/** The conditions the attack's hit gives for a time, if it gives any. */
export function attackTimedConditions(
  attack: SupportedAttackActionOption,
): StatBlockAttackTimedConditions | undefined {
  if (attack.kind !== "statBlockAttack") return undefined;
  const riders = attack.attack.onHit.timedConditionRiders;
  return riders === undefined
    ? undefined
    : { procedureRef: attack.procedureRef, riders };
}
