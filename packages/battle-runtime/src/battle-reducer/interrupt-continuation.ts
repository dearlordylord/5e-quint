import {
  continueWithObjectOutcomes,
  stateWithCurrentInterruptFrame,
} from "./retained-object-outcomes.ts";
import { attackLimit } from "../statblock-attack-limit-support.ts";
import { attackTimedConditions } from "../statblock-attack-timed-condition-support.ts";
import { attackGrantForHostSubject } from "./statblock-attacks.ts";
import {
  stateAfterVexDamage,
  stateAfterVexWeaponDamage,
} from "./weapon-mastery-uses.ts";
import {
  nonEmptyArrayProperty,
  optionalProperty,
} from "../optional-property.ts";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  belongsToMarkedSecondaryDamage,
  deferredMarkedDamageAnswerOffset,
  settleAttributedAttackDamage,
} from "./marked-secondary-damage.ts";
import {
  resolveDamageRelationshipApplication,
  damageRelationshipFillBelongsToEvent,
} from "./damage-relationship-decisions.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import {
  stateForSubjectContinuation,
  acceptedSubjectReplayEvidence,
  subjectContinuationPhaseFor,
} from "./subject-continuation-phase.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.INTERRUPT_STACK_RESUME_REPLAY
import { Match } from "effect";
import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import { sameBattleSubject, type BattleSubject } from "../battle-subjects.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import type {
  BattleAfterDamageEvent,
  BattleAttackDamageContinuationConcentrationFrame,
  BattleAttackDamageContinuationRepeatSaveFrame,
  BattleAttackDamageContinuationCunningStrikeFrame,
  BattleAttackDamageContinuationWithoutConcentration,
  BattleConcentrationSavingThrowHole,
  BattleCunningStrikeContinuationFill,
  BattleFill,
  BattleHandledInterruptOccurrence,
  BattleInterruptedProcedure,
  BattleInterruptFrame,
  BattleResolutionResult,
  BattleState,
  BattleTargetSpatialFact,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import { DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY } from "../battle-state-execution.ts";
import type { BattleAttackExecution } from "./attack-resolvers.ts";
import {
  battleFillPrefixAccumulated,
  battleKeptAnswersWithSubmitted,
} from "./battle-fill-equality.ts";
import { currentInterruptFrame, snapshotBattle } from "./battle-snapshot.ts";
import {
  battleMovementCanStillBeMade,
  movementOwesTravelledFeet,
  walkedMovementCostFeet,
  wholeMovementCostNowFeet,
} from "./battle-movement.ts";
import {
  attackDamageEventAmountForTarget,
  attackDamageEventTakenByTarget,
  attackDamageEventHitPointMaximumDecrease,
  battleAttackHostParticipantId,
} from "./attack-damage-events.ts";
import {
  applyAttackDamageAmount,
  type AttackDamageApplication,
  attackHitPointDamageApplication,
  finishAttackDamageApplication,
  concentrationSavingThrowHole,
  damageLifecycleConcentrationSavingThrowHoles,
  resolveSaveGatedConditionDamageRepeatSave,
} from "./damage-apply.ts";
import {
  cunningStrikeFailedSave,
  resolveCunningStrikeAfterAttackDamage,
} from "./cunning-strike.ts";
import {
  attackDamageContinuationConcentrationFrame,
  attackDamageContinuationRepeatSaveFrame,
  openAfterDamageSequenceInterruptWindow,
  maybeOpenSaveFailedAtPrimaryAttackDamageWindow,
  type SaveFailedAtDamage,
  openPrimaryAttackAfterDamageSequenceInterruptWindow,
  resumeMarkedSecondaryAfterPrimary,
} from "./interrupt-execution.ts";
import {
  asksOfPausedWalk,
  resolveMoveAfterMovement,
  resolveMoveCutShort,
  stateAfterCanceledMovement,
} from "./movement-procedures.ts";
import { afterWalkOf } from "./after-walk.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { halfCurrentSpeedMovementBudget } from "./movement-speed.ts";
import type { MoveDamageRoute } from "../move-damage-deployment.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { distanceAfterPushField } from "./distance-after-push.ts";
import { reactionSpellTargetFactsForAfterDamage } from "./reaction-triggered-spells.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";
import {
  ReplayContinuationExecution,
  resolveReplayContinuation,
  resolveReplayContinuationFromState,
} from "./replay-continuation.ts";
import { mergeObjectOutcomeResult } from "./object-outcome-accumulation.ts";
import { saveGatedConditionDamageOccurrenceKeyForAttackResume } from "./staged-condition-repeat-save.ts";

type MovementContinuation = Extract<
  BattleInterruptedProcedure,
  { readonly kind: "movement" }
>;

export function resumeInterruptedProcedure(
  stateBeforeResume: BattleState,
  continuation: Exclude<
    BattleInterruptedProcedure,
    {
      readonly kind: "replay" | "movement" | "movementThenAfterDamageSequence";
    }
  >,
  handledInterruptTrigger: BattleInterruptTrigger,
  attackExecution: BattleAttackExecution,
): BattleResolutionResult {
  const state = stateForSubjectContinuation(stateBeforeResume, continuation);
  if (continuation.kind === "resolved") {
    return mergeObjectOutcomeResult(
      {
        tag: "resolved",
        state,
        snapshot: snapshotBattle(state),
        ...(continuation.completion?.kind === "returnToInvocation"
          ? {
              completion: {
                kind: "returnToInvocation" as const,
                subject: continuation.subject,
              },
            }
          : {}),
      },
      continuation.objectOutcomes,
    );
  }
  const handledBeforeNextDamage =
    handledInterruptTrigger === "afterDamage"
      ? undefined
      : handledInterruptTrigger;
  if (continuation.kind === "afterDamageSequence") {
    return openAfterDamageSequenceInterruptWindow({
      state,
      subject: continuation.subject,
      ...optionalProperty("completion", continuation.completion),
      ...optionalProperty("resumeSpellFills", continuation.resumeSpellFills),
      ...optionalProperty(
        "resumeGlyphStoredSpellReleaseReplay",
        continuation.resumeGlyphStoredSpellReleaseReplay,
      ),
      events: continuation.events,
      ...optionalProperty(
        "deferredMarkedSecondary",
        continuation.deferredMarkedSecondary,
      ),
      ...optionalProperty(
        "shovePushesBeforeDamage",
        continuation.shovePushesBeforeDamage,
      ),
      objectDamages: continuation.objectDamages,
      objectIgnitions: continuation.objectIgnitions,
      droppedObjects: continuation.droppedObjects,
      handledInterruptTrigger: handledBeforeNextDamage,
    });
  }
  if (continuation.kind === "afterDamageSequenceWithPrimaryAttackFollowUp") {
    return openPrimaryAttackAfterDamageSequenceInterruptWindow({
      state,
      subject: continuation.subject,
      firstTargetId: continuation.firstTargetId,
      attack: continuation.attack,
      fills: continuation.fills,
      ...optionalProperty(
        "hordeBreakerDamage",
        continuation.hordeBreakerDamage,
      ),
      ...optionalProperty(
        "shovePushesBeforeDamage",
        continuation.shovePushesBeforeDamage,
      ),
      events: continuation.events,
      ...optionalProperty(
        "deferredMarkedSecondary",
        continuation.deferredMarkedSecondary,
      ),
      objectDamages: continuation.objectDamages,
      objectIgnitions: continuation.objectIgnitions,
      droppedObjects: continuation.droppedObjects,
      handledInterruptTrigger: handledBeforeNextDamage,
      attackExecution,
      ...optionalProperty(
        "hitUsesAfterDamage",
        continuation.hitUsesAfterDamage,
      ),
    });
  }
  if (continuation.kind === "weaponMasteryCleave") {
    return attackExecution.resolvers.resolveWeaponMasteryCleaveContinuation({
      battleObserverSenses: attackExecution.battleObserverSenses,
      ...optionalProperty(
        "primaryHitAfterHordeBreaker",
        continuation.primaryHitAfterHordeBreaker,
      ),
      state,
      subject: continuation.subject,
      firstTargetId: continuation.firstTargetId,
      attack: continuation.attack,
      fills: continuation.fills,
      ...optionalProperty(
        "hitUsesAfterDamage",
        continuation.hitUsesAfterDamage,
      ),
      handledInterruptTrigger: handledBeforeNextDamage,
    });
  }
  if (continuation.kind === "huntersPreyHordeBreaker") {
    return attackExecution.resolvers.resolveHuntersPreyHordeBreakerContinuation(
      {
        battleObserverSenses: attackExecution.battleObserverSenses,
        state,
        subject: continuation.subject,
        firstTargetId: continuation.firstTargetId,
        attack: continuation.attack,
        fills: continuation.fills,
        ...optionalProperty(
          "hitUsesAfterDamage",
          continuation.hitUsesAfterDamage,
        ),
        handledInterruptTrigger: handledBeforeNextDamage,
      },
    );
  }
  if (continuation.kind === "attackDamage") {
    return resumeAttackDamageInterruptedProcedure({
      state,
      continuation,
      handledInterruptTrigger,
      attackExecution,
    });
  }

  continuation satisfies never;
  throw new Error("Unhandled interrupted procedure variant.");
}

