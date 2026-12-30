import { copyInterruptCheckpointIdentity } from "./interrupt-checkpoint-identity.ts";
import { Match } from "effect";
// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.HEROIC_INSPIRATION_REROLL BATTLE.D20_TEST.FAILED_D20_TEST_ADDED_DIE BATTLE.EQUIPMENT.AMMUNITION_LIFECYCLE BATTLE.ATTACK.THROWN_WEAPON_ATTACK
import type {
  BattleAcceptedSpellTarget,
  BattleAcceptedSubjectReplayEvidence,
  BattleFill,
  BattleInterruptCheckpoint,
  BattleInterruptedProcedure,
  BattleState,
} from "../battle-state-execution.ts";
import { sameBattleSubject, type BattleSubject } from "../battle-subjects.ts";
import { optionalProperty } from "../optional-property.ts";

type SubjectContinuationPhase = Extract<
  BattleState["subjectResolutionPhase"],
  { readonly kind: "subjectContinuation" }
>;

/** Preserve only metadata owned by this exact subject. */
export function subjectContinuationPhaseFor(
  state: BattleState,
  subject: BattleSubject,
): SubjectContinuationPhase {
  const fresh: SubjectContinuationPhase = {
    kind: "subjectContinuation",
    subject,
  };
  return Match.value(state.subjectResolutionPhase).pipe(
    Match.when({ kind: "subjectSelection" }, () => fresh),
    Match.when({ kind: "subjectContinuation" }, (phase) =>
      sameBattleSubject(phase.subject, subject) ? phase : fresh,
    ),
    Match.exhaustive,
  );
}

/** Project only the accepted roll and attack witnesses owned by a phase or checkpoint. */
export function acceptedSubjectReplayEvidence(
  source: BattleAcceptedSubjectReplayEvidence,
): BattleAcceptedSubjectReplayEvidence {
  return {
    ...optionalProperty("acceptedAttack", source.acceptedAttack),
    ...optionalProperty("acceptedActSource", source.acceptedActSource),
    ...optionalProperty("acceptedEffectAction", source.acceptedEffectAction),
    ...optionalProperty("acceptedSpellTargets", source.acceptedSpellTargets),
    ...optionalProperty(
      "acceptedAttackBurstAttack",
      source.acceptedAttackBurstAttack,
    ),
    ...optionalProperty(
      "acceptedFrightenedSourceSight",
      source.acceptedFrightenedSourceSight,
    ),
    ...optionalProperty(
      "acceptedReactionRollReductions",
      source.acceptedReactionRollReductions,
    ),
    ...optionalProperty(
      "acceptedAbilityCheckSuccessWindows",
      source.acceptedAbilityCheckSuccessWindows,
    ),
    ...optionalProperty(
      "acceptedHeroicInspirationDamageReroll",
      source.acceptedHeroicInspirationDamageReroll,
    ),
    ...optionalProperty(
      "acceptedHeroicInspirationRerolls",
      source.acceptedHeroicInspirationRerolls,
    ),
    ...optionalProperty(
      "acceptedFailedSavingThrowRerolls",
      source.acceptedFailedSavingThrowRerolls,
    ),
    ...optionalProperty(
      "acceptedFailedSavingThrowSuccesses",
      source.acceptedFailedSavingThrowSuccesses,
    ),
    ...optionalProperty(
      "acceptedFailedSavingThrowReactionRerolls",
      source.acceptedFailedSavingThrowReactionRerolls,
    ),
    ...optionalProperty(
      "acceptedSavingThrowDecisions",
      source.acceptedSavingThrowDecisions,
    ),
    ...optionalProperty(
      "acceptedBardicInspirationDice",
      source.acceptedBardicInspirationDice,
    ),
    ...optionalProperty(
      "acceptedD20TestFeatureDice",
      source.acceptedD20TestFeatureDice,
    ),
    ...optionalProperty(
      "acceptedOrdinaryObjectAttackRoll",
      source.acceptedOrdinaryObjectAttackRoll,
    ),
    ...optionalProperty(
      "acceptedAttackAmmunitionSpend",
      source.acceptedAttackAmmunitionSpend,
    ),
    ...optionalProperty(
      "acceptedThrownWeaponRelease",
      source.acceptedThrownWeaponRelease,
    ),
  };
}

/**
 * Freeze the parent's accepted witnesses, and what a Reaction could take from
 * its act, before a nested subject executes.
 */
export function checkpointWithAcceptedSubjectReplayEvidence<
  Checkpoint extends BattleInterruptCheckpoint,
