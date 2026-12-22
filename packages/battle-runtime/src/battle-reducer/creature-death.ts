// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.REVIVE_DEAD_CREATURE
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-revive-dead-creature
//
// When each dead creature died, and whether that was within a time of now.
import {
  currentActing,
  initiativeOrder,
} from "@dnd/shared-algebras/initiative-algebra";
import type { ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { BattleTurnAnchor } from "../active-effect/types.ts";
import type {
  BattleCreatureDeathTime,
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import { currentTurnAnchor } from "./spell-casting-turn.ts";

/**
 * The death time of a creature entering the battle: a creature already dead
 * died at a time the battle doesn't know.
 */
export function deathTimeOnEntry(
  creature: Pick<BattleCreatureState, "hp" | "zeroHpLifecycle">,
): BattleCreatureDeathTime | null {
  return zeroHpLifecycleIsTerminal(creature) ? { kind: "beforeBattle" } : null;
}

/**
 * The battle with the current turn recorded as the death time of each creature
 * that is dead and has none yet. A creature dies in many ways (damage, a third
 * failed Death Saving Throw, a Hit Point maximum of 0), so the time is recorded
 * once the procedure that killed it completes instead of by each of them.
 */
export function battleStateWithRecordedDeaths(state: BattleState): BattleState {
  const unrecorded = [...state.combatants].filter(
    ([, creature]) =>
      creature.deathTime === null && zeroHpLifecycleIsTerminal(creature),
  );
  if (unrecorded.length === 0) return state;
  const deathTime = { kind: "onTurn", turn: currentTurnAnchor(state) } as const;
  const combatants = new Map(state.combatants);
  for (const [combatantId, creature] of unrecorded) {
    combatants.set(combatantId, { ...creature, deathTime });
  }
  return { ...state, combatants };
}

/**
 * Whether the creature is dead and died within this time. A creature that was
 * dead when it entered the battle isn't: the battle doesn't know when it died
 * (ASSUMPTIONS.md A112).
 */
export function creatureDiedWithin(
  state: BattleState,
  creature: BattleCreatureState,
  time: ElapsedTimeTicks,
): boolean {
  return (
    zeroHpLifecycleIsTerminal(creature) &&
    creature.deathTime?.kind === "onTurn" &&
    turnIsWithin(state, creature.deathTime.turn, time)
  );
}

/**
 * Whether the current turn is at most this many rounds after that turn. In the
 * last of those rounds the time runs out once that turn's place in the
 * Initiative order has passed, so the same turn itself still counts.
 */
function turnIsWithin(
  { initiative }: BattleState,
  turn: BattleTurnAnchor,
  time: ElapsedTimeTicks,
): boolean {
  const elapsedRounds = Number(initiative.round) - Number(turn.round);
  if (elapsedRounds !== Number(time)) return elapsedRounds < Number(time);
  const order = initiativeOrder(initiative);
  return (
    order.indexOf(currentActing(initiative)) <= order.indexOf(turn.actorId)
  );
}
