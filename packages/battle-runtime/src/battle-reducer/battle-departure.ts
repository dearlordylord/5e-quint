// What a creature takes out of the battle, whose clock stops for it
// (ASSUMPTIONS.md A183).
import type { Condition } from "@dnd/shared/types";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { ELAPSED_TIME_TICKS_PER_MINUTE } from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  battleCreatureWithActiveEffects,
  isConditionActiveEffect,
} from "../active-effect/condition-ledger.ts";
import type {
  BattleActiveEffect,
  BattleCreatureState,
} from "../battle-state-execution.ts";
import { creatureWithHitPointMaximumReduction } from "./damage-apply.ts";
import { KnockedOutConditionState } from "./knocked-out-state.ts";

/**
 * The conditions of an effect that the creature still has after the battle: a
 * Cockatrice's Petrified, an hour of Poisoned. The effect must end by time
 * alone, without Concentration, and not within a minute, because nothing
 * outside the battle ends it earlier. Unconscious and Grappled need facts that
 * only the battle holds.
 */
export function conditionsAfterBattle(
  effect: BattleActiveEffect,
): readonly Condition[] {
  if (!isConditionActiveEffect(effect) || !outlastsBattle(effect.expiresAt))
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

function outlastsBattle(expiresAt: BattleActiveEffect["expiresAt"]): boolean {
  return (
    expiresAt.kind === "untilDispelled" ||
    (expiresAt.kind === "duration" &&
      Number(expiresAt.durationTicks) > ELAPSED_TIME_TICKS_PER_MINUTE)
  );
}

/**
 * The creature once the battle no longer keeps anything running on it. It is in
 * its own form, and Hit Points that only an ended increase of its maximum held
 * (Aid) are gone.
 */
export function creatureAfterBattle(
  creature: BattleCreatureState,
): BattleCreatureState {
  const kept = creature.activeEffects.flatMap(conditionsAfterBattle);
  const ended = {
    ...creatureWithStandaloneConditions(
      battleCreatureWithActiveEffects(creature, []),
      kept,
    ),
    concentration: null,
    activeOngoingFeatureOccurrences: new Map(),
  };
  return creatureWithHitPointMaximumReduction(
    ended,
    ended.hitPointMaximumReduction,
  );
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