>(
  state: BattleState,
  frame: Checkpoint,
  act: BattleAcceptedSubjectReplayEvidence,
): Checkpoint {
  const accepted = {
    ...acceptedSubjectReplayEvidence(
      subjectContinuationPhaseFor(
        state,
        interruptedProcedureSubject(frame.continuation),
      ),
    ),
    ...optionalProperty(
      "acceptedSpellTargets",
      spellTargetsOf(frame.continuation),
    ),
    ...act,
  };
  if (Object.keys(accepted).length === 0) return frame;
  const checkpoint = {
    ...frame,
    continuation: {
      ...frame.continuation,
      ...accepted,
    },
  };
  copyInterruptCheckpointIdentity(frame, checkpoint);
  return checkpoint;
}

/** The targets that the interrupted procedure's answers name for a spell. */
function spellTargetsOf(
  procedure: BattleInterruptedProcedure,
): BattleAcceptedSubjectReplayEvidence["acceptedSpellTargets"] {
  const [first, ...others] = [
    ...("fills" in procedure ? procedure.fills : []),
    ...("resumeSpellFills" in procedure
      ? (procedure.resumeSpellFills ?? [])
      : []),
  ].flatMap(spellTargetsNamedBy);
  return first === undefined ? undefined : [first, ...others];
}

/** The targets that an answer names for a spell, with a ward's new one. */
function spellTargetsNamedBy(
  fill: BattleFill,
): readonly BattleAcceptedSpellTarget[] {
  if (fill.kind === "teleportDestination") {
    const { actorId: casterId, sourceProcedureRef } = fill.value;
    return [{ casterId, sourceProcedureRef }];
  }
  return [
    ...("spatialFacts" in fill ? (fill.spatialFacts ?? []) : []),
    ...(fill.kind === "targetingSaveInterdictionOutcome" &&
    fill.value.failedOutcome?.kind === "newTarget"
      ? fill.value.failedOutcome.spatialFacts
      : []),
  ].flatMap((fact) => {
    if (fact.kind === "spellManufacturedMetalObjectTarget") {
      const { casterId, sourceProcedureRef } = fact;
      return [{ casterId, sourceProcedureRef }];
    }
    if (fact.kind !== "spellTarget") return [];
    const { casterId, targetId, sourceProcedureRef } = fact;
    return [{ casterId, targetId, sourceProcedureRef }];
  });
}

/** Restore the owner's witnesses, never a nested subject's. */
export function stateForSubjectContinuation(
  state: BattleState,
  continuation: BattleInterruptedProcedure,
): BattleState {
  const {
    acceptedAttack: _previousAttack,
    acceptedActSource: _previousActSource,
    acceptedEffectAction: _previousEffectAction,
    acceptedSpellTargets: _previousSpellTargets,
    acceptedAttackBurstAttack: _previousAttackBurst,
    acceptedReactionRollReductions: _previousReactionRollReductions,
    acceptedAbilityCheckSuccessWindows: _previousAbilityCheckSuccessWindows,
    acceptedHeroicInspirationDamageReroll: _previousHeroicInspirationDamage,
    acceptedHeroicInspirationRerolls: _previousHeroicInspiration,
    acceptedFailedSavingThrowRerolls: _previousFailedSavingThrowRerolls,
    acceptedFailedSavingThrowSuccesses: _previousFailedSavingThrowSuccesses,
    acceptedFailedSavingThrowReactionRerolls:
      _previousFailedSavingThrowReactionRerolls,
    acceptedSavingThrowDecisions: _previousSavingThrowDecisions,
    acceptedBardicInspirationDice: _previousBardicInspirationDice,
    acceptedD20TestFeatureDice: _previousD20TestFeatureDice,
    acceptedOrdinaryObjectAttackRoll: _previousOrdinaryObjectAttack,
    acceptedAttackAmmunitionSpend: _previousAmmunition,
    acceptedThrownWeaponRelease: _previousThrow,
    acceptedFrightenedSourceSight: _previousFrightenedSight,
    ...phase
  } = subjectContinuationPhaseFor(
    state,
    interruptedProcedureSubject(continuation),
  );
  return {
    ...state,
    subjectResolutionPhase: {
      ...phase,
      ...acceptedSubjectReplayEvidence(continuation),
    },
  };
}

/** The actual subject owns checkpoint metadata, including specialized damage continuations. */
export function interruptedProcedureSubject(
  procedure: BattleInterruptedProcedure,
): BattleSubject {
  return Match.value(procedure).pipe(
    Match.when({ kind: "attackDamage" }, (value) => value.participant),
    Match.whenOr(
      { kind: "replay" },
      { kind: "resolved" },
      { kind: "afterDamageSequence" },
      { kind: "afterDamageSequenceWithPrimaryAttackFollowUp" },
      { kind: "weaponMasteryCleave" },
      { kind: "huntersPreyHordeBreaker" },
      { kind: "movement" },
      { kind: "movementThenAfterDamageSequence" },
      (value) => value.subject,
    ),
    Match.exhaustive,
  );
}
