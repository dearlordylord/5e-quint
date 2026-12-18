import { type BattleDeferredMarkedSecondaryDamage } from "./marked-secondary-damage.ts";
import {
  type BattleAttackHitUsesAfterDamage,
  type BattleMarkedSecondaryAfterPrimaryFrame,
  type BattlePrimaryAttackFollowUp,
} from "../battle-state-execution.ts";
import type { BoundSupportedAttackActionOption } from "../battle-action-options.ts";
import { type BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import { type BattleSubject } from "../battle-subjects.ts";
import type { BattleSpellProcedureExecution } from "../character-execution-queries.ts";
import { CombatantId, type BattleProcedureExecutionRef } from "../identity.ts";
import type { CharacterProcedureBinding } from "../character-execution-vocabulary.ts";
import type { DamageTakenReactionTrigger } from "../damage-taken-reaction-trigger.ts";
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
import type { BattleAttackResolvers } from "./attack-resolvers.ts";
export declare function openBattleInterruptWindow(input: {
  readonly state: BattleState;
  readonly frame: BattleInterruptCheckpoint;
}): BattleState;
export declare function interruptCheckpointFrame(
  frame: BattleInterruptCheckpoint,
): BattleInterruptCheckpointFrame;
export declare function spendReaction(
  state: BattleState,
  reactorId: CombatantId,
): BattleState;
export declare function openAfterDamageSequenceInterruptWindow(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly events: readonly BattleAfterDamageEvent[];
  readonly deferredMarkedSecondary?: BattleDeferredMarkedSecondaryDamage;
  readonly shovePushesBeforeDamage?: BattlePrimaryAttackFollowUp["shovePushesBeforeDamage"];
  readonly objectDamages: readonly BattleObjectDamageOutcome[];
  readonly objectIgnitions: readonly BattleObjectIgnitionOutcome[];
  readonly droppedObjects: readonly BattleDroppedObjectOutcome[];
  readonly handledInterruptTrigger: BattleInterruptTrigger | undefined;
}): BattleResolutionResult;
/**
 * The primary attack's work left once a Reaction to its damage has had its
 * turn: no damage is left to react to, only the work itself.
 */
export declare function primaryAttackAfterDamageWork(
  work: BattlePrimaryAttackFollowUp,
): Extract<
  BattleInterruptedProcedure,
  {
    readonly kind: "afterDamageSequenceWithPrimaryAttackFollowUp";
  }
>;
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
  readonly attackResolvers: BattleAttackResolvers;
  /** What the attack's hit left for once a Reaction to its damage has had its turn. */
  readonly shovePushesBeforeDamage?: BattlePrimaryAttackFollowUp["shovePushesBeforeDamage"];
  readonly hordeBreakerDamage?: BattlePrimaryAttackFollowUp["hordeBreakerDamage"];
  readonly hitUsesAfterDamage?: BattleAttackHitUsesAfterDamage;
};
export declare function openPrimaryAttackAfterDamageSequenceInterruptWindow(
  input: PrimaryAttackAfterDamageSequenceInput,
): BattleResolutionResult;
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
export declare function maybeOpenSaveFailedAtPrimaryAttackDamageWindow(
  input: PrimaryAttackAfterDamageSequenceInput & {
    readonly failedSave: SaveFailedAtDamage;
  },
): Extract<
  BattleResolutionResult,
  {
    readonly tag: "needsHoles";
  }
> | null;
export declare function resumeMarkedSecondaryAfterPrimary(
  state: BattleState,
  continuation: BattleMarkedSecondaryAfterPrimaryFrame["continuation"],
  fills: readonly BattleFill[],
  attackResolvers: BattleAttackResolvers,
): BattleResolutionResult;
export declare function attackDamageContinuationConcentrationFrame(
  continuation: BattleAttackDamageContinuationWithoutConcentration,
  handledInterruptTrigger: BattleInterruptTrigger,
): BattleAttackDamageContinuationConcentrationFrame;
export declare function attackDamageContinuationRepeatSaveFrame(
  continuation: BattleAttackDamageContinuationWithoutConcentration,
  handledInterruptTrigger: BattleInterruptTrigger,
): BattleAttackDamageContinuationRepeatSaveFrame;
export declare function interruptedProcedureSupportsAttackDamageChanges(
  procedure: BattleInterruptedProcedure,
): procedure is Extract<
  BattleInterruptedProcedure,
  {
    readonly kind: "replay";
    readonly parentPosition?: never;
    readonly glyphStoredSpellReleaseReplay?: never;
  }
>;
export type BattleOpenedInterruptWindowResult = Extract<
  BattleResolutionResult,
  {
    readonly tag: "needsHoles";
  }
> & {
  readonly frontier: BattleInterruptDecisionFrontier;
};
export type BattleInterruptWindowProgress =
  | {
      readonly tag: "checkpointPreparationFailed";
      readonly result: Extract<
        BattleResolutionResult,
        {
          readonly tag: "invalid";
        }
      >;
    }
  | {
      readonly tag: "interruptionsCleared";
    }
  | {
      readonly tag: "windowOpened";
      readonly result: BattleOpenedInterruptWindowResult;
    };
export declare function interruptWindowProgress(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
  handledInterruptTrigger: BattleInterruptTrigger | undefined,
): BattleInterruptWindowProgress;
export declare function maybeOpenInterruptWindow(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
  handledInterruptTrigger: BattleInterruptTrigger | undefined,
): Extract<
  BattleResolutionResult,
  {
    readonly tag: "needsHoles";
  }
> | null;
export declare function maybeOpenSpellCastInterruptWindowWithTriggeredSpellChoices(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
  handledInterruptTrigger: BattleInterruptTrigger | undefined,
): Extract<
  BattleResolutionResult,
  {
    readonly tag: "needsHoles";
  }
> | null;
export declare function maybeOpenPostCastReadySpellCastWindow(input: {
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
}): Extract<
  BattleResolutionResult,
  {
    readonly tag: "needsHoles";
  }
> | null;
export declare function readiedSpellReactionChoices(
  state: BattleState,
  trigger: BattleInterruptTrigger,
): readonly BattleInterruptProcedureChoice[];
export declare function readiedMovementReactionChoices(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
): readonly BattleInterruptProcedureChoice[];
export declare function readiedActionReactionChoices(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
): readonly BattleInterruptProcedureChoice[];
export declare function readiedAttackReactionChoices(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
): readonly BattleInterruptProcedureChoice[];
export declare function interruptChoices(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
): readonly BattleInterruptProcedureChoice[];
export declare function opportunityAttackReactionChoices(
  state: BattleState,
  moverId: CombatantId,
  threats: readonly BattleOpportunityAttackThreat[],
): readonly BattleInterruptProcedureChoice[];
export declare function retaliationReactionAttackChoices(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
): readonly BattleInterruptProcedureChoice[];
/**
 * The damage-taken trigger of a binding that grants a Retaliation-style
 * Reaction attack, or null for any other binding.
 */
export declare function retaliationReactionAttackTrigger(
  binding: CharacterProcedureBinding,
): DamageTakenReactionTrigger | null;
