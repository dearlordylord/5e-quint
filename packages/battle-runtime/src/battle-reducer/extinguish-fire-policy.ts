// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.BURNING_ON_HIT
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import { creatureIsBurning } from "./burning.ts";
import { conditionApplicationPreventedByConditionImmunity } from "./spell-condition-effects-helpers.ts";

/**
 * Whether the fire on the creature still matters to the battle: a dead one's
 * body burns on, but takes no turns.
 */
export function fireCanGoOutOn(creature: BattleCreatureState): boolean {
  return creatureIsBurning(creature) && !zeroHpLifecycleIsTerminal(creature);
}

/**
 * Whether the creature can put out the fire on itself "by giving yourself the
 * Prone condition and rolling on the ground": one that can't have the condition
 * can't, while one that is already Prone only rolls (ASSUMPTIONS A144).
 */
export function fireCanBeExtinguishedBy(
  state: BattleState,
  creature: BattleCreatureState,
): boolean {
  return (
    fireCanGoOutOn(creature) &&
    !conditionApplicationPreventedByConditionImmunity(state, creature, "prone")
  );
}