export function markedExtraAttackPaymentMatches(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    { readonly tag: "bonusAction" | "attackActionOffHandAttack" }
  >,
): boolean {
  const actor = state.combatants.get(subject.actorId);
  return (
    subject.actorId === currentActorId(state) &&
    actor?.origin.kind === "character" &&
    extraAttackPaymentMatches(state, subject, actor.origin)
  );
}

/**
 * A Bonus Action attack is paid with the Bonus Action, and Nick's extra attack
 * with the turn's one Light extra attack; each names its own attack.
 */
function extraAttackPaymentMatches(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    { readonly tag: "bonusAction" | "attackActionOffHandAttack" }
  >,
  origin: CharacterBattleCreatureState["origin"],
): boolean {
  const resources = state.currentTurnResources;
  if (subject.tag === "attackActionOffHandAttack")
    return (
      resources.lightWeaponAttackMade?.extraAttackMade === true &&
      subject.procedureRef === offHandAttackProcedureRef(origin)
    );
  if (resources.currentHasBonusAction) return false;
  if (subject.action === "offHandAttack")
    return subject.procedureRef === offHandAttackProcedureRef(origin);
  return (
    subject.action === "martialArtsUnarmedStrike" &&
    subject.procedureRef === origin.unarmedStrike.procedureRef
  );
}

function offHandAttackProcedureRef(
  origin: CharacterBattleCreatureState["origin"],
): BattleProcedureExecutionRef | undefined {
  return origin.offHandAttack?.procedureRef;
}

export function supportsMarkedAttackDamageContinuation(
  state: BattleState,
  continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "attackDamage" }
  >,
): boolean {
  const primary = continuation.continuation;
  const participant = continuation.participant;
  if (
    primary.kind !== "primaryAttackDamage" ||
    (primary.attack.kind !== "weapon" &&
      primary.attack.kind !== "unarmedStrike")
  )
    return false;
  if (
    participant.tag === "bonusAction" ||
    participant.tag === "attackActionOffHandAttack"
  )
    return markedExtraAttackPaymentMatches(state, participant);
  return participant.tag === "action" && participant.action === "attack";
}

function resumeAttackDamageInterruptedProcedure(input: {
  readonly damageConsequenceFills?: readonly BattleFill[];
  readonly state: BattleState;
  readonly continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "attackDamage" }
  >;
  readonly handledInterruptTrigger: BattleInterruptTrigger;
  readonly attackExecution: BattleAttackExecution;
}): BattleResolutionResult {
  const { state, continuation, handledInterruptTrigger } = input;
  const damageTaken = attackDamageContinuationTaken(state, continuation);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (damageTaken === null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      state,
      "invalidFill",
      "Attack damage target is no longer available.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const concentrationPending = attackDamageContinuationConcentrationHole(
    state,
    continuation,
  );
  if (concentrationPending !== null) {
    const pendingState = {
      ...state,
      interruptStack: [
        ...state.interruptStack,
        attackDamageContinuationConcentrationFrame(
          continuation,
          handledInterruptTrigger,
        ),
      ],
    };
    return needsHolesResult(
      pendingState,
      continuation.participant,
      [concentrationPending],
      DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY,
    );
  }
  const continuationConcentrationSavingThrows =
    attackDamageContinuationConcentrationFills(continuation);
  const damageRepeatSave = attackDamageContinuationRepeatSaveResolution(
    state,
    continuation,
    damageTaken.damageAmount,
  );
  if (damageRepeatSave.tag === "invalid") {
    return invalidResult(state, "invalidFill", damageRepeatSave.message);
  }
  if (damageRepeatSave.tag === "needsHoles") {
    const pendingState = {
      ...state,
      interruptStack: [
        ...state.interruptStack,
        attackDamageContinuationRepeatSaveFrame(
          continuation,
          handledInterruptTrigger,
        ),
      ],
    };
    return needsHolesResult(
      pendingState,
      continuation.participant,
      damageRepeatSave.missingHoles,
      DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY,
    );
  }
  const application = {
    state,
    attackerId: attackDamageInterruptionParticipantId(continuation),
    targetId: continuation.target.combatantId,
    ...damageTaken,
    deathFailuresAtZeroHp: attackDamageDeathFailuresAtZeroHp(continuation),
    ...attackDamageContinuationHitRiders(state, continuation),
    damageDisposition: continuation.continuation.damageDisposition,
    attackDamageRiders: continuation.continuation.attackDamageRiders,
    saveGatedConditionDamageRepeatSave: damageRepeatSave.context,
    weaponDamageDiceRollChoice:
      continuation.continuation.weaponDamageDiceRollChoice,
    concentrationSavingThrow: attackDamageContinuationTargetConcentrationFill(
      state,
      continuation,
    ),
    linkedDefenseResistanceDamageShareConcentrationSavingThrows:
      continuationConcentrationSavingThrows,
    spatialFacts: attackDamageContinuationTargetSpatialFacts(continuation),
  };
  return settleResumedAttackDamage(input, application);
}

function settleUnmarkedResumedAttackDamage(
  application: Parameters<typeof applyAttackDamageAmount>[0],
  event: Parameters<
    typeof resolveDamageRelationshipApplication
  >[0]["damageEventHoleId"],
  fills: readonly BattleFill[],
): ReturnType<typeof settleAttributedAttackDamage> {
  const damage = attackHitPointDamageApplication(application);
  if (damage === undefined)
    return {
      tag: "invalid",
      message: "The damaged attack target has left the Battle.",
    };
  const related = resolveDamageRelationshipApplication({
    application: damage,
    damageEventHoleId: event,
    fills,
  });
  return related.tag === "ok"
    ? {
        tag: "settled",
        state: finishAttackDamageApplication(application, related.state),
        consumed: 0,
        consumedRelationships: related.consumedFills,
      }
    : related;
}

