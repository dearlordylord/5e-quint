import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import type {
  BattleAcceptedSubjectReplayEvidence,
  BattleState,
} from "../battle-state-execution.ts";
import { sameBattleSubject, type BattleSubject } from "../battle-subjects.ts";
import {
  creatureRetainedSpellProcedureExecution,
  creatureSpellProcedure,
} from "../creature-spell-procedure.ts";
import { ATTACK_ROLL_HOLE_ID } from "./battle-runtime-protocol.ts";

export type AttackBurstProgress = NonNullable<
  BattleAcceptedSubjectReplayEvidence["acceptedAttackBurstAttack"]
>;

/** A retained attack is owned by this exact admitted casting, even after its caster falls. */
export function attackBurstProgressIssue(
  state: Pick<BattleState, "combatants" | "currentTurnResources">,
  subject: BattleSubject,
  progress: AttackBurstProgress,
): string | null {
  if (
    (subject.tag !== "actionSpell" && subject.tag !== "bonusActionSpell") ||
    subject.actorId !== progress.actorId ||
    subject.procedureRef !== progress.sourceProcedureRef
  )
    return "The settled attack does not belong to this spell subject.";
  const sourceIssue = attackBurstSourceIssue(state, progress);
  if (sourceIssue !== null) return sourceIssue;
  const receipt = attackBurstPaidReceiptIssue(state, progress);
  return receipt ?? attackBurstAnswerIssue(state, progress);
}

function attackBurstSourceIssue(
  state: Pick<BattleState, "combatants">,
  progress: AttackBurstProgress,
): string | null {
  const actor = state.combatants.get(progress.actorId);
  const invocation =
    actor === undefined
      ? undefined
      : progress.castResourcesSpent
        ? creatureSpellProcedure(actor, progress.sourceProcedureRef)
        : creatureRetainedSpellProcedureExecution(
            actor,
            progress.sourceProcedureRef,
          );
  if (
    invocation?.procedure !== "attackBurstSaveDamage" ||
    canonicalStructuralKey(invocation.resource) !==
      canonicalStructuralKey(progress.resource)
  )
    return "The settled attack no longer has its admitted spell source and resource.";
  return null;
}

/** The hit can take its target out of the battle: a familiar at 0 Hit Points. */
const attackBurstTargetIsAccounted = (
  { combatants }: Pick<BattleState, "combatants">,
  { targetId, attackOutcome }: AttackBurstProgress,
): boolean => combatants.has(targetId) || attackOutcome?.kind === "hit";

function attackBurstAnswerIssue(
  state: Pick<BattleState, "combatants" | "currentTurnResources">,
  progress: AttackBurstProgress,
): string | null {
  if (
    !attackBurstTargetIsAccounted(state, progress) ||
    !Array.isArray(progress.fills) ||
    progress.fills.length === 0
  )
    return "The settled attack must retain its target and accepted answers.";
  if (
    !progress.fills.some(
      (fill) =>
        fill.kind === "targetChoice" && fill.value === progress.targetId,
    ) ||
    !progress.fills.some(
      (fill) =>
        fill.kind === "attackRoll" && fill.holeId === ATTACK_ROLL_HOLE_ID,
    )
  )
    return "The settled attack requires its accepted target and attack roll.";
  return (
    attackBurstDamageAnswerIssue(progress) ??
    completedAttackAnswersIssue(progress)
  );
}

function completedAttackAnswersIssue(
  progress: AttackBurstProgress,
): string | null {
  const completed = progress.completedLifecycleFillHoleIds;
  if (!Array.isArray(completed) || new Set(completed).size !== completed.length)
    return "The settled attack's completed lifecycle answers are contradictory.";
  return completed.every((id) =>
    progress.fills.some((fill) => fill.holeId === id),
  )
    ? null
    : "The settled attack cannot consume a lifecycle answer it never accepted.";
}

/** Recognize only a coherent paid attack stage; ordinary casts still use normal admission. */
export function paidAttackBurstCast(
  state: BattleState,
  subject: BattleSubject,
): AttackBurstProgress | undefined {
  const phase = state.subjectResolutionPhase;
  if (
    phase.kind !== "subjectContinuation" ||
    !sameBattleSubject(phase.subject, subject)
  )
    return undefined;
  const progress = phase.acceptedAttackBurstAttack;
  return progress?.castResourcesSpent === true &&
    attackBurstProgressIssue(state, subject, progress) === null
    ? progress
    : undefined;
}

function attackBurstPaidReceiptIssue(
  state: Pick<BattleState, "currentTurnResources">,
  progress: AttackBurstProgress,
): string | null {
  if (!progress.castResourcesSpent || progress.resource.tag !== "spellSlot")
    return null;
  return state.currentTurnResources.spellSlotUsesThisTurn.some(
    (use) => use.kind === "committed" && use.combatantId === progress.actorId,
  )
    ? null
    : "The settled attack requires its original committed Spell Slot receipt.";
}

function attackBurstDamageAnswerIssue(
  progress: AttackBurstProgress,
): string | null {
  if (progress.attackOutcome === undefined)
    return "The settled attack requires its accepted hit outcome.";
  if (progress.attackOutcome.kind !== "hit") return null;
  const acceptedDamage = progress.attackOutcome.damageRoll;
  return progress.fills.some(
    (fill) =>
      fill.kind === "rolledDice" &&
      canonicalStructuralKey(fill) === canonicalStructuralKey(acceptedDamage),
  )
    ? null
    : "The settled hit requires its accepted attack damage roll.";
}
