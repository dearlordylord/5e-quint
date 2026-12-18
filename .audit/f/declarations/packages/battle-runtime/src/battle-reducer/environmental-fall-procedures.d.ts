import type { BattleSubject } from "../battle-subjects.ts";
import type {
  BattleActDiscoveryCandidate,
  BattleFill,
  BattleFlySpeedGrantEndFallCleanupFrame,
  BattleGrantedFlightEndDispositionHole,
  FlyEndCanStopFallReason,
  FlySpeedGrantEndFallWitness,
  BattleFallingCreatureMitigationTriggerFact,
  BattleFallingCreatureMitigationLandingResult,
  BattleFallDamageLandingResult,
  BattleFallDamageLandingHole,
  BattleFallDamageLandingMitigationFrame,
  BattleRawFallDamage,
  BattleResolutionResult,
  BattleSnapshot,
  BattleState,
  EndedFlySpeedGrantSource,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
export declare function openCreatureFallsInterruptWindow(input: {
  readonly state: BattleState;
  readonly fallingCreatureId: CombatantId;
  readonly reactionSpellTargetFacts: readonly BattleFallingCreatureMitigationTriggerFact[];
}): BattleResolutionResult;
export type {
  FlyEndCanStopFallReason,
  FlySpeedGrantEndFallWitness,
} from "../battle-state-execution.ts";
export type FlySpeedGrantEndFallWitnessResult =
  | {
      readonly tag: "notAloft";
      readonly state: BattleState;
      readonly snapshot: BattleSnapshot;
      readonly targetId: CombatantId;
      readonly endedGrant: EndedFlySpeedGrantSource;
    }
  | {
      readonly tag: "canStopFall";
      readonly state: BattleState;
      readonly snapshot: BattleSnapshot;
      readonly targetId: CombatantId;
      readonly endedGrant: EndedFlySpeedGrantSource;
      readonly reason: FlyEndCanStopFallReason;
    }
  | {
      readonly tag: "falls";
      readonly state: BattleState;
      readonly snapshot: BattleSnapshot;
      readonly targetId: CombatantId;
      readonly endedGrant: EndedFlySpeedGrantSource;
      readonly reaction: BattleResolutionResult;
    }
  | {
      readonly tag: "invalid";
      readonly state: BattleState;
      readonly snapshot: BattleSnapshot;
      readonly reason:
        | "missingCombatant"
        | "cleanupFrameMissing"
        | "effectStillActive";
      readonly message: string;
    };
type ResolveGrantedFlightEndSubject = Extract<
  BattleSubject,
  {
    readonly command: "resolveGrantedFlightEnd";
  }
>;
export declare function grantedFlightEndDispositionHole(
  frame: BattleFlySpeedGrantEndFallCleanupFrame,
): BattleGrantedFlightEndDispositionHole;
export declare function resolveGrantedFlightEndSubject(input: {
  readonly state: BattleState;
  readonly subject: ResolveGrantedFlightEndSubject;
  readonly frame: BattleFlySpeedGrantEndFallCleanupFrame;
  readonly fills: readonly BattleFill[];
}): BattleResolutionResult;
export declare function resolveFlySpeedGrantEndFallCleanup(input: {
  readonly state: BattleState;
  readonly targetId: CombatantId;
  readonly witness: FlySpeedGrantEndFallWitness;
}): FlySpeedGrantEndFallWitnessResult;
export declare function resolveFallingCreatureMitigationLanding(input: {
  readonly state: BattleState;
  readonly targetId: CombatantId;
}): BattleFallingCreatureMitigationLandingResult;
export declare function fallDamageLandingHole(
  frame: BattleFallDamageLandingMitigationFrame,
): BattleFallDamageLandingHole;
export declare function spellMitigatedFallLandingActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[];
export declare function resolveFallDamageLandingSubject(input: {
  readonly state: BattleState;
  readonly subject: Extract<
    BattleSubject,
    {
      readonly command: "resolveFallDamageLanding";
    }
  >;
  readonly frame: BattleFallDamageLandingMitigationFrame | null;
  readonly fills: readonly BattleFill[];
}): BattleResolutionResult;
export declare function resolveFallDamageLanding(input: {
  readonly state: BattleState;
  readonly targetId: CombatantId;
  readonly fallDamage: BattleRawFallDamage;
}): BattleFallDamageLandingResult;
