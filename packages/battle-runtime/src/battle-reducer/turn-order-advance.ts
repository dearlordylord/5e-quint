// KERNEL-COVERAGE: runtime-owner BATTLE.COMPOSITION.TURN_BOUNDARY_EFFECT_LIFECYCLE_ORDERING
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-demiplane-transport
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DEMIPLANE_TRANSPORT

import {
  currentActing,
  initiativeOrder,
  nextInitiative,
} from "@dnd/shared-algebras/initiative-algebra";
import type {
  BattleStartTurnOccurrenceSequenceCheckpoint,
  BattleState,
} from "../battle-state-execution.ts";
import { zeroHpLifecycleIsTerminal } from "./creature-state-leaves.ts";
import { summonedCreatureIsLeaving } from "./summoned-creatures.ts";

/** A participant's turn in the Initiative order: who takes it, in which round. */
export type ParticipantTurn =
  BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"];

/**
 * The next turn End Turn starts: that of the next participant that takes
 * turns, with the turns of the dead, and of those on another plane for good,
 * passed on the way, in Initiative order.
 */
export type LivingTurnAdvance = {
  readonly tag: "living";
  readonly initiative: BattleState["initiative"];
  readonly passedTurns: readonly ParticipantTurn[];
};

/**
 * Where End Turn moves the Initiative order. A dead creature takes no turn
 * (ASSUMPTIONS.md A73): End Turn passes over each dead participant, in order,
 * to the next one still alive, and the dead keep their places. So does a
 * creature a spell sent to another plane for good. When no participant takes
 * turns, the order doesn't move and the battle waits for the table.
 */
export type EndTurnAdvance =
  | LivingTurnAdvance
  | { readonly tag: "noLivingParticipant" };

/** Whether the participant is dead. */
export function participantIsDead(
  state: BattleState,
  actorId: ParticipantTurn["actorId"],
): boolean {
  const combatant = state.combatants.get(actorId);
  return combatant !== undefined && zeroHpLifecycleIsTerminal(combatant);
}

/**
 * Whether the participant's turns pass without being taken: it is dead, a
 * spell sent it to another plane for good (ASSUMPTIONS.md A119), or a spell
 * brought it into the battle and its stay has ended.
 */
export function participantTakesNoTurns(
  state: BattleState,
  actorId: ParticipantTurn["actorId"],
): boolean {
  const combatant = state.combatants.get(actorId);
  return (
    participantIsDead(state, actorId) ||
    combatant?.onAnotherPlane === true ||
    (combatant !== undefined && summonedCreatureIsLeaving(state, combatant))
  );
}

/**
 * Where End Turn moves the Initiative order, passing over the dead and gone. A
 * creature that left the battle as its own turn ended has already moved the order
 * to the one after it.
 */
export function endTurnAdvance(
  state: BattleState,
  endingActorId: ParticipantTurn["actorId"] = currentActing(state.initiative),
): EndTurnAdvance {
  const participantCount = initiativeOrder(state.initiative).length;
  const passedTurns: ParticipantTurn[] = [];
  let initiative =
    currentActing(state.initiative) === endingActorId
      ? nextInitiative(state.initiative)
      : state.initiative;
  for (let step = 0; step < participantCount; step += 1) {
    const actorId = currentActing(initiative);
    if (!participantTakesNoTurns(state, actorId)) {
      return { tag: "living", initiative, passedTurns };
    }
    passedTurns.push({ actorId, round: initiative.round });
    initiative = nextInitiative(initiative);
  }
  return { tag: "noLivingParticipant" };
}