function resumedDamageConsequenceAnswers(
  input: Parameters<typeof resumeAttackDamageInterruptedProcedure>[0],
) {
  const pending = input.continuation.continuation.damageRelationships;
  const event =
    pending?.damageEventHoleId ??
    holeId("battle:resumed-primary-attack-damage");
  const fills =
    input.damageConsequenceFills ??
    (pending?.fills ?? []).filter(
      (fill) =>
        belongsToMarkedSecondaryDamage(fill) ||
        damageRelationshipFillBelongsToEvent(fill, event),
    );
  return { event, fills };
}

function settleResumedAttackDamage(
  input: Parameters<typeof resumeAttackDamageInterruptedProcedure>[0],
  application: Parameters<typeof applyAttackDamageAmount>[0],
): BattleResolutionResult {
  const { state, continuation, handledInterruptTrigger, attackExecution } =
    input;
  const { damageAmount } = application;
  const supportsMarkedDamage = supportsMarkedAttackDamageContinuation(
    state,
    continuation,
  );
  const { event, fills } = resumedDamageConsequenceAnswers(input);
  const damage = supportsMarkedDamage
    ? settleAttributedAttackDamage(
        application,
        event,
        fills,
        attackExecution.battleObserverSenses,
      )
    : settleUnmarkedResumedAttackDamage(application, event, fills);
  if (damage.tag === "invalid")
    return invalidResult(state, "invalidFill", damage.message);
  if (damage.tag === "needsHoles") {
    const pendingState: BattleState = {
      ...state,
      interruptStack: [
        ...state.interruptStack,
        {
          kind: "attackDamageContinuationMarkedSecondary",
          continuation,
          handledInterruptTrigger,
          acceptedFills: fills,
        },
      ],
    };
    return needsHolesResult(
      pendingState,
      continuation.participant,
      damage.holes,
      DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY,
    );
  }
  const afterDamageEvent = {
    damageSourceId: attackDamageInterruptionParticipantId(continuation),
    damagedId: continuation.target.combatantId,
    damageAmount,
    reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
      facts: attackDamageContinuationTargetSpatialFacts(continuation),
      damagedId: continuation.target.combatantId,
      damageSourceId: attackDamageInterruptionParticipantId(continuation),
    }),
    ...distanceAfterResumedPushField(continuation),
  } satisfies BattleAfterDamageEvent;
  return resolveAttackDamageContinuationCunningStrike({
    state: stateAfterResumedVexDamage(
      damage.state,
      continuation,
      afterDamageEvent,
    ),
    frame: {
      kind: "attackDamageContinuationCunningStrike",
      continuation,
      afterDamageEvent,
      ...("deferredMarkedSecondary" in damage &&
      damage.deferredMarkedSecondary !== undefined
        ? { deferredMarkedSecondary: damage.deferredMarkedSecondary }
        : {}),
      handledInterruptTrigger,
    },
    subject: continuation.participant,
    fills: attackDamageContinuationCunningStrikePrefixFills(continuation),
    attackExecution,
  });
}

/** The pushes of the hit whose damage waited for a Reaction. */
function distanceAfterResumedPushField(
  frame: Parameters<typeof attackDamageContinuationTargetSpatialFacts>[0],
): ReturnType<typeof distanceAfterPushField> {
  const { continuation } = frame;
  return distanceAfterPushField({
    attackerId: attackDamageInterruptionParticipantId(frame),
    targetId: frame.target.combatantId,
    facts: attackDamageContinuationTargetSpatialFacts(frame),
    pushes: continuation.shovePushesBeforeDamage ?? [],
    relocatedCreatureIds:
      continuation.kind === "primaryAttackDamage"
        ? continuation.hitAfterDamage.relocatedCreatureIds
        : [],
  });
}

function stateAfterResumedVexDamage(
  state: BattleState,
  continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "attackDamage" }
  >,
  event: BattleAfterDamageEvent,
): BattleState {
  const damage = {
    state,
    attackerId: event.damageSourceId,
    targetId: event.damagedId,
    damageAmount: Number(event.damageAmount),
  };
  return Match.value(continuation.continuation).pipe(
    byAttackDamageContinuationKind("primaryAttackDamage", ({ attack }) =>
      stateAfterVexWeaponDamage({
        ...damage,
        attack,
        grantedBy: attackGrantForHostSubject(continuation.participant),
      }),
    ),
    byAttackDamageContinuationKind("damageOnly", ({ vexProcedureRef }) =>
      stateAfterVexDamage({ ...damage, sourceProcedureRef: vexProcedureRef }),
    ),
    Match.exhaustive,
  );
}

/**
 * Whether the Reaction left the creature able to make the movement that it
 * declared, by the budget that the movement was admitted with (ASSUMPTIONS A190).
 */
function declaredMovementStillFits(
  state: BattleState,
  { subject, movement }: MovementContinuation,
): boolean {
  return (
    battleMovementCanStillBeMade(state, movement) &&
    // A feature that lets its user move as it is activated grants half the Speed.
    (subject.tag !== "unitFeature" ||
      halfCurrentSpeedMovementBudget(state, movement.moverId).speedKinds.some(
        ({ kind, movementBudgetFeet }) =>
          kind === movement.speedKind &&
          Number(wholeMovementCostNowFeet(state, movement)) <=
            Number(movementBudgetFeet),
      ))
  );
}

