import type { BattleBlindsight } from "../battle-state-execution.ts";
export { interruptedProcedureSubject } from "./subject-continuation-phase.ts";
export {
  attackDamageContinuationConcentrationFrame,
  interruptCheckpointFrame,
  interruptChoices,
  interruptWindowProgress,
  interruptedProcedureSupportsAttackDamageChanges,
  maybeOpenInterruptWindow,
  maybeOpenSpellCastInterruptWindowWithTriggeredSpellChoices,
  openAfterDamageSequenceInterruptWindow,
  openBattleInterruptWindow,
  opportunityAttackReactionChoices,
  readiedMovementReactionChoices,
  readiedSpellReactionChoices,
  retaliationReactionAttackChoices,
  spendReaction,
  type BattleInterruptWindowProgress,
  type BattleOpenedInterruptWindowResult,
} from "./interrupt-execution.ts";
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
import { CombatantId } from "../identity.ts";
import { type AdmittedReplayContinuationSubject } from "./replay-continuation.ts";
import type { SpellProcedureExecutionRegistry } from "./spell-procedure-profiles/execution-registry.ts";
import type { BattleAttackRouteResolvers } from "./attack-resolvers.ts";
import type {
  AdmittedBattleResolutionInput,
  BattleInterruptRouteOptions,
  BattleFill,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
export declare function resolveAdmittedBattleSubject(
  input: AdmittedBattleResolutionInput,
  executionRegistry: SpellProcedureExecutionRegistry,
  attackResolvers: BattleAttackRouteResolvers,
  interruptRouteOptions?: BattleInterruptRouteOptions,
): BattleResolutionResult;
export declare function resolveAdmittedReplayContinuationSubject(
  admitted: AdmittedReplayContinuationSubject,
  executionRegistry: SpellProcedureExecutionRegistry,
  attackResolvers: BattleAttackRouteResolvers,
  battleBlindsight?: BattleBlindsight,
): BattleResolutionResult;
export declare function resolveBattleInterrupt(
  input: {
    readonly state: BattleState;
    readonly battleBlindsight?: BattleBlindsight;
    readonly fill: Extract<
      BattleFill,
      {
        readonly kind: "interruptDecision";
      }
    >;
  },
  executionRegistry: SpellProcedureExecutionRegistry,
  attackResolvers: BattleAttackRouteResolvers,
): BattleResolutionResult;
export declare function endTurn(
  input: {
    readonly state: BattleState;
    readonly actorId: CombatantId;
    readonly fills?: readonly BattleFill[];
  },
  executionRegistry: SpellProcedureExecutionRegistry,
  attackResolvers: BattleAttackRouteResolvers,
): BattleResolutionResult;
export {
  battleAttackHostParticipantId,
  attackDamageInterruptionFrame,
  attackDamageEventAfterPendingReduction,
  attackDamageEventAfterPendingReductions,
  attackDamageEventAmountBeforeTargetAdjustments,
  attackDamageEventAmountForTarget,
  attackDamageEventEntries,
  attackDamageEventWithEntries,
  attackFillsForAttackHitReplay,
  damageAmountByTypeEntriesAfterScalarReduction,
} from "./attack-damage-events.ts";
export {
  attackDamageReductionRedirectResource,
  attackDamageReductionRedirectResourceAvailable,
  attackDamageReductionZeroDamageRedirectHoles,
  attackDamageReductionZeroDamageRedirectSelection,
  attackDamageReductionZeroDamageRedirectTargetChoices,
  hasAttackDamageReductionRedirectTargetSpatialFact,
  resolveAttackDamageReductionZeroDamageRedirectAfterReduction,
  spendAttackDamageReductionRedirectResource,
} from "./attack-damage-redirect.ts";
