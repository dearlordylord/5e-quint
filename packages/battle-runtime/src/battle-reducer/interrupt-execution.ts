import { continueWithObjectOutcomes } from "./retained-object-outcomes.ts";
import { battleStateBeforeHitStands } from "./attack-roll-defense.ts";
import { combatantIdsOnBattlefield } from "./away-from-battlefield.ts";
import { appendObjectOutcomeAccumulation } from "./object-outcome-accumulation.ts";
import {
  settleDeferredMarkedSecondaryDamage,
  type BattleDeferredMarkedSecondaryDamage,
} from "./marked-secondary-damage.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import {
  DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY,
  type BattleAfterDamageSequence,
  type BattleAttackHitUsesAfterDamage,
  type BattleMarkedSecondaryAfterPrimaryFrame,
  type BattlePrimaryAttackFollowUp,
} from "../battle-state-execution.ts";
import { isReadiedWeaponChangeActionSubject } from "../battle-subjects.ts";
import {
  checkpointWithAcceptedSubjectReplayEvidence,
  stateForSubjectContinuation,
} from "./subject-continuation-phase.ts";
import type { BoundSupportedAttackActionOption } from "../battle-action-options.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.REACTION.OFFER_DECLINE_RESUME BATTLE.ATTACK.OUTCOME_TRIGGER
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.PRONE_TARGET_ROLL_MODE

import {
  nonEmptyArrayProperty,
  optionalProperty,
} from "../optional-property.ts";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { Match, Option } from "effect";
import { creatureSpellProcedure } from "../creature-spell-procedure.ts";
import { longCastingCompletionResource } from "./long-casting-readiness.ts";
import * as Result from "effect/Result";
import { type BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import {
  type BattleSubject,
  type ReadiedAttackWeaponChange,
} from "../battle-subjects.ts";
import type { BattleSpellProcedureExecution } from "../character-execution-queries.ts";
import {
  battleReplayStackDepth,
  CombatantId,
  type BattleProcedureExecutionRef,
} from "../identity.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import {
  combatantCanTakeOpportunityAttackReaction,
  combatantCanTakeReactions,
} from "./creature-state-execution.ts";
import { creatureAfterOpportunityAttackReaction } from "./multiple-heads.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import { breakBattleConcentration } from "./damage-apply.ts";
import {
  meleeWeaponOrUnarmedStrikeSelectionsForReactor,
  opportunityAttackSelectionForReactor,
} from "./movement-speed.ts";
import { reactionRollOrDamageReductionChoices } from "./reaction-modifiers.ts";
import { triggeredReactionSpellChoices } from "./reaction-triggered-spells.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { invalidResult } from "./result-helpers.ts";
import { battleStateAfterTargetActionEarlyEndForActor } from "./targeting-save-interdiction.ts";
import { claimPendingSpellSlotUseThisTurn } from "./spell-turn-resources.ts";
import {
  readiedMovementInitialHoles,
  readiedSpellInitialHoles,
} from "./readied-initial-holes.ts";
import { readiedAttackOption } from "./ready.ts";
import {
  readiedAttackWeaponChanges,
  readiedUnarmedStrikeIsAvailable,
  readiedUnarmedStrikeWeaponChanges,
  type ReadiedAttackRelease,
} from "./readied-attack-weapon-change.ts";
import { weaponChangeInitialHoles } from "./attack-weapon-change.ts";
import {
  currentInterruptCheckpoint,
  interruptDecisionHole,
  snapshotBattle,
} from "./battle-snapshot.ts";
import { copyInterruptCheckpointIdentity } from "./interrupt-checkpoint-identity.ts";
import { interruptChoiceResponderId } from "../battle-state-execution.ts";
import type { CharacterProcedureBinding } from "../character-execution-vocabulary.ts";
import { retaliationReactionAttackTrigger } from "./damage-taken-reaction-requests.ts";
import { damageTakenReactionTriggerMatches } from "./damage-taken-reaction-trigger-match.ts";
export {
  battleSnapshotProjection,
  battleTurnSnapshot,
  currentInterruptCheckpoint,
  currentInterruptFrame,
  interruptDecisionHole,
  interruptTriggerLabel,
  interruptDecisionFrontier,
  snapshotBattle,
  unofferedEligibleResponders,
} from "./battle-snapshot.ts";
import type {
  BattleAfterDamageEvent,
  BattleAttackHostSubject,
  BattleCreatureState,
  BattleFill,
  BattleAttackDamageContinuationConcentrationFrame,
  BattleAttackDamageContinuationRepeatSaveFrame,
  BattleAttackDamageContinuationWithoutConcentration,
  BattleDroppedObjectOutcome,
  BattleInterruptedProcedure,
  BattleObjectDamageOutcome,
  BattleObjectIgnitionOutcome,
  BattleOpportunityAttackThreat,
  BattleInterruptCheckpoint,
  BattleInterruptCheckpointInput,
  BattleInterruptCheckpointFrame,
  BattleInterruptDecisionFrontier,
  BattleInterruptProcedureChoice,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleAttackExecution } from "./attack-resolvers.ts";
import type {
  ActionJournalRun,
  ActionJournalWindowOutcome,
} from "./action-journal.ts";

export function openBattleInterruptWindow(input: {
  readonly state: BattleState;
  readonly frame: BattleInterruptCheckpoint;
}): BattleState {
  return {
    ...input.state,
    interruptStack: [
      ...input.state.interruptStack,
      interruptCheckpointFrame(
        checkpointWithAcceptedSubjectReplayEvidence(input.state, input.frame),
      ),
    ],
  };
}

export function interruptCheckpointFrame(
  frame: BattleInterruptCheckpoint,
): BattleInterruptCheckpointFrame {
  return { kind: "interruptCheckpoint", frame };
}

type BattleActiveInterrupt = NonNullable<
  BattleInterruptCheckpoint["activeInterrupt"]
>;

/**
 * The battle with the Reaction its open checkpoint is resolving revised. The
 * revised checkpoint is the one on the stack still, so the transaction that
 * opened it finds it again. Without a Reaction being resolved, the battle is
 * unchanged.
 */
