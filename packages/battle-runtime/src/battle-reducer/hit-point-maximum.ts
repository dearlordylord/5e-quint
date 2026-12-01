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

export function effectiveHitPointMaximum(combatant: BattleCreatureState): Hp {
  return Hp(
    Number(combatant.maxHp) +
      appliedHitPointMaximumIncreaseAmount(combatant.activeEffects),
  );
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
