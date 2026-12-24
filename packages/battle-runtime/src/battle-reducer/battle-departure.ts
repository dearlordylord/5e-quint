// What a creature takes out of the battle, whose clock stops for it
// (ASSUMPTIONS.md A183).
import type { Condition } from "@dnd/shared/types";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  battleCreatureWithActiveEffects,
  isConditionActiveEffect,
} from "../active-effect/condition-ledger.ts";
import type {
  BattleActiveEffect,
  BattleCreatureState,
} from "../battle-state-execution.ts";
import { creatureWithinHitPointMaximum } from "./damage-apply.ts";
import { KnockedOutConditionState } from "./knocked-out-state.ts";
import { creatureWithoutMonsterHolds } from "./monster-holds.ts";

/**
 * The conditions of an effect that the creature still has after the battle:
 * those without a set end that nothing but a rule outside the battle ends. One
 * with a time limit would never end on a Character Sheet, which has no clock,
 * and Unconscious and Grappled need facts that only the battle holds.
 */
export function conditionsAfterBattle(
  effect: BattleActiveEffect,
): readonly Condition[] {
  if (
    !isConditionActiveEffect(effect) ||
    effect.expiresAt.kind !== "untilDispelled"
  )
    return [];
  const [first] = effect.conditions;
  const conditions: readonly Condition[] =
    effect.end.kind === "expiry"
      ? effect.conditions
      : effect.end.kind === "dependentConditionEndsOnDamage" &&
          first !== undefined
        ? [first]
        : [];
  return conditions.filter(
    (condition) => condition !== "unconscious" && condition !== "grappled",
  );
}

/**
 * The creature once the battle no longer keeps anything running on it. It is in
 * its own form, it can breathe again if a monster covered it, and Hit Points
 * that only an ended increase of its maximum held (Aid) are gone.
 */
export function creatureAfterBattle(
  creature: BattleCreatureState,
): BattleCreatureState {
  const kept = creature.activeEffects.flatMap(conditionsAfterBattle);
  return creatureWithinHitPointMaximum({
    ...creatureWithStandaloneConditions(
      battleCreatureWithActiveEffects(
        creatureWithoutMonsterHolds(creature),
        [],
      ),
      kept,
    ),
    concentration: null,
    activeOngoingFeatureOccurrences: new Map(),
  });
}

function creatureWithStandaloneConditions(
  creature: BattleCreatureState,
  conditions: readonly Condition[],
): BattleCreatureState {
  const standaloneConditions = conditions.reduce(
    applyCondition,
    creature.standaloneConditions,
  );
  return creature.positiveHpUnconscious === null
    ? { ...creature, standaloneConditions }
    : {
        ...creature,
        standaloneConditions: KnockedOutConditionState(standaloneConditions),
      };
}