export function stateWithRevisedActiveInterrupt(
  state: BattleState,
  revise: (activeInterrupt: BattleActiveInterrupt) => BattleActiveInterrupt,
): BattleState {
  const checkpoint = currentInterruptCheckpoint(state);
  if (checkpoint?.activeInterrupt === undefined) return state;
  const revised: BattleInterruptCheckpoint = {
    ...checkpoint,
    activeInterrupt: revise(checkpoint.activeInterrupt),
  };
  copyInterruptCheckpointIdentity(checkpoint, revised);
  return {
    ...state,
    interruptStack: [
      ...state.interruptStack.slice(0, -1),
      interruptCheckpointFrame(revised),
    ],
  };
}

export function spendReaction(
  state: BattleState,
  reactorId: CombatantId,
): BattleState {
  const reactor = state.combatants.get(reactorId);
  if (reactor === undefined) {
    return state;
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(reactorId, {
      ...reactor,
      reactionAvailable: false,
    }),
  };
}

export function spendOpportunityAttackReaction(
  state: BattleState,
  reactorId: CombatantId,
): BattleState {
  const reactor = state.combatants.get(reactorId);
  return reactor === undefined
    ? state
    : {
        ...state,
        combatants: new Map(state.combatants).set(
          reactorId,
          creatureAfterOpportunityAttackReaction(reactor),
        ),
      };
}

function stateForOpeningInterruptCheckpoint(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
): BattleState | null {
  const actionDeclaredState =
    frame.trigger === "spellCast" &&
    frame.castingResource.kind !== "alreadySpent"
      ? battleStateAfterTargetActionEarlyEndForActor(state, frame.casterId)
      : state;
  const castingState =
    frame.trigger === "spellCast" &&
    frame.concentrationCommitment.kind === "breakExisting"
      ? breakBattleConcentration(actionDeclaredState, frame.casterId)
      : actionDeclaredState;
  if (
    frame.trigger !== "spellCast" ||
    frame.paymentCommitment.kind !== "pendingCasterSpellSlot"
  ) {
    return castingState;
  }
  const combatantId = frame.casterId;
  if (
    castingState.currentTurnResources.spellSlotUsesThisTurn.some(
      (use) => use.kind === "pending" && use.combatantId === combatantId,
    )
  ) {
    return castingState;
  }
  const claimed = claimPendingSpellSlotUseThisTurn(
    castingState.currentTurnResources,
    combatantId,
  );
  return Result.isFailure(claimed)
    ? null
    : { ...castingState, currentTurnResources: claimed.success };
}

type AfterDamageSequenceContinuation =
  | {
      readonly kind: "ordinary";
      readonly subject: BattleSubject;
      readonly resumeSpellFills?: readonly BattleFill[];
      readonly resumeGlyphStoredSpellReleaseReplay?: import("../battle-state-execution.ts").GlyphStoredSpellReleaseReplayContext;
    }
  | {
      readonly kind: "primaryAttackFollowUp";
      readonly subject: BattleAttackHostSubject;
      readonly firstTargetId: CombatantId;
      readonly attack: BoundSupportedAttackActionOption;
      readonly fills: readonly BattleFill[];
      readonly shovePushesBeforeDamage?: BattlePrimaryAttackFollowUp["shovePushesBeforeDamage"];
      readonly hordeBreakerDamage?: BattlePrimaryAttackFollowUp["hordeBreakerDamage"];
      readonly hitUsesAfterDamage?: BattleAttackHitUsesAfterDamage;
      readonly attackExecution: BattleAttackExecution;
    };

type AfterDamageSequenceWindowInput = {
  readonly state: BattleState;
  readonly events: readonly BattleAfterDamageEvent[];
  readonly deferredMarkedSecondary?: BattleDeferredMarkedSecondaryDamage;
  readonly shovePushesBeforeDamage?: BattlePrimaryAttackFollowUp["shovePushesBeforeDamage"];
  readonly objectDamages: readonly BattleObjectDamageOutcome[];
  readonly objectIgnitions: readonly BattleObjectIgnitionOutcome[];
  readonly droppedObjects: readonly BattleDroppedObjectOutcome[];
  readonly handledInterruptTrigger: BattleInterruptTrigger | undefined;
  readonly continuation: AfterDamageSequenceContinuation;
  /** The run of the journaled action the damage is part of. */
  readonly journalRun?: ActionJournalRun;
};

const byAfterDamageSequenceContinuationKind = Match.discriminator("kind");

export function openAfterDamageSequenceInterruptWindow(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly resumeSpellFills?: readonly BattleFill[];
  readonly resumeGlyphStoredSpellReleaseReplay?: import("../battle-state-execution.ts").GlyphStoredSpellReleaseReplayContext;
  readonly events: readonly BattleAfterDamageEvent[];
  readonly deferredMarkedSecondary?: BattleDeferredMarkedSecondaryDamage;
  readonly shovePushesBeforeDamage?: BattlePrimaryAttackFollowUp["shovePushesBeforeDamage"];
  readonly objectDamages: readonly BattleObjectDamageOutcome[];
  readonly objectIgnitions: readonly BattleObjectIgnitionOutcome[];
  readonly droppedObjects: readonly BattleDroppedObjectOutcome[];
  readonly handledInterruptTrigger: BattleInterruptTrigger | undefined;
  readonly journalRun?: ActionJournalRun;
}): BattleResolutionResult {
  return openAfterDamageSequenceInterruptWindowInternal({
    state: input.state,
    ...optionalProperty("journalRun", input.journalRun),
    events: input.events,
    ...optionalProperty(
      "deferredMarkedSecondary",
      input.deferredMarkedSecondary,
    ),
    ...optionalProperty(
      "shovePushesBeforeDamage",
      input.shovePushesBeforeDamage,
    ),
    objectDamages: input.objectDamages,
    objectIgnitions: input.objectIgnitions,
    droppedObjects: input.droppedObjects,
    handledInterruptTrigger: input.handledInterruptTrigger,
    continuation: {
      kind: "ordinary",
      subject: input.subject,
      ...optionalProperty("resumeSpellFills", input.resumeSpellFills),
      ...optionalProperty(
        "resumeGlyphStoredSpellReleaseReplay",
        input.resumeGlyphStoredSpellReleaseReplay,
      ),
    },
  });
}

/**
 * The primary attack's work left once a Reaction to its damage has had its
 * turn: no damage is left to react to, only the work itself.
 */
export function primaryAttackAfterDamageWork(
  work: BattlePrimaryAttackFollowUp,
): Extract<
  BattleInterruptedProcedure,
  { readonly kind: "afterDamageSequenceWithPrimaryAttackFollowUp" }
> {
  return {
    kind: "afterDamageSequenceWithPrimaryAttackFollowUp",
    ...work,
    events: [],
    objectDamages: [],
    objectIgnitions: [],
    droppedObjects: [],
  };
}

