// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SAVING_THROW_ON_HIT
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Ghoul, "Claw": "If the target is
// a creature that isn't an Undead or elf, it is subjected to the following
// effect. Constitution Saving Throw: DC 10. Failure: The target has the
// Paralyzed condition until the end of its next turn."
import { difficultyClass } from "@dnd/shared/types";
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import type {
  StatBlockAttackSavingThrowEffect,
  StatBlockAttackSavingThrowRider,
  SupportedCreatureAttackRollMechanics,
} from "./battle-action-options.ts";
import { optionalProperty } from "./optional-property.ts";
import { lastHitRiderAfterBaseDamage } from "./statblock-attack-last-hit-rider-support.ts";
import {
  statBlockAttackHitEffectIsTimedCondition,
  statBlockAttackTimedConditionRider,
} from "./statblock-attack-timed-condition-support.ts";

type CreatureAttackHitEffect = CreatureAttackRollMechanics["onHit"][number];
type CreatureAttackHitEffects = Pick<CreatureAttackRollMechanics, "onHit">;

export function statBlockAttackHitEffectIsSavingThrow(
  effect: CreatureAttackHitEffect,
): effect is StatBlockAttackSavingThrowEffect {
  return (
    effect.kind === "target_saving_throw" &&
    statBlockAttackHitEffectIsTimedCondition(effect.onFail)
  );
}

/**
 * The saving throw a hit calls for: its last effect, after base damage alone.
 * An empty list is a hit without one; `null` is one the battle can't place.
 */
export function supportedStatBlockAttackSavingThrowRiders(
  attack: SupportedCreatureAttackRollMechanics,
): readonly StatBlockAttackSavingThrowRider[];
export function supportedStatBlockAttackSavingThrowRiders(
  attack: CreatureAttackHitEffects,
): readonly StatBlockAttackSavingThrowRider[] | null;
export function supportedStatBlockAttackSavingThrowRiders(
  attack: CreatureAttackHitEffects,
): readonly StatBlockAttackSavingThrowRider[] | null {
  return (
    lastHitRiderAfterBaseDamage(
      attack.onHit,
      "target_saving_throw",
      statBlockAttackHitEffectIsSavingThrow,
    )?.map(statBlockAttackSavingThrowRider) ?? null
  );
}

function statBlockAttackSavingThrowRider(
  effect: StatBlockAttackSavingThrowEffect,
): StatBlockAttackSavingThrowRider {
  return {
    ability: effect.ability,
    dc: difficultyClass(effect.dc),
    ...optionalProperty(
      "unaffectedCreatureTypes",
      effect.unaffectedCreatureTypes,
    ),
    ...optionalProperty("elvesAreUnaffected", effect.elvesAreUnaffected),
    onFailure: statBlockAttackTimedConditionRider(effect.onFail),
  };
}
