import { creatureWithoutAttunement } from "../attunement-end.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.REVIVE_DEAD_CREATURE
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-revive-dead-creature
//
// When each dead creature died, and whether that was within a time of now.
import {
  currentActing,
  initiativeOrder,
} from "@dnd/shared-algebras/initiative-algebra";
import type { ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import type {
  BattleCreatureDeathTime,
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import { currentTurnAnchor } from "./spell-casting-turn.ts";

type DeathTurn = Extract<BattleCreatureDeathTime, { readonly kind: "onTurn" }>;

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
 * once the procedure that killed it completes, and before the turn moves on,
 * instead of by each of them.
 */
export function battleStateWithRecordedDeaths(state: BattleState): BattleState {
  const unrecorded = [...state.combatants].filter(
    ([, creature]) =>
      creature.deathTime === null && zeroHpLifecycleIsTerminal(creature),
  );
  if (unrecorded.length === 0) return state;
  const deathTime = {
    kind: "onTurn",
    ...currentTurnAnchor(state),
    initiative: state.initiative.stillToAct[0].initiative,
  } as const;
  const combatants = new Map(state.combatants);
  for (const [combatantId, creature] of unrecorded) {
    combatants.set(
      combatantId,
      creatureWithoutAttunement({ ...creature, deathTime }),
    );
  }
  return { ...state, combatants };
}

/** Attunement ends even while the procedure that killed its owner awaits a Reaction. */
export function battleStateWithoutTerminalAttunementBenefits(
  state: BattleState,
): BattleState {
  let combatants: Map<CombatantId, BattleCreatureState> | undefined;
  for (const [id, creature] of state.combatants) {
    if (!zeroHpLifecycleIsTerminal(creature)) continue;
    const ended = creatureWithoutAttunement(creature);
    if (ended === creature) continue;
    combatants ??= new Map(state.combatants);
    combatants.set(id, ended);
  }
  return combatants === undefined ? state : { ...state, combatants };
}

/**
 * Whether the creature is dead and died within this time. A creature that was
 * dead when it entered the battle isn't: the battle doesn't know when it died
 * (ASSUMPTIONS.md A126).
 */
export function creatureDiedWithin(
  state: BattleState,
  creature: BattleCreatureState,
  time: ElapsedTimeTicks,
): boolean {
  return (
    zeroHpLifecycleIsTerminal(creature) &&
    creature.deathTime?.kind === "onTurn" &&
    turnIsWithin(state, creature.deathTime, time)
  );
}

/**
 * The death time once these creatures leave the battle. If the creature whose
 * turn it was is one of them, its place among the creatures with its score
 * passes to the nearest creature ahead of it that stays.
 */
export function deathTimeAfterRemoval(
  deathTime: BattleCreatureDeathTime | null,
  { initiative }: BattleState,
  removedIds: ReadonlySet<CombatantId>,
): BattleCreatureDeathTime | null {
  if (deathTime?.kind !== "onTurn" || deathTime.actorId === null)
    return deathTime;
  if (!removedIds.has(deathTime.actorId)) return deathTime;
  const order = initiativeOrder(initiative);
  const actorId =
    order
      .slice(0, order.indexOf(deathTime.actorId))
      .filter((id) => !removedIds.has(id))
      .at(-1) ?? null;
  return { ...deathTime, actorId };
}

/**
 * Whether the current turn is at most this many rounds after that turn. In the
 * last of those rounds the time runs out once that turn's place in the
 * Initiative order has passed, so the same turn itself still counts.
 */
function turnIsWithin(
  { initiative }: BattleState,
  turn: DeathTurn,
  time: ElapsedTimeTicks,
): boolean {
  const elapsedRounds = Number(initiative.round) - Number(turn.round);
  if (elapsedRounds !== Number(time)) return elapsedRounds < Number(time);
  const score = initiative.stillToAct[0].initiative;
  if (score !== turn.initiative) return score > turn.initiative;
  if (turn.actorId === null) return false;
  const order = initiativeOrder(initiative);
  return (
    order.indexOf(currentActing(initiative)) <= order.indexOf(turn.actorId)
  );
}