/** A primary attack's damage, with the work its hit left for after it. */
type PrimaryAttackAfterDamageSequenceInput = {
  readonly state: BattleState;
  readonly subject: BattleAttackHostSubject;
  readonly firstTargetId: CombatantId;
  readonly attack: BoundSupportedAttackActionOption;
  readonly fills: readonly BattleFill[];
  readonly events: readonly BattleAfterDamageEvent[];
  readonly deferredMarkedSecondary?: BattleDeferredMarkedSecondaryDamage;
  readonly objectDamages: readonly BattleObjectDamageOutcome[];
  readonly objectIgnitions: readonly BattleObjectIgnitionOutcome[];
  readonly droppedObjects: readonly BattleDroppedObjectOutcome[];
  readonly handledInterruptTrigger: BattleInterruptTrigger | undefined;
  readonly attackExecution: BattleAttackExecution;
  /** What the attack's hit left for once a Reaction to its damage has had its turn. */
  readonly shovePushesBeforeDamage?: BattlePrimaryAttackFollowUp["shovePushesBeforeDamage"];
  readonly hordeBreakerDamage?: BattlePrimaryAttackFollowUp["hordeBreakerDamage"];
  readonly hitUsesAfterDamage?: BattleAttackHitUsesAfterDamage;
};

function primaryAttackAfterDamageSequenceWindowInput(
  input: PrimaryAttackAfterDamageSequenceInput,
): AfterDamageSequenceWindowInput {
  const continuation = {
    kind: "primaryAttackFollowUp" as const,
    subject: input.subject,
    firstTargetId: input.firstTargetId,
    attack: input.attack,
    fills: input.fills,
    ...optionalProperty(
      "shovePushesBeforeDamage",
      input.shovePushesBeforeDamage,
    ),
    ...optionalProperty("hordeBreakerDamage", input.hordeBreakerDamage),
    ...optionalProperty("hitUsesAfterDamage", input.hitUsesAfterDamage),
    attackExecution: input.attackExecution,
  };
  return {
    state: input.state,
    events: input.events,
    ...optionalProperty(
      "deferredMarkedSecondary",
      input.deferredMarkedSecondary,
    ),
    objectDamages: input.objectDamages,
    objectIgnitions: input.objectIgnitions,
    droppedObjects: input.droppedObjects,
    handledInterruptTrigger: input.handledInterruptTrigger,
    continuation,
    ...optionalProperty("journalRun", input.attackExecution.journalRun),
  };
}

/**
 * What follows a journaled primary attack's damage: the Reactions to a save
 * failed at it, then to the damage, then the hit's work after it, each window
 * a call on the way.
 */
export function journaledPrimaryAttackDamageSequence(
  input: PrimaryAttackAfterDamageSequenceInput,
  failedSave: SaveFailedAtDamage | null,
  journalRun: ActionJournalRun,
): BattleResolutionResult {
  const window = passSaveFailedAtDamageWindow(input, failedSave, journalRun);
  return window.tag === "stopped"
    ? window.result
    : openPrimaryAttackAfterDamageSequenceInterruptWindow({
        ...input,
        state: window.state,
      });
}

/** The Reactions to a save failed at the damage, then to the damage itself. */
export function passPrimaryAttackDamageWindows(
  input: PrimaryAttackAfterDamageSequenceInput,
  failedSave: SaveFailedAtDamage | null,
  journalRun: ActionJournalRun,
): ActionJournalWindowOutcome {
  let window = passSaveFailedAtDamageWindow(input, failedSave, journalRun);
  for (const event of input.events) {
    if (window.tag === "stopped") return window;
    window = passAfterDamageWindow(window.state, event, journalRun);
  }
  return window;
}

function passSaveFailedAtDamageWindow(
  { state, subject }: PrimaryAttackAfterDamageSequenceInput,
  failedSave: SaveFailedAtDamage | null,
  journalRun: ActionJournalRun,
): ActionJournalWindowOutcome {
  return journalRun.passWindow(
    failedSave === null || reactionAttackSubject(subject)
      ? null
      : maybeOpenInterruptWindow(
          state,
          {
            trigger: "saveFailed",
            targetId: failedSave.targetId,
            sourceProcedureRef: failedSave.sourceProcedureRef,
            continuation: journalRun.windowContinuation(),
          },
          undefined,
        ),
    state,
  );
}

/** Damage a run has just dealt: what stops the run at its Reactions, or null. */
export function reactionsToDamage(
  run: ActionJournalRun,
  damage: Omit<BattleAfterDamageEvent, "reactionSpellTargetFacts">,
): BattleResolutionResult | null {
  if (Number(damage.damageAmount) === 0) return null;
  return run.reactionsTo((battle, continuation) =>
    maybeOpenInterruptWindow(
      battle,
      {
        trigger: "afterDamage",
        ...damage,
        reactionSpellTargetFacts: [],
        continuation,
      },
      undefined,
    ),
  );
}

function passAfterDamageWindow(
  state: BattleState,
  event: BattleAfterDamageEvent,
  journalRun: ActionJournalRun,
): ActionJournalWindowOutcome {
  return journalRun.passWindow(
    maybeOpenInterruptWindow(
      state,
      {
        trigger: "afterDamage",
        ...event,
        continuation: journalRun.windowContinuation(),
      },
      undefined,
    ),
    state,
  );
}

export function openPrimaryAttackAfterDamageSequenceInterruptWindow(
  input: PrimaryAttackAfterDamageSequenceInput,
): BattleResolutionResult {
  return openAfterDamageSequenceInterruptWindowInternal(
    primaryAttackAfterDamageSequenceWindowInput(input),
  );
}

/**
 * A save failed by an effect that occurs immediately after an attack's damage
 * is dealt (Cunning Strike's): the trigger of a Reaction to a failed save.
 */
export type SaveFailedAtDamage = {
  readonly targetId: CombatantId;
  /** The procedure whose effect asked the save. */
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
};

/**
 * The Reaction window of a save failed at a primary attack's damage: the save
 * of an effect that occurs immediately after the damage is dealt (Cunning
 * Strike's). It opens before a Reaction to the damage (ASSUMPTIONS.md A90),
 * and its continuation is the damage's after-damage sequence, so the Reaction
 * to the damage and the hit's work after the damage come once it closes. Null
 * when no creature can react to the failed save, or when the attack is a
 * Reaction attack, whose hit's steps open no window of their own (A90).
 */
