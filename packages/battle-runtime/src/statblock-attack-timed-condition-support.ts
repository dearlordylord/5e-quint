// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.TIMED_CONDITION_ON_HIT
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Bone Devil, "Infernal Sting":
// "the target has the Poisoned condition until the start of the devil's next
// turn. While Poisoned, the target can't regain Hit Points."
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import {
  STAT_BLOCK_ATTACK_TIMED_CONDITIONS,
  type StatBlockAttackTimedConditionEffect,
  type StatBlockAttackTimedConditionRider,
  type SupportedAttackActionOption,
  type SupportedCreatureAttackRollMechanics,
} from "./battle-action-options.ts";
import type { BattleStatBlockProcedureExecutionRef } from "./identity.ts";
import { optionalProperty } from "./optional-property.ts";

type CreatureAttackHitEffect = CreatureAttackRollMechanics["onHit"][number];
type CreatureAttackHitEffects = Pick<CreatureAttackRollMechanics, "onHit">;

/** The timed conditions a hit gives, and the attack that gives them. */
export type StatBlockAttackTimedConditions = {
  readonly procedureRef: BattleStatBlockProcedureExecutionRef;
  readonly riders: ReadonlyNonEmptyArray<StatBlockAttackTimedConditionRider>;
};

export function statBlockAttackHitEffectIsTimedCondition(
  effect: CreatureAttackHitEffect,
): effect is StatBlockAttackTimedConditionEffect {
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
 * The conditions a hit gives until a turn: its last effects, after base damage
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

function statBlockAttackTimedConditionRider(
  effect: StatBlockAttackTimedConditionEffect,
): StatBlockAttackTimedConditionRider {
  return {
    condition: effect.condition,
    expiresAt: effect.expiresAt.kind,
    ...optionalProperty(
      "preventsHitPointRegain",
      effect.preventsHitPointRegain,
    ),
  };
}

/** The conditions the attack's hit gives until a turn, if it gives any. */
export function attackTimedConditions(
  attack: SupportedAttackActionOption,
): StatBlockAttackTimedConditions | undefined {
  if (attack.kind !== "statBlockAttack") return undefined;
  const riders = attack.attack.onHit.timedConditionRiders;
  return riders === undefined
    ? undefined
    : { procedureRef: attack.procedureRef, riders };
}
