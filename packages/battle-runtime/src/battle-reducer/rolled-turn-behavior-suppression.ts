// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ROLLED_TURN_BEHAVIOR
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-confusion
import { Match } from "effect";

import type { BattleState } from "../battle-state-execution.ts";
import { sameBattleSubject, type BattleSubject } from "../battle-subjects.ts";
import { subjectSuppressedByCompelledHalt } from "./compelled-behavior-halt.ts";
import { battleSubjectActorId } from "./creature-state-execution.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import {
  currentRolledTurnBehavior,
  rolledTurnBehaviorLabel,
} from "./rolled-turn-behavior.ts";

/**
 * Why the current actor's roll for its turn rules a subject out, or null. A
 * subject that Battle is already partway through goes on: the attack a roll
 * allows is spent before its Reactions are settled.
 */
export function rolledTurnBehaviorSuppressionIssue(
  state: BattleState,
  subject: BattleSubject,
): string | null {
  const rolled = currentRolledTurnBehavior(state);
  if (
    rolled === null ||
    battleSubjectActorId(subject) !== currentActorId(state) ||
    subjectIsBeingContinued(state, subject)
  ) {
    return null;
  }
  const allowed = Match.value(rolled.behavior.kind).pipe(
    Match.when("creatureChooses", () => true),
    Match.when("noMovementOrAction", () => !subjectMovesOrActs(subject)),
    Match.when(
      "moveInRolledDirection",
      () => !subjectMovesOrActs(subject) || subjectOnlyMoves(subject),
    ),
    Match.when(
      "oneMeleeAttackAgainstRandomCreature",
      () =>
        !subjectMovesOrActs(subject) ||
        subjectBelongsToOnlyAttack(state, subject),
    ),
    Match.exhaustive,
  );
  return allowed
    ? null
    : `The creature rolled to ${rolledTurnBehaviorLabel(rolled.behavior)} this turn.`;
}

function subjectIsBeingContinued(
  state: BattleState,
  subject: BattleSubject,
): boolean {
  const phase = state.subjectResolutionPhase;
  return (
    phase.kind === "subjectContinuation" &&
    sameBattleSubject(phase.subject, subject)
  );
}

/**
 * Whether a subject is a move or takes an action. The Halt command empties the
 * turn's actions instead of ruling out the commands that spend one, so its own
 * table leaves those out.
 */
function subjectMovesOrActs(subject: BattleSubject): boolean {
  return (
    subjectSuppressedByCompelledHalt(subject) ||
    subjectSpendsTurnAction(subject)
  );
}

function subjectSpendsTurnAction(subject: BattleSubject): boolean {
  return (
    subject.tag === "runtimeCommand" &&
    (subject.command === "startSpellCasting" ||
      subject.command === "continueSpellCasting" ||
      subject.command === "movableZoneReposition" ||
      subject.command === "movableZoneRam" ||
      subject.command === "grantedAreaSaveDamageAction" ||
      subject.command === "directionalPersistentAreaDirectionChange")
  );
}

function subjectOnlyMoves(subject: BattleSubject): boolean {
  return (
    subject.tag === "runtimeCommand" &&
    (subject.command === "move" ||
      subject.command === "standFromProne" ||
      subject.command === "fixedCostMovementReplacement")
  );
}

/** The turn's one attack, or the weapon change that same attack gives. */
function subjectBelongsToOnlyAttack(
  state: BattleState,
  subject: BattleSubject,
): boolean {
  if (subject.tag === "runtimeCommand") {
    return subject.command === "changeWeaponAfterAttack";
  }
  return (
    subject.tag === "action" &&
    subject.action === "attack" &&
    !state.currentTurnResources.actionTakenThisTurn
  );
}