export function maybeOpenSaveFailedAtPrimaryAttackDamageWindow(
  input: PrimaryAttackAfterDamageSequenceInput & {
    readonly failedSave: SaveFailedAtDamage;
  },
): Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> | null {
  if (reactionAttackSubject(input.subject)) return null;
  const sequence = primaryAttackAfterDamageSequenceWindowInput(input);
  return maybeOpenInterruptWindow(
    input.state,
    {
      trigger: "saveFailed",
      targetId: input.failedSave.targetId,
      sourceProcedureRef: input.failedSave.sourceProcedureRef,
      continuation: retainedAfterDamageSequence(sequence, sequence.events),
    },
    // The failed save is its own trigger, even when an earlier window's
    // trigger was a failed save too.
    undefined,
  );
}

/**
 * Whether the attack is a Reaction attack (an Opportunity Attack, a readied
 * or a retaliation attack): the attack host's runtime commands are exactly
 * those.
 */
function reactionAttackSubject(subject: BattleAttackHostSubject): boolean {
  return subject.tag === "runtimeCommand";
}

function openAfterDamageSequenceInterruptWindowInternal(
  input: AfterDamageSequenceWindowInput,
): BattleResolutionResult {
  const [event, ...remainingEvents] = input.events;
  if (event === undefined) {
    const deferred = input.deferredMarkedSecondary;
    if (deferred !== undefined) {
      return resolveMarkedSecondaryAfterPrimary(
        input,
        {
          ...retainedAfterDamageSequence(input, []),
          deferredMarkedSecondary: deferred,
        },
        deferred.lifecycleFills,
      );
    }
    return Match.value(input.continuation).pipe(
      byAfterDamageSequenceContinuationKind("ordinary", () => ({
        tag: "resolved" as const,
        state: input.state,
        snapshot: snapshotBattle(input.state),
        ...optionalProperty("shovePushes", input.shovePushesBeforeDamage),
        ...nonEmptyArrayProperty("objectDamages", input.objectDamages),
        ...nonEmptyArrayProperty("objectIgnitions", input.objectIgnitions),
        ...nonEmptyArrayProperty("droppedObjects", input.droppedObjects),
      })),
      byAfterDamageSequenceContinuationKind(
        "primaryAttackFollowUp",
        (continuation) =>
          continueWithObjectOutcomes(
            continuation.attackExecution.resolvers.resolvePrimaryAttackFollowUp(
              {
                battleObserverSenses:
                  continuation.attackExecution.battleObserverSenses,
                state: input.state,
                work: {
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
                  ...optionalProperty(
                    "hitUsesAfterDamage",
                    continuation.hitUsesAfterDamage,
                  ),
                },
                handledInterruptTrigger:
                  input.handledInterruptTrigger === "afterDamage"
                    ? undefined
                    : input.handledInterruptTrigger,
                ...optionalProperty("journalRun", input.journalRun),
              },
            ),
            appendObjectOutcomeAccumulation(undefined, {
              ...nonEmptyArrayProperty("objectDamages", input.objectDamages),
              ...nonEmptyArrayProperty(
                "objectIgnitions",
                input.objectIgnitions,
              ),
              ...nonEmptyArrayProperty("droppedObjects", input.droppedObjects),
            }),
          ),
      ),
      Match.exhaustive,
    );
  }
  if (input.journalRun !== undefined) {
    const window = passAfterDamageWindow(input.state, event, input.journalRun);
    return window.tag === "stopped"
      ? window.result
      : openAfterDamageSequenceInterruptWindowInternal({
          ...input,
          state: window.state,
          events: remainingEvents,
        });
  }
  const reactionWindow = maybeOpenInterruptWindow(
    input.state,
    {
      trigger: "afterDamage",
      damageSourceId: event.damageSourceId,
      damagedId: event.damagedId,
      damageAmount: event.damageAmount,
      reactionSpellTargetFacts: event.reactionSpellTargetFacts,
      ...optionalProperty("distanceAfterPushFeet", event.distanceAfterPushFeet),
      continuation: retainedAfterDamageSequence(input, remainingEvents),
    },
    input.handledInterruptTrigger,
  );
  return (
    reactionWindow ??
    openAfterDamageSequenceInterruptWindowInternal({
      ...input,
      events: remainingEvents,
    })
  );
}

function retainedAfterDamageSequence(
  input: AfterDamageSequenceWindowInput,
  events: readonly BattleAfterDamageEvent[],
): BattleAfterDamageSequence {
  return Match.value(input.continuation).pipe(
    byAfterDamageSequenceContinuationKind("ordinary", (continuation) => ({
      kind: "afterDamageSequence" as const,
      subject: continuation.subject,
      ...optionalProperty("resumeSpellFills", continuation.resumeSpellFills),
      ...optionalProperty(
        "resumeGlyphStoredSpellReleaseReplay",
        continuation.resumeGlyphStoredSpellReleaseReplay,
      ),
      ...optionalProperty(
        "shovePushesBeforeDamage",
        input.shovePushesBeforeDamage,
      ),
      events,
      ...optionalProperty(
        "deferredMarkedSecondary",
        input.deferredMarkedSecondary,
      ),
      objectDamages: input.objectDamages,
      objectIgnitions: input.objectIgnitions,
      droppedObjects: input.droppedObjects,
    })),
    byAfterDamageSequenceContinuationKind(
      "primaryAttackFollowUp",
      (continuation) => ({
        kind: "afterDamageSequenceWithPrimaryAttackFollowUp" as const,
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
        ...optionalProperty(
          "hitUsesAfterDamage",
          continuation.hitUsesAfterDamage,
        ),
        events,
        ...optionalProperty(
          "deferredMarkedSecondary",
          input.deferredMarkedSecondary,
        ),
        objectDamages: input.objectDamages,
        objectIgnitions: input.objectIgnitions,
        droppedObjects: input.droppedObjects,
      }),
    ),
    Match.exhaustive,
  );
}

