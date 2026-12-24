import type { BoundSupportedAttackActionOption } from "../battle-action-options.ts";
import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import type {
  AdmittedMonkFocusFlurryOfBlowsStrikeBattleResolutionInput,
  AttackBattleResolutionInput,
  BattleInterruptRouteOptions,
  BattleAttackHostSubject,
  BattleAttackHitUsesAfterDamage,
  BattleFill,
  BattleFollowUpAttackFrame,
  BattlePrimaryAttackFollowUp,
  BattlePrimaryAttackFollowUpFrame,
  BattlePrimaryHitAfterHordeBreaker,
  BattleResolutionResult,
  BattleResolutionInputForSubject,
  BattleShovePushOutcome,
  BattleState,
} from "../battle-state-execution.ts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { CombatantId } from "../identity.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import type { ActionJournalRun, ActionJournalToRun } from "./action-journal.ts";
import type { SettleAttackDamage } from "./marked-secondary-damage.ts";

export type BattleAttackContinuationResolutionInput = {
  readonly state: BattleState;
  readonly subject: BattleAttackHostSubject;
  readonly firstTargetId: CombatantId;
  readonly attack: BoundSupportedAttackActionOption;
  readonly fills: readonly BattleFill[];
  readonly handledInterruptTrigger: BattleInterruptTrigger | undefined;
  /** The session's senses, for the rolls of the attacks that follow. */
  readonly battleObserverSenses: BattleObserverSenses | undefined;
  /** The pushes of the hit's order before the work this resumes. */
  readonly shovePushesBeforeDamage?: ReadonlyNonEmptyArray<BattleShovePushOutcome>;
  /**
   * What the attack's hit left for once its damage is dealt, when that work
   * waited for a Reaction to the damage or a follow-up attack: the things its
   * order put after the damage (or after that follow-up attack), then Slow.
   */
  readonly hitUsesAfterDamage?: BattleAttackHitUsesAfterDamage;
  readonly primaryHitAfterHordeBreaker?: BattlePrimaryHitAfterHordeBreaker;
  /** The run of the journaled action this work is part of. */
  readonly journalRun?: ActionJournalRun;
};

export type BattleAttackResolvers = {
  readonly resolveAttack: (
    input: AttackBattleResolutionInput,
  ) => BattleResolutionResult;
  /** The Attack action run from its journal, its Reaction windows nested in it. */
  readonly resolveJournaledAttack: (
    input: AttackBattleResolutionInput,
    journal: ActionJournalToRun,
  ) => BattleResolutionResult;
  readonly resolveWeaponMasteryCleaveContinuation: (
    input: BattleAttackContinuationResolutionInput,
  ) => BattleResolutionResult;
  readonly resolveHuntersPreyHordeBreakerContinuation: (
    input: BattleAttackContinuationResolutionInput,
  ) => BattleResolutionResult;
  readonly resolveAttackHitUsesAfterDamageContinuation: (
    input: BattleAttackContinuationResolutionInput & {
      readonly hitUsesAfterDamage: BattleAttackHitUsesAfterDamage;
    },
  ) => BattleResolutionResult;
  /** The primary attack's work after its damage, once a Reaction to it has had its turn. */
  readonly resolvePrimaryAttackFollowUp: (input: {
    readonly state: BattleState;
    readonly work: BattlePrimaryAttackFollowUp;
    readonly handledInterruptTrigger: BattleInterruptTrigger | undefined;
    readonly battleObserverSenses: BattleObserverSenses | undefined;
    readonly journalRun?: ActionJournalRun;
  }) => BattleResolutionResult;
  /** The answers to a question that work asked, resumed from its frame. */
  readonly resumePrimaryAttackFollowUp: (input: {
    readonly state: BattleState;
    readonly frame: BattlePrimaryAttackFollowUpFrame;
    readonly fills: readonly BattleFill[];
    readonly battleObserverSenses: BattleObserverSenses | undefined;
  }) => BattleResolutionResult;
  /**
   * The answers to a question that Cleave's or Horde Breaker's attack asked,
   * resumed from its frame.
   */
  readonly resumeFollowUpAttack: (input: {
    readonly state: BattleState;
    readonly frame: BattleFollowUpAttackFrame;
    readonly fills: readonly BattleFill[];
    readonly battleObserverSenses: BattleObserverSenses | undefined;
  }) => BattleResolutionResult;
};

/**
 * What an interrupted procedure resumes its attacks with: the resolvers, and
 * the session's senses that the later attack rolls read.
 */
export type BattleAttackExecution = {
  readonly resolvers: BattleAttackResolvers;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
  /**
   * The run of the journaled action this work is part of: its windows are
   * calls inside the run, and its questions wait on the journal, not on a
   * frame of their own.
   */
  readonly journalRun?: ActionJournalRun;
  /**
   * How the journaled attack settles its own damage: with the answers to its
   * marked secondary damage, which are kept apart from the attack's others.
   */
  readonly settleDamage?: SettleAttackDamage;
};

export type BattleAttackRouteResolvers = BattleAttackResolvers & {
  readonly resolveMonkFocusFlurryOfBlowsStrike: (
    input: AdmittedMonkFocusFlurryOfBlowsStrikeBattleResolutionInput,
  ) => BattleResolutionResult;
  readonly resolvePactOfTheChainFamiliarReactionAttack: (
    input: BattleResolutionInputForSubject<
      Extract<
        import("../battle-subjects.ts").BattleSubject,
        { readonly tag: "companionAttack" }
      >
    > &
      BattleInterruptRouteOptions,
  ) => BattleResolutionResult;
};

/**
 * What follows the primary attack once its damage, if any, is dealt and a
 * Reaction to it has had its turn: the hit's work after its damage (the
 * things its order put after the damage, follow-up attacks among them, then
 * Slow) when it left any; otherwise Horde Breaker can still follow a miss.
 * That Horde Breaker attack starts with no Reaction window handled: a window
 * that had its turn belonged to the first attack, not to this one.
 */
export function resolveAttackFollowUpContinuations(
  attackResolvers: Pick<
    BattleAttackResolvers,
    | "resolveHuntersPreyHordeBreakerContinuation"
    | "resolveAttackHitUsesAfterDamageContinuation"
  >,
  input: BattleAttackContinuationResolutionInput,
): BattleResolutionResult {
  const { hitUsesAfterDamage } = input;
  return hitUsesAfterDamage === undefined
    ? attackResolvers.resolveHuntersPreyHordeBreakerContinuation({
        ...input,
        handledInterruptTrigger: undefined,
      })
    : attackResolvers.resolveAttackHitUsesAfterDamageContinuation({
        ...input,
        hitUsesAfterDamage,
      });
}