function resumeMovementContinuation(input: {
  readonly state: BattleState;
  readonly continuation: MovementContinuation;
  readonly handledInterruptOccurrence: BattleHandledInterruptOccurrence;
  readonly moveDamageRoute: MoveDamageRoute;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): BattleResolutionResult {
  const { continuation } = input;
  const state = stateForSubjectContinuation(input.state, continuation);
  const { subject, movement } = continuation;
  const afterWalk = afterWalkOf(subject);
  const goesOn =
    movementOwesTravelledFeet(movement) ||
    declaredMovementStillFits(state, continuation);
  // A walk that a spell compels goes on another way. The first one of any other
  // that hasn't begun is canceled.
  if (
    !goesOn &&
    Number(walkedMovementCostFeet(movement)) === 0 &&
    !(
      "completion" in movement &&
      movement.completion.kind === "afterDamageSequence"
    )
  )
    return resolvedResult(stateAfterCanceledMovement(state, subject));
  const { battleObserverSenses } = input;
  const walk = { state, subject, movement, afterWalk, battleObserverSenses };
  // A walk that has begun ends where a Reaction leaves it, and tells how far.
  const result = goesOn
    ? resolveMoveAfterMovement({
        ...walk,
        remainingFills: [],
        // The Reaction left no answers, so this only asks for the next one.
        moveDamageRoute: input.moveDamageRoute.of(subject),
      })
    : resolveMoveCutShort(walk);
  return !asksOfPausedWalk(result)
    ? result
    : {
        ...result,
        state: {
          ...result.state,
          subjectResolutionPhase: {
            kind: "subjectContinuation",
            subject: result.frontier.replaySubject,
            handledInterruptTrigger: input.handledInterruptOccurrence.trigger,
            // The movement was checked before the Reaction. Checked again, a
            // walk could fail for what the Reaction changed or the jump spent.
            admittedMovement: continuation.movement,
          },
        },
      };
}

export class InterruptContinuationExecution {
  private constructor(
    private readonly replayExecution: ReplayContinuationExecution,
    private readonly attackExecution: BattleAttackExecution,
  ) {}

  static fromExecution(
    replayExecution: ReplayContinuationExecution,
    attackExecution: BattleAttackExecution,
  ): InterruptContinuationExecution {
    return new InterruptContinuationExecution(replayExecution, attackExecution);
  }

  execute(input: {
    readonly state: BattleState;
    readonly continuation: Exclude<
      BattleInterruptedProcedure,
      | MovementContinuation
      | { readonly kind: "movementThenAfterDamageSequence" }
    >;
    readonly handledInterruptOccurrence: BattleHandledInterruptOccurrence;
  }): BattleResolutionResult {
    if (
      input.continuation.kind === "afterDamageSequence" &&
      input.continuation.resumeSpellFills !== undefined
    ) {
      const result = resumeInterruptedProcedure(
        input.state,
        input.continuation,
        input.handledInterruptOccurrence.trigger,
        this.attackExecution,
      );
      if (result.tag !== "resolved") return result;
      const continuation = resumedAfterDamageSpellContinuation(
        input.continuation,
        result.state,
      );
      return resolveReplayContinuationFromState({
        state: result.state,
        continuation,
        handledInterruptOccurrence: input.handledInterruptOccurrence,
        fills: continuation.fills,
        execution: this.replayExecution,
      });
    }
    return input.continuation.kind === "replay"
      ? resolveReplayContinuationFromState({
          state: input.state,
          continuation: input.continuation,
          handledInterruptOccurrence: input.handledInterruptOccurrence,
          fills: input.continuation.fills,
          execution: this.replayExecution,
        })
      : resumeInterruptedProcedure(
          input.state,
          input.continuation,
          input.handledInterruptOccurrence.trigger,
          this.attackExecution,
        );
  }

  resolveActiveReplay(input: {
    readonly state: BattleState;
    readonly subject: BattleSubject;
    readonly fills: readonly BattleFill[];
  }): BattleResolutionResult {
    return resolveReplayContinuation({
      ...input,
      execution: this.replayExecution,
    });
  }

  resolveAttackDamageConcentration(
    input: Omit<
      Parameters<typeof resolveAttackDamageContinuationConcentration>[0],
      "attackExecution"
    >,
  ): BattleResolutionResult {
    return resolveAttackDamageContinuationConcentration({
      ...input,
      attackExecution: this.attackExecution,
    });
  }

  resolveAttackDamageRepeatSave(
    input: Omit<
      Parameters<typeof resolveAttackDamageContinuationRepeatSave>[0],
      "attackExecution"
    >,
  ): BattleResolutionResult {
    return resolveAttackDamageContinuationRepeatSave({
      ...input,
      attackExecution: this.attackExecution,
    });
  }

  resumeDamageConsequences(input: {
    readonly state: BattleState;
    readonly frame: Extract<
      BattleInterruptFrame,
      { readonly kind: "attackDamageContinuationMarkedSecondary" }
    >;
    readonly fills: readonly BattleFill[];
  }): BattleResolutionResult {
    const { frame } = input;
    const event =
      frame.continuation.continuation.damageRelationships?.damageEventHoleId ??
      holeId("battle:resumed-primary-attack-damage");
    if (
      input.fills.some(
        (fill) =>
          !(
            damageRelationshipFillBelongsToEvent(fill, event) ||
            (supportsMarkedAttackDamageContinuation(
              input.state,
              frame.continuation,
            ) &&
              belongsToMarkedSecondaryDamage(fill))
          ),
      )
    )
      return invalidResult(
        input.state,
        "invalidFill",
        "Only the committed attack's damage consequence answers belong to this continuation.",
      );
    const fills = battleKeptAnswersWithSubmitted(
      frame.acceptedFills,
      input.fills,
    );
    const state = {
      ...input.state,
      interruptStack: input.state.interruptStack.slice(0, -1),
    };
    const result = resumeAttackDamageInterruptedProcedure({
      state,
      continuation: frame.continuation,
      handledInterruptTrigger: frame.handledInterruptTrigger,
      attackExecution: this.attackExecution,
      damageConsequenceFills: fills,
    });
    return result.tag === "invalid"
      ? invalidResult(input.state, result.reason, result.message)
      : result;
  }

  resumeMarkedSecondaryAfterPrimary(input: {
    readonly state: BattleState;
    readonly frame: Extract<
      BattleInterruptFrame,
      { readonly kind: "markedSecondaryAfterPrimary" }
    >;
    readonly fills: readonly BattleFill[];
  }): BattleResolutionResult {
    const work = input.frame.continuation.deferredMarkedSecondary;
    const alreadyAccepted = deferredMarkedDamageAnswerOffset(work, input.fills);
    const supplied =
      alreadyAccepted === null
        ? input.fills
        : input.fills.slice(alreadyAccepted);
    const fills = battleKeptAnswersWithSubmitted(work.lifecycleFills, supplied);
    const result = resumeMarkedSecondaryAfterPrimary(
      {
        ...input.state,
        interruptStack: input.state.interruptStack.slice(0, -1),
      },
      input.frame.continuation,
      fills,
      this.attackExecution,
    );
    return result.tag === "invalid"
      ? invalidResult(input.state, result.reason, result.message)
      : result;
  }

  resumePrimaryAttackFollowUp(input: {
    readonly state: BattleState;
    readonly frame: Extract<
      BattleInterruptFrame,
      { readonly kind: "primaryAttackFollowUp" }
    >;
    readonly fills: readonly BattleFill[];
  }): BattleResolutionResult {
    return this.attackExecution.resolvers.resumePrimaryAttackFollowUp({
      ...input,
      battleObserverSenses: this.attackExecution.battleObserverSenses,
    });
  }

  resumeFollowUpAttack(input: {
    readonly state: BattleState;
    readonly frame: Extract<
      BattleInterruptFrame,
      { readonly kind: "followUpAttack" }
    >;
    readonly fills: readonly BattleFill[];
  }): BattleResolutionResult {
    return this.attackExecution.resolvers.resumeFollowUpAttack({
      ...input,
      battleObserverSenses: this.attackExecution.battleObserverSenses,
    });
  }

  resolveAttackDamageCunningStrike(
    input: Omit<
      Parameters<typeof resolveAttackDamageContinuationCunningStrike>[0],
      "attackExecution"
    >,
  ): BattleResolutionResult {
    return resolveAttackDamageContinuationCunningStrike({
      ...input,
      attackExecution: this.attackExecution,
    });
  }
}

type ActiveInterruptContinuationResolution =
  | {
      readonly tag: "notActiveContinuation";
      readonly frame: Exclude<
        BattleInterruptFrame,
        | { readonly kind: "attackDamageContinuationConcentration" }
        | { readonly kind: "attackDamageContinuationRepeatSave" }
        | { readonly kind: "attackDamageContinuationMarkedSecondary" }
        | { readonly kind: "attackDamageContinuationCunningStrike" }
        | { readonly kind: "markedSecondaryAfterPrimary" }
        | { readonly kind: "primaryAttackFollowUp" }
        | { readonly kind: "followUpAttack" }
        | { readonly kind: "replayContinuation" }
      >;
    }
  | {
      readonly tag: "resolved";
      readonly result: BattleResolutionResult;
    };

const byInterruptFrameKind = Match.discriminator("kind");
const byAttackDamageContinuationKind = Match.discriminator("kind");

type ActiveInterruptContinuationInput = {
  readonly state: BattleState;
  readonly frame: BattleInterruptFrame;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly execution: InterruptContinuationExecution;
};

export function resolveActiveInterruptContinuation(
  input: ActiveInterruptContinuationInput,
): ActiveInterruptContinuationResolution {
  if (
    input.frame.kind === "interruptCheckpoint" ||
    input.frame.kind === "grantedFlightEndFallCleanup" ||
    input.frame.kind === "fallDamageLanding" ||
    input.frame.kind === "meleeHitRetaliatoryDamage" ||
    input.frame.objectOutcomes === undefined
  ) {
    return resolveActiveInterruptContinuationWork(input);
  }
  const { objectOutcomes, ...frame } = input.frame;
  const result = resolveActiveInterruptContinuationWork({
    ...input,
    frame,
    state: stateWithCurrentInterruptFrame(input.state, frame),
  });
  if (result.tag !== "resolved") return result;
  return activeContinuationResult(
    result.result.tag === "invalid"
      ? invalidResult(input.state, result.result.reason, result.result.message)
      : continueWithObjectOutcomes(result.result, objectOutcomes),
  );
}

function resolveActiveInterruptContinuationWork(
  input: ActiveInterruptContinuationInput,
): ActiveInterruptContinuationResolution {
  return Match.value(input.frame).pipe(
    byInterruptFrameKind("attackDamageContinuationConcentration", (frame) => {
      if (!sameBattleSubject(input.subject, frame.continuation.participant)) {
        return activeContinuationResult(
          invalidResult(
            input.state,
            "staleSubject",
            "Attack damage Concentration save must be resolved before other battle subjects.",
          ),
        );
      }
      return activeContinuationResult(
        input.execution.resolveAttackDamageConcentration({
          state: input.state,
          frame,
          subject: input.subject,
          fills: input.fills,
        }),
      );
    }),
    byInterruptFrameKind("attackDamageContinuationMarkedSecondary", (frame) =>
      activeContinuationResult(
        sameBattleSubject(input.subject, frame.continuation.participant)
          ? input.execution.resumeDamageConsequences({
              state: input.state,
              frame,
              fills: input.fills,
            })
          : invalidResult(
              input.state,
              "staleSubject",
              "The marked damage decision belongs to the accepted attack.",
            ),
      ),
    ),
    byInterruptFrameKind("primaryAttackFollowUp", (frame) =>
      activeContinuationResult(
        sameBattleSubject(input.subject, frame.continuation.subject)
          ? input.execution.resumePrimaryAttackFollowUp({
              state: input.state,
              frame,
              fills: input.fills,
            })
          : invalidResult(
              input.state,
              "staleSubject",
              "The attack's work after its damage must be resolved before other battle subjects.",
            ),
      ),
    ),
    byInterruptFrameKind("followUpAttack", (frame) =>
      activeContinuationResult(
        sameBattleSubject(input.subject, frame.continuation.subject)
          ? input.execution.resumeFollowUpAttack({
              state: input.state,
              frame,
              fills: input.fills,
            })
          : invalidResult(
              input.state,
              "staleSubject",
              "The follow-up attack must be resolved before other battle subjects.",
            ),
      ),
    ),
    byInterruptFrameKind("markedSecondaryAfterPrimary", (frame) =>
      activeContinuationResult(
        sameBattleSubject(input.subject, frame.continuation.subject)
          ? input.execution.resumeMarkedSecondaryAfterPrimary({
              state: input.state,
              frame,
              fills: input.fills,
            })
          : invalidResult(
              input.state,
              "staleSubject",
              "The secondary damage belongs to the paid primary procedure.",
            ),
      ),
    ),
    byInterruptFrameKind("attackDamageContinuationRepeatSave", (frame) => {
      if (!sameBattleSubject(input.subject, frame.continuation.participant)) {
        return activeContinuationResult(
          invalidResult(
            input.state,
            "staleSubject",
            "Attack damage repeat save must be resolved before other battle subjects.",
          ),
        );
      }
      return activeContinuationResult(
        input.execution.resolveAttackDamageRepeatSave({
          state: input.state,
          frame,
          subject: input.subject,
          fills: input.fills,
        }),
      );
    }),
    byInterruptFrameKind("attackDamageContinuationCunningStrike", (frame) => {
      /* v8 ignore start -- @preserve -- Defensive stale-subject rejection: legal continuation discovery exposes only the stored Cunning Strike participant while this frame is active. */
      if (!sameBattleSubject(input.subject, frame.continuation.participant)) {
        /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects a subject that contradicts the admitted active continuation frame. */
        return activeContinuationResult(
          invalidResult(
            input.state,
            "staleSubject",
            "Cunning Strike after-damage effect must be resolved before other battle subjects.",
          ),
        );
      }
      /* v8 ignore stop -- @preserve */
      return activeContinuationResult(
        input.execution.resolveAttackDamageCunningStrike({
          state: input.state,
          frame,
          subject: input.subject,
          fills: input.fills,
        }),
      );
    }),
    byInterruptFrameKind("replayContinuation", () =>
      activeContinuationResult(
        input.execution.resolveActiveReplay({
          state: input.state,
          subject: input.subject,
          fills: input.fills,
        }),
      ),
    ),
    byInterruptFrameKind("interruptCheckpoint", (frame) =>
      notActiveContinuation(frame),
    ),
    byInterruptFrameKind("grantedFlightEndFallCleanup", (frame) =>
      notActiveContinuation(frame),
    ),
    byInterruptFrameKind("fallDamageLanding", (frame) =>
      notActiveContinuation(frame),
    ),
    byInterruptFrameKind("meleeHitRetaliatoryDamage", (frame) =>
      notActiveContinuation(frame),
    ),
    Match.exhaustive,
  );
}

function activeContinuationResult(
  result: BattleResolutionResult,
): ActiveInterruptContinuationResolution {
  return { tag: "resolved", result };
}

function notActiveContinuation(
  frame: Extract<
    BattleInterruptFrame,
    {
      readonly kind:
        | "interruptCheckpoint"
        | "grantedFlightEndFallCleanup"
        | "fallDamageLanding"
        | "meleeHitRetaliatoryDamage";
    }
  >,
): ActiveInterruptContinuationResolution {
  return { tag: "notActiveContinuation", frame };
}

/** The walk with the damage before it as what is still to come after it. */
function movementBeforeAfterDamage({
  events,
  objectDamages,
  objectIgnitions,
  droppedObjects,
  movement,
  ...continuation
}: Extract<
  BattleInterruptedProcedure,
  { readonly kind: "movementThenAfterDamageSequence" }
>): MovementContinuation {
  return {
    ...continuation,
    kind: "movement",
    movement: {
      ...movement,
      completion: {
        kind: "afterDamageSequence",
        events,
        objectDamages,
        objectIgnitions,
        droppedObjects,
      },
    },
  };
}

export function resolveInterruptContinuation(input: {
  readonly state: BattleState;
  readonly continuation: BattleInterruptedProcedure;
  readonly handledInterruptOccurrence: BattleHandledInterruptOccurrence;
  readonly execution: InterruptContinuationExecution;
  readonly moveDamageRoute: MoveDamageRoute;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): BattleResolutionResult {
  const { continuation } = input;
  if (continuation.kind === "movement")
    return resumeMovementContinuation({ ...input, continuation });
  return continuation.kind === "movementThenAfterDamageSequence"
    ? resumeMovementContinuation({
        ...input,
        continuation: movementBeforeAfterDamage(continuation),
      })
    : input.execution.execute({ ...input, continuation });
}

function resolveAttackDamageContinuationCunningStrike(input: {
  readonly state: BattleState;
  readonly frame: BattleAttackDamageContinuationCunningStrikeFrame;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly attackExecution: BattleAttackExecution;
}): BattleResolutionResult {
  const continuation = input.frame.continuation;
  if (continuation.continuation.cunningStrike === undefined) {
    return openAttackDamageAfterDamageSequence({
      state: input.state,
      frame: input.frame,
      attackExecution: input.attackExecution,
      saveFailedAtDamage: null,
    });
  }
  const stateWithoutCurrentFrame =
    currentInterruptFrame(input.state)?.kind ===
    "attackDamageContinuationCunningStrike"
      ? {
          ...input.state,
          interruptStack: input.state.interruptStack.slice(0, -1),
        }
      : input.state;
  const nextFill = attackDamageContinuationCunningStrikeFill(
    input.frame,
    input.fills,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (nextFill.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", nextFill.message);
  }
  /* v8 ignore stop -- @preserve */
  const cunningStrike = {
    ...continuation.continuation.cunningStrike,
    fills:
      nextFill.value === undefined
        ? continuation.continuation.cunningStrike.fills
        : [...continuation.continuation.cunningStrike.fills, nextFill.value],
  };
  const fillSet = attackDamageContinuationCunningStrikeFillSet(
    cunningStrike.fills,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fillSet.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", fillSet.message);
  }
  /* v8 ignore stop -- @preserve */
  const resolved = resolveCunningStrikeAfterAttackDamage({
    state: stateWithoutCurrentFrame,
    selected: cunningStrike.selected,
    savingThrow: fillSet.savingThrow,
    movement: fillSet.movement,
    toolPossession: fillSet.toolPossession,
    endTurnCover: fillSet.endTurnCover,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (resolved.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", resolved.message);
  }
  /* v8 ignore stop -- @preserve */
  if (resolved.tag === "needsHoles") {
    const pendingFrame: BattleAttackDamageContinuationCunningStrikeFrame = {
      ...input.frame,
      continuation: {
        ...continuation,
        continuation: {
          ...continuation.continuation,
          cunningStrike,
        },
      },
    };
    const pendingState = {
      ...stateWithoutCurrentFrame,
      interruptStack: [
        ...stateWithoutCurrentFrame.interruptStack,
        pendingFrame,
      ],
    };
    return needsHolesResult(
      pendingState,
      input.subject,
      resolved.holes,
      DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY,
    );
  }
  return openAttackDamageAfterDamageSequence({
    state: resolved.state,
    frame: input.frame,
    attackExecution: input.attackExecution,
    saveFailedAtDamage: cunningStrikeFailedSave(resolved),
  });
}

function openAttackDamageAfterDamageSequence(input: {
  readonly state: BattleState;
  readonly frame: BattleAttackDamageContinuationCunningStrikeFrame;
  readonly attackExecution: BattleAttackExecution;
  /**
   * The save failed at the damage by Cunning Strike's effect, if one was. Its
   * window opens at a primary attack's damage only, not at a Reaction
   * attack's (ASSUMPTIONS.md A90).
   */
  readonly saveFailedAtDamage: SaveFailedAtDamage | null;
}): BattleResolutionResult {
  const continuation = input.frame.continuation;
  const common = {
    state: input.state,
    subject: continuation.participant,
    events: [input.frame.afterDamageEvent],
    ...optionalProperty(
      "deferredMarkedSecondary",
      input.frame.deferredMarkedSecondary,
    ),
    objectDamages: [],
    objectIgnitions: [],
    droppedObjects: [],
    handledInterruptTrigger: input.frame.handledInterruptTrigger,
  } as const;
  return Match.value(continuation.continuation).pipe(
    byAttackDamageContinuationKind("primaryAttackDamage", (primary) => {
      const sequence = {
        ...common,
        firstTargetId: continuation.target.combatantId,
        attack: primary.attack,
        fills: primary.fills,
        ...optionalProperty(
          "shovePushesBeforeDamage",
          primary.shovePushesBeforeDamage,
        ),
        attackExecution: input.attackExecution,
        // The hit's uses after the damage and Slow come once the damage is
        // dealt and a Reaction to it has had its turn (ASSUMPTIONS.md A90).
        hitUsesAfterDamage: {
          ...primary.hitAfterDamage,
          damageAmount: input.frame.afterDamageEvent.damageAmount,
          resumeAfter: { kind: "attackDamage" as const },
        },
      };
      return (
        (input.saveFailedAtDamage === null
          ? null
          : maybeOpenSaveFailedAtPrimaryAttackDamageWindow({
              ...sequence,
              failedSave: input.saveFailedAtDamage,
            })) ?? openPrimaryAttackAfterDamageSequenceInterruptWindow(sequence)
      );
    }),
    byAttackDamageContinuationKind(
      "damageOnly",
      ({ primaryAttackFollowUp, shovePushesBeforeDamage, hordeBreakerHit }) => {
        if (hordeBreakerHit !== undefined) {
          const { parent, ...attack } = hordeBreakerHit;
          return openPrimaryAttackAfterDamageSequenceInterruptWindow({
            ...common,
            ...parent,
            ...nonEmptyArrayProperty("shovePushesBeforeDamage", [
              ...(parent.shovePushesBeforeDamage ?? []),
              ...(shovePushesBeforeDamage ?? []),
            ]),
            hordeBreakerDamage: {
              ...attack,
              damageAmount: input.frame.afterDamageEvent.damageAmount,
            },
            attackExecution: input.attackExecution,
          });
        }
        return primaryAttackFollowUp === undefined
          ? openAfterDamageSequenceInterruptWindow({
              ...common,
              ...optionalProperty(
                "shovePushesBeforeDamage",
                shovePushesBeforeDamage,
              ),
            })
          : // A follow-up attack's damage: the hit's things ordered after the
            // follow-up attack come once a Reaction to its damage has had its
            // turn.
            openPrimaryAttackAfterDamageSequenceInterruptWindow({
              ...common,
              ...primaryAttackFollowUp,
              ...nonEmptyArrayProperty("shovePushesBeforeDamage", [
                ...(primaryAttackFollowUp.shovePushesBeforeDamage ?? []),
                ...(shovePushesBeforeDamage ?? []),
              ]),
              attackExecution: input.attackExecution,
            });
      },
    ),
    Match.exhaustive,
  );
}

function attackDamageContinuationTargetSpatialFacts(
  continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "attackDamage" }
  >,
): readonly BattleTargetSpatialFact[] {
  return continuation.target.spatialFacts;
}

function attackDamageInterruptionParticipantId(
  continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "attackDamage" }
  >,
): CombatantId {
  return battleAttackHostParticipantId(continuation.participant);
}

/**
 * What the resumed hit does with and after its damage. Only a primary attack
 * can be a stat block attack; a follow-up is a weapon's.
 */
function attackDamageContinuationHitRiders(
  state: BattleState,
  continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "attackDamage" }
  >,
): Pick<
  AttackDamageApplication,
  "hitPointMaximumDecrease" | "timedConditions" | "limit"
> {
  return Match.value(continuation.continuation).pipe(
    Match.when({ kind: "primaryAttackDamage" }, ({ attack }) => ({
      hitPointMaximumDecrease: attackDamageEventHitPointMaximumDecrease(
        state,
        state.combatants.get(continuation.target.combatantId),
        attack,
        continuation.damageInput,
      ),
      timedConditions: attackTimedConditions(attack),
      limit: attackLimit(attack),
    })),
    Match.when({ kind: "damageOnly" }, () => ({})),
    Match.exhaustive,
  );
}

function attackDamageDeathFailuresAtZeroHp(
  continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "attackDamage" }
  >,
): 1 | 2 {
  return Match.value(continuation.criticalConsequence.kind).pipe(
    Match.when("nonCritical", (): 1 => 1),
    Match.when("criticalHit", (): 2 => 2),
    Match.exhaustive,
  );
}

function attackDamageContinuationTaken(
  state: BattleState,
  continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "attackDamage" }
  >,
): ReturnType<typeof attackDamageEventTakenByTarget> | null {
  const target = state.combatants.get(continuation.target.combatantId);
  return target === undefined
    ? null
    : attackDamageEventTakenByTarget(state, target, continuation.damageInput);
}