function resolveMarkedSecondaryAfterPrimary(
  input: AfterDamageSequenceWindowInput,
  continuation: BattleMarkedSecondaryAfterPrimaryFrame["continuation"],
  fills: readonly BattleFill[],
): BattleResolutionResult {
  const result = settleDeferredMarkedSecondaryDamage(
    input.state,
    continuation.deferredMarkedSecondary,
    fills,
  );
  if (result.tag === "invalid")
    return invalidResult(input.state, "invalidFill", result.message);
  if (result.tag === "needsHoles" && input.journalRun !== undefined)
    return input.journalRun.ask(
      needsHolesResult(input.state, continuation.subject, result.holes),
    );
  if (result.tag === "needsHoles") {
    const frame: BattleMarkedSecondaryAfterPrimaryFrame = {
      kind: "markedSecondaryAfterPrimary",
      continuation: {
        ...continuation,
        deferredMarkedSecondary: {
          ...continuation.deferredMarkedSecondary,
          lifecycleFills: fills,
        },
      },
    };
    const state = stateForSubjectContinuation(input.state, continuation);
    return needsHolesResult(
      { ...state, interruptStack: [...state.interruptStack, frame] },
      continuation.subject,
      result.holes,
      DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY,
    );
  }
  const { deferredMarkedSecondary: _deferred, ...following } = input;
  const next = openAfterDamageSequenceInterruptWindowInternal({
    ...following,
    state: result.tag === "settled" ? result.state : input.state,
    events: result.tag === "settled" ? [result.secondaryDamageEvent] : [],
    handledInterruptTrigger: undefined,
  });
  if (next.tag === "invalid") return next;
  const work = continuation.deferredMarkedSecondary;
  return {
    ...next,
    markedSecondaryOutcome:
      result.tag === "settled"
        ? { work, kind: "settled", event: result.secondaryDamageEvent }
        : { work, kind: "skipped" },
  };
}

export function resumeMarkedSecondaryAfterPrimary(
  state: BattleState,
  continuation: BattleMarkedSecondaryAfterPrimaryFrame["continuation"],
  fills: readonly BattleFill[],
  attackExecution: BattleAttackExecution,
): BattleResolutionResult {
  const completion: AfterDamageSequenceContinuation =
    continuation.kind === "afterDamageSequence"
      ? { kind: "ordinary", subject: continuation.subject }
      : { ...continuation, kind: "primaryAttackFollowUp", attackExecution };
  return resolveMarkedSecondaryAfterPrimary(
    {
      ...continuation,
      continuation: completion,
      state,
      handledInterruptTrigger: undefined,
    },
    continuation,
    fills,
  );
}

export function attackDamageContinuationConcentrationFrame(
  continuation: BattleAttackDamageContinuationWithoutConcentration,
  handledInterruptTrigger: BattleInterruptTrigger,
): BattleAttackDamageContinuationConcentrationFrame {
  return {
    kind: "attackDamageContinuationConcentration",
    continuation,
    handledInterruptTrigger,
  };
}

export function attackDamageContinuationRepeatSaveFrame(
  continuation: BattleAttackDamageContinuationWithoutConcentration,
  handledInterruptTrigger: BattleInterruptTrigger,
): BattleAttackDamageContinuationRepeatSaveFrame {
  return {
    kind: "attackDamageContinuationRepeatSave",
    continuation,
    handledInterruptTrigger,
  };
}

export function interruptedProcedureSupportsAttackDamageChanges(
  procedure: BattleInterruptedProcedure,
): procedure is Extract<
  BattleInterruptedProcedure,
  | {
      readonly kind: "replay";
      readonly glyphStoredSpellReleaseReplay?: never;
    }
  | { readonly kind: "actionJournal" }
> {
  return (
    procedure.kind === "actionJournal" ||
    (procedure.kind === "replay" &&
      procedure.glyphStoredSpellReleaseReplay === undefined)
  );
}

export type BattleOpenedInterruptWindowResult = Extract<
  BattleResolutionResult,
  { readonly tag: "needsHoles" }
> & {
  readonly frontier: BattleInterruptDecisionFrontier;
};

export type BattleInterruptWindowProgress =
  | {
      readonly tag: "checkpointPreparationFailed";
      readonly result: Extract<
        BattleResolutionResult,
        { readonly tag: "invalid" }
      >;
    }
  | { readonly tag: "interruptionsCleared" }
  | {
      readonly tag: "windowOpened";
      readonly result: BattleOpenedInterruptWindowResult;
    };

/**
 * The checkpoints whose Reactions can turn on whether the responder sees the
 * creature that set them off, so opening one takes the session's senses.
 */
type BattleSightReactionCheckpointInput = Extract<
  BattleInterruptCheckpointInput,
  {
    readonly trigger: "attackHit" | "attackDamage" | "abilityCheckSucceeded";
  }
>;
type BattleAttackHitCheckpointInput = Extract<
  BattleInterruptCheckpointInput,
  { readonly trigger: "attackHit" }
>;
type BattleCheckpointInputWithoutSight = Exclude<
  BattleInterruptCheckpointInput,
  BattleSightReactionCheckpointInput
>;

export function interruptWindowProgress(
  state: BattleState,
  frame: BattleCheckpointInputWithoutSight,
  handledInterruptTrigger: BattleInterruptTrigger | undefined,
): BattleInterruptWindowProgress {
  return checkpointWindowProgress(
    state,
    frame,
    handledInterruptTrigger,
    undefined,
  );
}

function checkpointWindowProgress(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
  handledInterruptTrigger: BattleInterruptTrigger | undefined,
  battleObserverSenses: BattleObserverSenses | undefined,
): BattleInterruptWindowProgress {
  if (frame.trigger === handledInterruptTrigger) {
    return { tag: "interruptionsCleared" };
  }
  const checkpointState = stateForOpeningInterruptCheckpoint(state, frame);
  if (checkpointState === null) {
    return {
      tag: "checkpointPreparationFailed",
      result: invalidResult(
        state,
        "staleSubject",
        "The interrupt checkpoint could not reserve its pending spell resource.",
      ),
    };
  }
  const choices = nonEmptyInterruptChoices(
    interruptChoices(checkpointState, frame, battleObserverSenses),
  );
  return choices === null
    ? { tag: "interruptionsCleared" }
    : {
        tag: "windowOpened",
        result: openPreparedInterruptWindowWithChoices(
          checkpointState,
          frame,
          choices,
        ),
      };
}

