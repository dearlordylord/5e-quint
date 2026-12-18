import type {
  BattleActDiscoveryCandidate,
  AdmittedBattleResolutionInput,
  BattleFill,
  BattleHandledInterruptOccurrence,
  BattleInterruptedProcedure,
  BattleResolutionInput,
  BattleResolutionResult,
  BattleState,
  BattleInterruptRouteOptions,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import {
  openCreatureFallsInterruptWindow as openCreatureFallsInterruptWindowStateOnly,
  resolveFallDamageLanding as resolveFallDamageLandingStateOnly,
  resolveFallingCreatureMitigationLanding as resolveFallingCreatureMitigationLandingStateOnly,
  resolveFlySpeedGrantEndFallCleanup as resolveFlySpeedGrantEndFallCleanupStateOnly,
} from "./battle-reducer/environmental-fall-procedures.ts";
import {
  resolveAdmittedCompanionReappearanceSubject as resolveAdmittedCompanionReappearanceSubjectStateOnly,
  shareSpawnedCompanionSenses as shareSpawnedCompanionSensesStateOnly,
} from "./battle-reducer/companion-lifecycle-procedures.ts";
import { snapshotBattle as snapshotBattleFromState } from "./battle-reducer/battle-snapshot.ts";
import type { SpawnedCompanionWithinCommunicationRangeFact } from "./companion-communication.ts";
import type { CombatantId } from "./identity.ts";
export declare function resolveAdmittedBattleSubject(
  input: AdmittedBattleResolutionInput,
  options?: BattleInterruptRouteOptions,
): BattleResolutionResult;
type BattleInterruptDecisionFill = Extract<
  BattleFill,
  {
    readonly kind: "interruptDecision";
  }
>;
export declare function resolveBattleInterrupt({
  state,
  fill,
}: {
  readonly state: BattleState;
  readonly fill: BattleInterruptDecisionFill;
}): BattleResolutionResult;
export declare function resolveBattleInterruptForRuntimeSession(
  session: import("./battle-runtime-context.ts").BattleRuntimeSession,
  fill: BattleInterruptDecisionFill,
): BattleResolutionResult;
export declare function resolveAdmittedCompanionReappearanceSubject(
  input: Parameters<
    typeof resolveAdmittedCompanionReappearanceSubjectStateOnly
  >[0],
): BattleResolutionResult;
export declare function endTurn(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly fills?: readonly BattleFill[];
}): BattleResolutionResult;
export declare function deliverTouchSpellThroughSpawnedCompanion(input: {
  readonly state: BattleState;
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "actionSpell" | "bonusActionSpell";
    }
  >;
  readonly fills: BattleResolutionInput["fills"];
  readonly fact: SpawnedCompanionWithinCommunicationRangeFact;
}): BattleResolutionResult;
export declare function shareSpawnedCompanionSenses(
  input: Parameters<typeof shareSpawnedCompanionSensesStateOnly>[0],
): BattleResolutionResult;
export declare function openCreatureFallsInterruptWindow(
  input: Parameters<typeof openCreatureFallsInterruptWindowStateOnly>[0],
): BattleResolutionResult;
export declare function resolveFallingCreatureMitigationLanding(
  input: Parameters<typeof resolveFallingCreatureMitigationLandingStateOnly>[0],
): ReturnType<typeof resolveFallingCreatureMitigationLandingStateOnly>;
export declare function resolveFallDamageLanding(
  input: Parameters<typeof resolveFallDamageLandingStateOnly>[0],
): ReturnType<typeof resolveFallDamageLandingStateOnly>;
export declare function resolveFlySpeedGrantEndFallCleanup(
  input: Parameters<typeof resolveFlySpeedGrantEndFallCleanupStateOnly>[0],
): ReturnType<typeof resolveFlySpeedGrantEndFallCleanupStateOnly>;
export declare function resolveReplayContinuationFromState(
  state: BattleState,
  continuation: Extract<
    BattleInterruptedProcedure,
    {
      readonly kind: "replay";
    }
  >,
  handledInterruptOccurrence: BattleHandledInterruptOccurrence,
  fills: readonly BattleFill[],
): BattleResolutionResult;
export declare function discoverBattleActCandidates(
  state: BattleState,
): readonly BattleActDiscoveryCandidate[];
export declare function battleSnapshotProjection(state: BattleState): {
  readonly snapshot: ReturnType<typeof snapshotBattleFromState>;
};
export declare function snapshotBattle(
  state: BattleState,
): ReturnType<typeof snapshotBattleFromState>;
export declare function completeBattleResolution(
  result: BattleResolutionResult,
): BattleResolutionResult;
export {};