function attackDamageContinuationConcentrationHole(
  state: BattleState,
  continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "attackDamage" }
  >,
): BattleConcentrationSavingThrowHole | null {
  const target = state.combatants.get(continuation.target.combatantId);
  if (target === undefined) {
    return null;
  }
  const damageAmount = Number(
    attackDamageEventAmountForTarget(state, target, continuation.damageInput),
  );
  const fills = attackDamageContinuationConcentrationFills(continuation);
  return (
    damageLifecycleConcentrationSavingThrowHoles({
      state,
      target,
      damageAmount,
    }).find((hole) => !fills.some((fill) => fill.holeId === hole.holeId)) ??
    null
  );
}

function attackDamageContinuationTargetConcentrationFill(
  state: BattleState,
  continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "attackDamage" }
  >,
):
  | Extract<BattleFill, { readonly kind: "concentrationSavingThrow" }>
  | undefined {
  const target = state.combatants.get(continuation.target.combatantId);
  if (target === undefined) {
    return undefined;
  }
  const hole = concentrationSavingThrowHole(
    state,
    target,
    Number(
      attackDamageEventAmountForTarget(state, target, continuation.damageInput),
    ),
  );
  return hole === null
    ? undefined
    : attackDamageContinuationConcentrationFills(continuation).find(
        (fill) => fill.holeId === hole.holeId,
      );
}