/** Opens the Reaction window of a hit, which its Reactions can still undo. */
export function maybeOpenAttackHitReactionWindow(input: {
  readonly stateBeforeRoll: BattleState;
  readonly stateAfterRoll: BattleState;
  readonly frame: BattleAttackHitCheckpointInput;
  readonly handledInterruptTrigger: BattleInterruptTrigger | undefined;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> | null {
  const progress = checkpointWindowProgress(
    battleStateBeforeHitStands(input.stateAfterRoll, input.stateBeforeRoll),
    input.frame,
    input.handledInterruptTrigger,
    input.battleObserverSenses,
  );
  return progress.tag === "windowOpened" ? progress.result : null;
}

/** Opens the Reaction window of an attack's damage or a successful ability check. */
export function maybeOpenSightReactionWindow(
  state: BattleState,
  frame: Exclude<
    BattleSightReactionCheckpointInput,
    BattleAttackHitCheckpointInput
  >,
  handledInterruptTrigger: BattleInterruptTrigger | undefined,
  battleObserverSenses: BattleObserverSenses | undefined,
): Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> | null {
  const progress = checkpointWindowProgress(
    state,
    frame,
    handledInterruptTrigger,
    battleObserverSenses,
  );
  return progress.tag === "windowOpened" ? progress.result : null;
}

export function maybeOpenInterruptWindow(
  state: BattleState,
  frame: BattleCheckpointInputWithoutSight,
  handledInterruptTrigger: BattleInterruptTrigger | undefined,
): Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> | null {
  // The final required Magic action already opened this casting checkpoint.
  // Target selection resumes that same action; unrelated nested casts retain
  // their own checkpoints.
  if (frame.trigger === "spellCast" && frame.continuation.kind === "replay") {
    const caster = state.combatants.get(frame.casterId);
    const invocation =
      caster === undefined
        ? undefined
        : creatureSpellProcedure(caster, frame.sourceProcedureRef);
    if (
      invocation !== undefined &&
      Option.isSome(
        longCastingCompletionResource(state, frame.casterId, invocation),
      )
    )
      return null;
  }
  const progress = interruptWindowProgress(
    state,
    frame,
    handledInterruptTrigger,
  );
  return progress.tag === "windowOpened" ? progress.result : null;
}

/**
 * Opens the window for the Reactions to a spell's casting, the first step of
 * its procedure. A replay of the procedure follows a window it opened, so the
 * casting's own has closed by then, whichever window the replay follows (the
 * hit's or the failed save's). A trigger handled outside a replay can be
 * another procedure's, and closes only a window of its own kind.
 */
export function maybeOpenSpellCastInterruptWindow(
  state: BattleState,
  frame: Extract<
    BattleInterruptCheckpointInput,
    { readonly trigger: "spellCast" }
  >,
  route: {
    readonly replayingInterruptedProcedure?: true;
    readonly handledInterruptTrigger?: BattleInterruptTrigger;
  },
): Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> | null {
  return route.replayingInterruptedProcedure === true
    ? null
    : maybeOpenInterruptWindow(state, frame, route.handledInterruptTrigger);
}

/**
 * Opens a failed save's window on `replayState`, the battle its procedure
 * replays from, when the replay applies again what came before the save. Only
 * the creatures that can still react in `savedState`, the battle the save was
 * made in, are offered the window.
 */
export function maybeOpenReplayedSaveFailedInterruptWindow(input: {
  readonly replayState: BattleState;
  readonly savedState: BattleState;
  readonly frame: Extract<
    BattleInterruptCheckpointInput,
    { readonly trigger: "saveFailed" }
  >;
  readonly handledInterruptTrigger: BattleInterruptTrigger | undefined;
}): Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> | null {
  if (input.frame.trigger === input.handledInterruptTrigger) return null;
  const ableResponders = new Set(
    interruptChoices(input.savedState, input.frame, undefined).map(
      interruptChoiceResponderId,
    ),
  );
  const replayChoices = interruptChoices(
    input.replayState,
    input.frame,
    undefined,
  );
  const isAble = (choice: BattleInterruptProcedureChoice): boolean =>
    ableResponders.has(interruptChoiceResponderId(choice));
  const choices = nonEmptyInterruptChoices(replayChoices.filter(isAble));
  return choices === null
    ? null
    : openPreparedInterruptWindowWithChoices(
        input.replayState,
        input.frame,
        choices,
        // Passed over for good: the window's choices are worked out again from
        // the replay's battle after each Reaction.
        replayChoices
          .filter((choice) => !isAble(choice))
          .map(interruptChoiceResponderId),
      );
}

export function maybeOpenSpellCastInterruptWindowWithTriggeredSpellChoices(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
  handledInterruptTrigger: BattleInterruptTrigger | undefined,
): Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> | null {
  if (frame.trigger === handledInterruptTrigger) {
    return null;
  }
  const checkpointState = stateForOpeningInterruptCheckpoint(state, frame);
  return checkpointState === null
    ? null
    : openPreparedInterruptWindowWithOptionalChoices(
        checkpointState,
        frame,
        triggeredReactionSpellChoices(checkpointState, frame),
      );
}

function maybeOpenInterruptWindowWithChoices(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
  handledInterruptTrigger: BattleInterruptTrigger | undefined,
  choices: readonly BattleInterruptProcedureChoice[],
): Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> | null {
  if (frame.trigger === handledInterruptTrigger) {
    return null;
  }
  const checkpointState = stateForOpeningInterruptCheckpoint(state, frame);
  return checkpointState === null
    ? null
    : openPreparedInterruptWindowWithOptionalChoices(
        checkpointState,
        frame,
        choices,
      );
}

export function maybeOpenPostCastReadySpellCastWindow(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly casterId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly spellProcedure: BattleSpellProcedureExecution["procedure"];
  readonly targetIds: readonly CombatantId[];
  readonly handledInterruptTrigger?: BattleInterruptTrigger;
  /**
   * What goes on once the window closes: the procedure the casting was a step
   * of (a weapon attack whose hit cast a smite). Without it the casting's own
   * procedure is done.
   */
  readonly continuation?: BattleInterruptedProcedure;
}): Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> | null {
  return input.handledInterruptTrigger !== "spellCast"
    ? maybeOpenInterruptWindowWithChoices(
        input.state,
        {
          trigger: "spellCast",
          casterId: input.casterId,
          sourceProcedureRef: input.sourceProcedureRef,
          spellProcedure: input.spellProcedure,
          castLevel: 0,
          components: [],
          castingResource: { kind: "alreadySpent" },
          paymentCommitment: { kind: "none" },
          metamagicCommitment: { kind: "none" },
          concentrationCommitment: { kind: "none" },
          targetIds: input.targetIds,
          reactionSpellTargetFacts: [],
          continuation: input.continuation ?? {
            kind: "resolved",
            subject: input.subject,
          },
        },
        input.handledInterruptTrigger,
        [...readiedSpellReactionChoices(input.state, "spellCast")],
      )
    : null;
}

function openPreparedInterruptWindowWithOptionalChoices(
  checkpointState: BattleState,
  frame: BattleInterruptCheckpointInput,
  choices: readonly BattleInterruptProcedureChoice[],
): Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> | null {
  const nonEmptyChoices = nonEmptyInterruptChoices(choices);
  return nonEmptyChoices === null
    ? null
    : openPreparedInterruptWindowWithChoices(
        checkpointState,
        frame,
        nonEmptyChoices,
      );
}

function nonEmptyInterruptChoices(
  choices: readonly BattleInterruptProcedureChoice[],
):
  | readonly [
      BattleInterruptProcedureChoice,
      ...BattleInterruptProcedureChoice[],
    ]
  | null {
  const first = choices[0];
  return first === undefined ? null : [first, ...choices.slice(1)];
}

function openPreparedInterruptWindowWithChoices(
  checkpointState: BattleState,
  frame: BattleInterruptCheckpointInput,
  choices: readonly [
    BattleInterruptProcedureChoice,
    ...BattleInterruptProcedureChoice[],
  ],
  offeredResponders: readonly CombatantId[] = [],
): BattleOpenedInterruptWindowResult {
  const eligibleResponders = [
    ...new Set(choices.map(interruptChoiceResponderId)),
  ];
  const frameCommon = {
    eligibleResponders,
    offeredResponders,
    choices,
  } satisfies Pick<
    BattleInterruptCheckpoint,
    "eligibleResponders" | "offeredResponders" | "choices"
  >;
  const nextFrame: BattleInterruptCheckpoint = Match.value(frame).pipe(
    Match.when({ trigger: "attackHit" }, (triggerFrame) => ({
      ...triggerFrame,
      ...frameCommon,
    })),
    Match.when({ trigger: "attackDamage" }, (triggerFrame) => ({
      ...triggerFrame,
      ...frameCommon,
    })),
    Match.when({ trigger: "spellCast" }, (triggerFrame) => ({
      ...triggerFrame,
      ...frameCommon,
    })),
    Match.when({ trigger: "saveFailed" }, (triggerFrame) => ({
      ...triggerFrame,
      ...frameCommon,
    })),
    Match.when({ trigger: "afterDamage" }, (triggerFrame) => ({
      ...triggerFrame,
      ...frameCommon,
    })),
    Match.when({ trigger: "creatureFalls" }, (triggerFrame) => ({
      ...triggerFrame,
      ...frameCommon,
    })),
    Match.when({ trigger: "opportunityAttack" }, (triggerFrame) => ({
      ...triggerFrame,
      ...frameCommon,
    })),
    Match.when({ trigger: "reportedReadyTrigger" }, (triggerFrame) => ({
      ...triggerFrame,
      ...frameCommon,
    })),
    Match.when({ trigger: "abilityCheckSucceeded" }, (triggerFrame) => ({
      ...triggerFrame,
      ...frameCommon,
    })),
    Match.exhaustive,
  );
  const nextState = openBattleInterruptWindow({
    state: checkpointState,
    frame: nextFrame,
  });
  const decisionHole = interruptDecisionHole(nextFrame, nextState);
  return {
    tag: "needsHoles",
    state: nextState,
    frontier: {
      kind: "interruptDecision",
      trigger: nextFrame.trigger,
      decisionHole,
      choices,
      stackDepth: battleReplayStackDepth(nextState.interruptStack.length),
    },
    snapshot: snapshotBattle(nextState),
    checkpointBoundary: { kind: "durableInterruptCheckpoint" },
  };
}

export function readiedSpellReactionChoices(
  state: BattleState,
  trigger: BattleInterruptTrigger,
): readonly BattleInterruptProcedureChoice[] {
  const readiedChoices = [...state.readiedSpells].flatMap(
    ([casterId, readiedSpell]) => {
      const reactor = state.combatants.get(casterId);
      if (
        readiedSpell.trigger !== trigger ||
        reactor === undefined ||
        !combatantCanTakeReactions(state, reactor)
      ) {
        return [];
      }
      return [
        {
          kind: "nestedProcedure" as const,
          initialHoles: readiedSpellInitialHoles(state, casterId, readiedSpell),
          subject: {
            tag: "runtimeCommand" as const,
            actorId: currentActorId(state),
            command: "releaseReadiedSpell" as const,
            readiedSpellCasterId: casterId,
            procedureRef: readiedSpell.procedureRef,
          },
        },
      ];
    },
  );
  return readiedChoices;
}

export function readiedMovementReactionChoices(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
): readonly BattleInterruptProcedureChoice[] {
  if (frame.trigger !== "reportedReadyTrigger") return [];
  const readiedMovementActorId = frame.readiedActorId;
  const readiedResponse = state.readiedResponses.get(readiedMovementActorId);
  const reactor = state.combatants.get(readiedMovementActorId);
  const initialHoles = readiedMovementInitialHoles(
    state,
    readiedMovementActorId,
  );
  return readiedResponse?.response.kind === "movement" &&
    reactor !== undefined &&
    combatantCanTakeReactions(state, reactor) &&
    initialHoles.length > 0
    ? [
        {
          kind: "nestedProcedure",
          initialHoles,
          subject: {
            tag: "runtimeCommand",
            actorId: currentActorId(state),
            command: "releaseReadiedMovement",
            readiedMovementActorId,
          },
        },
      ]
    : [];
}

export function readiedActionReactionChoices(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
): readonly BattleInterruptProcedureChoice[] {
  if (frame.trigger !== "reportedReadyTrigger") return [];
  const reactorId = frame.readiedActorId;
  const readied = state.readiedResponses.get(reactorId);
  const reactor = state.combatants.get(reactorId);
  if (
    readied?.response.kind !== "action" ||
    reactor === undefined ||
    !combatantCanTakeReactions(state, reactor)
  )
    return [];
  const release = {
    tag: "runtimeCommand",
    actorId: currentActorId(state),
    command: "releaseReadiedAction",
    reactorId,
  } as const;
  const held = readied.response.subject;
  if (!isReadiedWeaponChangeActionSubject(held)) {
    return [{ kind: "nestedProcedure", initialHoles: [], subject: release }];
  }
  return [
    ...(readiedUnarmedStrikeIsAvailable(state, held)
      ? [
          {
            kind: "nestedProcedure" as const,
            initialHoles: [],
            subject: release,
          },
        ]
      : []),
    ...readiedUnarmedStrikeWeaponChanges(state, held).map(
      (weaponChange): BattleInterruptProcedureChoice => ({
        kind: "nestedProcedure",
        initialHoles: weaponChangeInitialHoles(reactorId, weaponChange.change),
        subject: { ...release, weaponChange },
      }),
    ),
  ];
}

export function readiedAttackReactionChoices(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
): readonly BattleInterruptProcedureChoice[] {
  if (frame.trigger !== "reportedReadyTrigger") return [];
  const reactorId = frame.readiedActorId;
  const readied = state.readiedResponses.get(reactorId);
  const reactor = state.combatants.get(reactorId);
  if (
    readied?.response.kind !== "attack" ||
    reactor === undefined ||
    !combatantCanTakeReactions(state, reactor)
  ) {
    return [];
  }
  const procedureRef = readied.response.selection.procedureRef;
  return combatantIdsOnBattlefield(state).flatMap((targetId) =>
    readiedAttackReleaseChoices(state, { reactorId, targetId, procedureRef }),
  );
}

/**
 * The releases of a readied attack against one target: the attack itself
 * when it's there now, and each with the one weapon change it can carry.
 */
function readiedAttackReleaseChoices(
  state: BattleState,
  release: ReadiedAttackRelease,
): readonly BattleInterruptProcedureChoice[] {
  const attackIsThere =
    readiedAttackOption(
      state,
      release.reactorId,
      release.targetId,
      release.procedureRef,
    ) !== undefined;
  return [
    ...(attackIsThere ? [readiedAttackReleaseChoice(state, release)] : []),
    ...readiedAttackWeaponChanges(state, release).map((weaponChange) =>
      readiedAttackReleaseChoice(state, release, weaponChange),
    ),
  ];
}

function readiedAttackReleaseChoice(
  state: BattleState,
  release: ReadiedAttackRelease,
  weaponChange?: ReadiedAttackWeaponChange,
): BattleInterruptProcedureChoice {
  return {
    kind: "nestedProcedure",
    initialHoles:
      weaponChange === undefined
        ? []
        : weaponChangeInitialHoles(release.reactorId, weaponChange.change),
    subject: {
      tag: "runtimeCommand",
      actorId: currentActorId(state),
      command: "releaseReadiedAttack",
      ...release,
      ...(weaponChange === undefined ? {} : { weaponChange }),
    },
  };
}

export function interruptChoices(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleInterruptProcedureChoice[] {
  const readiedChoices = [
    ...readiedSpellReactionChoices(state, frame.trigger),
    ...readiedMovementReactionChoices(state, frame),
    ...readiedActionReactionChoices(state, frame),
    ...readiedAttackReactionChoices(state, frame),
  ];
  const triggeredSpellChoices = triggeredReactionSpellChoices(state, frame);
  const modifierChoices = reactionRollOrDamageReductionChoices(
    state,
    frame,
    battleObserverSenses,
  );
  const retaliationChoices = retaliationReactionAttackChoices(state, frame);
  return frame.trigger === "opportunityAttack"
    ? [
        ...readiedChoices,
        ...triggeredSpellChoices,
        ...modifierChoices,
        ...opportunityAttackReactionChoices(
          state,
          frame.moverId,
          frame.threats,
        ),
      ]
    : [
        ...readiedChoices,
        ...triggeredSpellChoices,
        ...retaliationChoices,
        ...modifierChoices,
      ];
}

export function opportunityAttackReactionChoices(
  state: BattleState,
  moverId: CombatantId,
  threats: readonly BattleOpportunityAttackThreat[],
): readonly BattleInterruptProcedureChoice[] {
  const mover = state.combatants.get(moverId);
  if (mover === undefined || combatantIsDeadOrUnconscious(state, mover)) {
    // Dropped by an earlier Opportunity Attack against the same movement, it
    // no longer leaves anyone's reach (ASSUMPTIONS.md A157).
    return [];
  }
  return threats.flatMap((threat) => {
    const reactorId = threat.reactorId;
    const reactor = state.combatants.get(reactorId);
    if (!combatantCanTakeOpportunityAttackReaction(state, reactor)) {
      return [];
    }
    const selection = opportunityAttackSelectionForReactor(
      state,
      reactorId,
      moverId,
      threat,
    );
    if (selection === undefined) return [];
    return [
      {
        kind: "nestedProcedure" as const,
        initialHoles: [],
        subject: {
          tag: "runtimeCommand" as const,
          actorId: currentActorId(state),
          command: "opportunityAttack" as const,
          reactorId,
          targetId: moverId,
          distanceFeet: threat.distanceFeet,
          ...optionalProperty("cover", threat.cover),
          ...selection,
        },
      },
    ];
  });
}

export function retaliationReactionAttackChoices(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
): readonly BattleInterruptProcedureChoice[] {
  if (frame.trigger !== "afterDamage") {
    return [];
  }
  const reactorId = frame.damagedId;
  const reactor = state.combatants.get(reactorId);
  if (
    reactor?.origin.kind !== "character" ||
    !combatantCanTakeReactions(state, reactor) ||
    !reactor.origin.execution.procedureBindings.some((binding) =>
      retaliationBindingTriggered(binding, reactorId, frame),
    )
  ) {
    return [];
  }
  return meleeWeaponOrUnarmedStrikeSelectionsForReactor(
    state,
    reactorId,
    frame.damageSourceId,
    frame.distanceAfterPushFeet,
  ).map((selection) => ({
    kind: "nestedProcedure" as const,
    initialHoles: [],
    subject: {
      tag: "runtimeCommand" as const,
      actorId: currentActorId(state),
      command: "retaliationAttack" as const,
      reactorId,
      targetId: frame.damageSourceId,
      ...selection,
    },
  }));
}

function combatantIsDeadOrUnconscious(
  state: BattleState,
  combatant: BattleCreatureState,
): boolean {
  return (
    Number(combatant.hp) === 0 ||
    hasCondition(combatantConditions(state, combatant), "unconscious")
  );
}

function retaliationBindingTriggered(
  binding: CharacterProcedureBinding,
  reactorId: CombatantId,
  frame: BattleInterruptCheckpointInput,
): boolean {
  const trigger = retaliationReactionAttackTrigger(binding);
  return (
    trigger !== null &&
    damageTakenReactionTriggerMatches(
      { trigger, reactorId, sourceProcedureRef: binding.procedureRef },
      frame,
    )
  );
}
