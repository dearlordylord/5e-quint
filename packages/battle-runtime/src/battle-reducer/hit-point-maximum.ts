// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-failed-save-hit-point-maximum-decrease
// KERNEL-COVERAGE: runtime-owner BATTLE.HIT_POINTS.MAXIMUM_DECREASE
import { Hp } from "@dnd/shared/types";
import type {
  BattleActiveEffect,
  BattleCreatureState,
} from "../battle-state-execution.ts";
import { combinedSpellEffects } from "./combining-spell-effects.ts";

type HitPointMaximumIncreaseEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "hitPointMaximumIncrease" }
>;

/**
 * The creature's Hit Point maximum: its maximum at the battle's start, plus
 * the increases that apply, less what this battle reduced it by, never below
 * 0 ("A creature dies if its Hit Point maximum reaches 0").
 */
export function effectiveHitPointMaximum(combatant: BattleCreatureState): Hp {
  return Hp(
    Math.max(
      0,
      Number(combatant.maxHp) +
        appliedHitPointMaximumIncreaseAmount(combatant.activeEffects) -
        Number(combatant.hitPointMaximumReduction),
    ),
  );
}

export function combatantHalfHitPointMaximum(
  combatant: BattleCreatureState,
): number {
  return Math.floor(Number(effectiveHitPointMaximum(combatant)) / 2);
}

/** "A creature is Bloodied while it has half its Hit Points or fewer remaining." */
export function combatantIsBloodied(combatant: BattleCreatureState): boolean {
  return Number(combatant.hp) <= combatantHalfHitPointMaximum(combatant);
}

/** Whether the creature doesn't have all its Hit Points. */
export function combatantIsMissingHitPoints(
  combatant: BattleCreatureState,
): boolean {
  return Number(combatant.hp) < Number(effectiveHitPointMaximum(combatant));
}

/**
 * What the creature's hit point maximum increases add: of the castings of one
 * spell, only the largest increase applies ("Combining Spell Effects"), so
 * two casters' Aid add one increase. Increases from different spells add up.
 */
export function appliedHitPointMaximumIncreaseAmount(
  effects: readonly BattleActiveEffect[],
): number {
  return combinedSpellEffects(
    effects.filter(isHitPointMaximumIncreaseEffect),
    hitPointMaximumIncreaseAmount,
  ).reduce((total, effect) => total + hitPointMaximumIncreaseAmount(effect), 0);
}

function isHitPointMaximumIncreaseEffect(
  effect: BattleActiveEffect,
): effect is HitPointMaximumIncreaseEffect {
  return effect.kind === "hitPointMaximumIncrease";
}

export function hitPointMaximumIncreaseAmount(
  effect: HitPointMaximumIncreaseEffect,
): number {
  return Math.max(0, Math.floor(effect.amount));
}