function attackDamageContinuationConcentrationFills(
  continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "attackDamage" }
  >,
): readonly Extract<
  BattleFill,
  { readonly kind: "concentrationSavingThrow" }
>[] {
  return continuation.continuation.concentrationSavingThrows;
}

function attackDamageContinuationRepeatSaveFills(
  continuation: BattleAttackDamageContinuationWithoutConcentration,
): readonly Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>[] {
  return continuation.continuation
    .saveGatedConditionWithRepeatDamageRepeatSaves;
}

function attackDamageContinuationRepeatSaveResolution(
  state: BattleState,
  continuation: BattleAttackDamageContinuationWithoutConcentration,
  damageAmount: number,
): ReturnType<typeof resolveSaveGatedConditionDamageRepeatSave> {
  const target = state.combatants.get(continuation.target.combatantId);
  if (target === undefined) {
    return {
      tag: "invalid",
      message: "Attack damage repeat save target is no longer available.",
    };
  }
  return resolveSaveGatedConditionDamageRepeatSave({
    state,
    target,
    damageAmount,
    fills: attackDamageContinuationRepeatSaveFills(continuation),
    damageOccurrenceKey: saveGatedConditionDamageOccurrenceKeyForAttackResume({
      sourceProcedureRef: continuation.participant.procedureRef,
      targetId: target.combatantId,
    }),
  });
}

