// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.owned-consumable-effects
import type { Ability } from "@dnd/surface/surface/types";
import type { BattleCreatureState } from "../battle-state-execution.ts";

function activeAbilityScoreFloors(
  creature: Pick<BattleCreatureState, "activeEffects">,
  ability: Ability,
): readonly number[] {
  return creature.activeEffects.flatMap((effect) =>
    effect.kind === "abilityScoreFloor" && effect.ability === ability
      ? [Number(effect.score)]
      : [],
  );
}

/** Whether an effect on the creature would raise a low score in the ability. */
export function creatureHasAbilityScoreFloor(
  creature: Pick<BattleCreatureState, "activeEffects">,
  ability: Ability,
): boolean {
  return activeAbilityScoreFloors(creature, ability).length > 0;
}

/**
 * A creature's score in one ability with the effects on it. SRD 5.2.1
 * magic-items.md, "Potion of Giant Strength": "The potion has no effect on you
 * if your Strength is equal to or greater than that score." So the highest
 * score counts.
 */
export function abilityScoreWithActiveFloors(
  creature: Pick<BattleCreatureState, "activeEffects">,
  ability: Ability,
  score: number,
): number {
  return Math.max(score, ...activeAbilityScoreFloors(creature, ability));
}