function resolveAttackDamageContinuationConcentration(input: {
  readonly state: BattleState;
  readonly frame: BattleAttackDamageContinuationConcentrationFrame;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly attackExecution: BattleAttackExecution;
}): BattleResolutionResult {
  const concentrationSave = attackDamageContinuationConcentrationHole(
    input.state,
    input.frame.continuation,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (concentrationSave === null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Concentration Saving Throw is no longer available for the damaged target.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const concentrationFill = attackDamageContinuationConcentrationFill(
    input.frame.continuation,
    input.fills,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (concentrationFill.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", concentrationFill.message);
  }
  /* v8 ignore stop -- @preserve */
  if (concentrationFill.value === undefined) {
    return needsHolesResult(input.state, input.subject, [concentrationSave]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (concentrationFill.value.holeId !== concentrationSave.holeId) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Concentration Saving Throw fill does not match the damaged target.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const stateWithoutFrame = {
    ...input.state,
    interruptStack: input.state.interruptStack.slice(0, -1),
  };
  return resumeInterruptedProcedure(
    stateWithoutFrame,
    {
      ...input.frame.continuation,
      continuation: {
        ...input.frame.continuation.continuation,
        concentrationSavingThrows: [
          ...attackDamageContinuationConcentrationFills(
            input.frame.continuation,
          ),
          concentrationFill.value,
        ],
      },
    },
    input.frame.handledInterruptTrigger,
    input.attackExecution,
  );
}

function resolveAttackDamageContinuationRepeatSave(input: {
  readonly state: BattleState;
  readonly frame: BattleAttackDamageContinuationRepeatSaveFrame;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly attackExecution: BattleAttackExecution;
}): BattleResolutionResult {
  const damageTaken = attackDamageContinuationTaken(
    input.state,
    input.frame.continuation,
  );
  if (damageTaken === null) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Attack damage repeat save target is no longer available.",
    );
  }
  const pending = attackDamageContinuationRepeatSaveResolution(
    input.state,
    input.frame.continuation,
    Number(damageTaken.damageAmount),
  );
  if (pending.tag === "invalid") {
    return invalidResult(input.state, "invalidFill", pending.message);
  }
  if (pending.tag === "ok") {
    return invalidResult(
      input.state,
      "invalidFill",
      "Attack damage repeat save is no longer pending.",
    );
  }
  const nextFill = attackDamageContinuationRepeatSaveFill(
    input.frame.continuation,
    input.fills,
  );
  if (nextFill.tag === "invalid") {
    return invalidResult(input.state, "invalidFill", nextFill.message);
  }
  if (nextFill.value === undefined) {
    return needsHolesResult(input.state, input.subject, pending.missingHoles);
  }
  if (
    !pending.missingHoles.some((hole) => hole.holeId === nextFill.value?.holeId)
  ) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Attack damage repeat save fill does not match the pending Saving Throw hole.",
    );
  }
  const stateWithoutFrame = {
    ...input.state,
    interruptStack: input.state.interruptStack.slice(0, -1),
  };
  return resumeInterruptedProcedure(
    stateWithoutFrame,
    {
      ...input.frame.continuation,
      continuation: {
        ...input.frame.continuation.continuation,
        saveGatedConditionWithRepeatDamageRepeatSaves: [
          ...attackDamageContinuationRepeatSaveFills(input.frame.continuation),
          nextFill.value,
        ],
      },
    },
    input.frame.handledInterruptTrigger,
    input.attackExecution,
  );
}

function attackDamageContinuationRepeatSaveFill(
  continuation: BattleAttackDamageContinuationWithoutConcentration,
  fills: readonly BattleFill[],
):
  | {
      readonly tag: "ok";
      readonly value:
        | Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
        | undefined;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const prefix = attackDamageContinuationRepeatSaveFills(continuation);
  const submitted = fills.filter(
    (
      fill,
    ): fill is Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> =>
      fill.kind === "savingThrowOutcome",
  );
  const accumulated = battleFillPrefixAccumulated(prefix, submitted);
  const remaining = accumulated ? submitted.slice(prefix.length) : submitted;
  if (remaining.length === 0) {
    return { tag: "ok", value: undefined };
  }
  if (remaining.length !== 1) {
    return {
      tag: "invalid",
      message:
        "Attack damage repeat save continuation accepts one pending Saving Throw at a time.",
    };
  }
  return { tag: "ok", value: remaining[0] };
}

function attackDamageContinuationConcentrationFill(
  continuation: BattleAttackDamageContinuationWithoutConcentration,
  fills: readonly BattleFill[],
):
  | {
      readonly tag: "ok";
      readonly value:
        | Extract<BattleFill, { readonly kind: "concentrationSavingThrow" }>
        | undefined;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const prefix = attackDamageContinuationConcentrationFills(continuation);
  const submitted = fills.filter(
    (
      fill,
    ): fill is Extract<
      BattleFill,
      { readonly kind: "concentrationSavingThrow" }
    > => fill.kind === "concentrationSavingThrow",
  );
  const accumulated = battleFillPrefixAccumulated(prefix, submitted);
  const remaining = accumulated ? submitted.slice(prefix.length) : submitted;
  if (remaining.length === 0) {
    /* v8 ignore next -- @preserve -- Malformed continuation fill set: this parser rejects a duplicate fill or one that does not belong to the admitted interrupt or reroll holes. */
    return { tag: "ok", value: undefined };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    remaining.length !== 1 ||
    remaining[0]?.kind !== "concentrationSavingThrow"
  ) {
    /* v8 ignore next -- @preserve -- Malformed continuation fill set: this parser rejects a duplicate fill or one that does not belong to the admitted interrupt or reroll holes. */
    return {
      tag: "invalid",
      message:
        "Attack damage Concentration continuation accepts the pending Concentration Saving Throw after the original attack fills.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return { tag: "ok", value: remaining[0] };
}

function attackDamageContinuationCunningStrikeFill(
  frame: BattleAttackDamageContinuationCunningStrikeFrame,
  fills: readonly BattleFill[],
):
  | {
      readonly tag: "ok";
      readonly value: BattleCunningStrikeContinuationFill | undefined;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const prefix = frame.continuation.continuation.cunningStrike?.fills ?? [];
  const submitted = fills.filter(isCunningStrikeContinuationFill);
  const accumulated = battleFillPrefixAccumulated(prefix, submitted);
  const remaining = accumulated ? submitted.slice(prefix.length) : submitted;
  if (remaining.length === 0) {
    /* v8 ignore next -- @preserve -- Malformed continuation fill set: this parser rejects a duplicate fill or one that does not belong to the admitted interrupt or reroll holes. */
    return { tag: "ok", value: undefined };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    remaining.length !== 1 ||
    !isCunningStrikeContinuationFill(remaining[0]!)
  ) {
    /* v8 ignore next -- @preserve -- Malformed continuation fill set: this parser rejects a duplicate fill or one that does not belong to the admitted interrupt or reroll holes. */
    return {
      tag: "invalid",
      message:
        "Cunning Strike continuation accepts one requested Cunning Strike after-damage fill after the original attack fills.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return { tag: "ok", value: remaining[0] };
}

function attackDamageContinuationCunningStrikePrefixFills(
  continuation: BattleAttackDamageContinuationWithoutConcentration,
): readonly BattleFill[] {
  return [
    ...attackDamageContinuationConcentrationFills(continuation),
    ...(continuation.continuation.cunningStrike?.fills ?? []),
  ];
}

function isCunningStrikeContinuationFill(
  fill: BattleFill,
): fill is BattleCunningStrikeContinuationFill {
  return (
    fill.kind === "savingThrowOutcome" ||
    fill.kind === "movement" ||
    fill.kind === "toolPossessionFacts" ||
    fill.kind === "cunningStrikeEndTurnCoverFacts"
  );
}

function attackDamageContinuationCunningStrikeFillSet(
  fills: readonly BattleCunningStrikeContinuationFill[],
):
  | {
      readonly tag: "ok";
      readonly savingThrow:
        | Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
        | undefined;
      readonly movement:
        | Extract<BattleFill, { readonly kind: "movement" }>
        | undefined;
      readonly toolPossession:
        | Extract<BattleFill, { readonly kind: "toolPossessionFacts" }>
        | undefined;
      readonly endTurnCover:
        | Extract<
            BattleFill,
            { readonly kind: "cunningStrikeEndTurnCoverFacts" }
          >
        | undefined;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  let savingThrow:
    | Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
    | undefined;
  let movement: Extract<BattleFill, { readonly kind: "movement" }> | undefined;
  let toolPossession:
    | Extract<BattleFill, { readonly kind: "toolPossessionFacts" }>
    | undefined;
  let endTurnCover:
    | Extract<BattleFill, { readonly kind: "cunningStrikeEndTurnCoverFacts" }>
    | undefined;
  for (const fill of fills) {
    if (fill.kind === "savingThrowOutcome") {
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (savingThrow !== undefined) {
        /* v8 ignore next -- @preserve -- Malformed continuation fill set: this parser rejects a duplicate fill or one that does not belong to the admitted interrupt or reroll holes. */
        return {
          tag: "invalid",
          message: "Cunning Strike Saving Throw was filled twice.",
        };
      }
      /* v8 ignore stop -- @preserve */
      savingThrow = fill;
      continue;
    }
    if (fill.kind === "movement") {
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (movement !== undefined) {
        /* v8 ignore next -- @preserve -- Malformed continuation fill set: this parser rejects a duplicate fill or one that does not belong to the admitted interrupt or reroll holes. */
        return {
          tag: "invalid",
          message: "Cunning Strike movement was filled twice.",
        };
      }
      /* v8 ignore stop -- @preserve */
      movement = fill;
      continue;
    }
    if (fill.kind === "cunningStrikeEndTurnCoverFacts") {
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (endTurnCover !== undefined) {
        /* v8 ignore next -- @preserve -- Malformed continuation fill set: this parser rejects a duplicate fill or one that does not belong to the admitted interrupt or reroll holes. */
        return {
          tag: "invalid",
          message: "Cunning Strike end-turn cover facts were filled twice.",
        };
      }
      /* v8 ignore stop -- @preserve */
      endTurnCover = fill;
      continue;
    }
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (toolPossession !== undefined) {
      /* v8 ignore next -- @preserve -- Malformed continuation fill set: this parser rejects a duplicate fill or one that does not belong to the admitted interrupt or reroll holes. */
      return {
        tag: "invalid",
        message: "Cunning Strike tool-possession facts were filled twice.",
      };
    }
    /* v8 ignore stop -- @preserve */
    toolPossession = fill;
  }
  return { tag: "ok", savingThrow, movement, toolPossession, endTurnCover };
}

function resumedAfterDamageSpellContinuation(
  continuation: Extract<
    BattleInterruptedProcedure,
    { kind: "afterDamageSequence" }
  >,
  state: BattleState,
): Extract<BattleInterruptedProcedure, { kind: "replay" }> {
  const evidence = acceptedSubjectReplayEvidence(
    subjectContinuationPhaseFor(state, continuation.subject),
  );
  const fills = continuation.resumeSpellFills ?? [];
  if (
    continuation.resumeGlyphStoredSpellReleaseReplay !== undefined &&
    continuation.subject.tag === "actionSpell"
  ) {
    return {
      kind: "replay",
      subject: continuation.subject,
      // Glyph release derives its target from the retained trigger witness.
      // Its accepted hit prefix also contains that synthesized target answer;
      // return only caller answers so release does not prepend it twice.
      fills: fills.filter((fill) => fill.kind !== "targetChoice"),
      glyphStoredSpellReleaseReplay:
        continuation.resumeGlyphStoredSpellReleaseReplay,
      ...evidence,
    };
  }
  return { kind: "replay", subject: continuation.subject, fills, ...evidence };
}
