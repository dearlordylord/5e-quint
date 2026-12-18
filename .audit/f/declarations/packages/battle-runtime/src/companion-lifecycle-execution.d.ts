import { Hp } from "@dnd/shared/types";
import type {
  BattleDroppedObjectOutcome,
  BattleAmmunitionStock,
  BattleResolutionResult,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleStatBlockExecutionSource } from "./stat-block-execution-state.ts";
import type { AdmittedSpawnedCompanionReappearance } from "./companion-admission-state.ts";
import type { CombatantId, InitiativeScore } from "./identity.ts";
import {
  type BattleCompanionCurrentHitPoints,
  type BattleCompanionHitPoints,
  type BattleCompanionIdentity,
  type BattleCompanionPlacement,
  type BattleCompanionPresentState,
  type BattleCompanionProtocol,
  type BattleCompanionFormAccess,
  type BattleCompanionStoredForm,
  type BattleCompanionTemporarilyDismissedState,
} from "./companion-state.ts";
import type { SpawnedCompanionCreatureTypeOverride } from "@dnd/shared/game-facts";
import type { BattleReducerRouteEvents } from "./battle-reducer/reducer-route-protocol.ts";
export type SpawnedCompanionOwnerInput = {
  readonly state: BattleState;
  readonly casterId: CombatantId;
};
export type SpawnedCompanionLifecycleInputBase = SpawnedCompanionOwnerInput & {
  readonly heldObjectIds?: readonly BattleDroppedObjectOutcome["objectId"][];
};
export type AdmittedSpawnedCompanionReappearanceInput = {
  readonly admission: AdmittedSpawnedCompanionReappearance;
  readonly initiative: InitiativeScore;
  readonly placement: Extract<
    BattleCompanionPlacement,
    {
      readonly kind: "unoccupiedSpaceWithin30Feet";
    }
  >;
};
export declare function spawnedCompanionPresentState(input: {
  readonly form: BattleCompanionFormAccess;
  readonly combatantId: CombatantId;
  readonly identity: BattleCompanionIdentity;
  readonly protocol: BattleCompanionProtocol;
  readonly creatureTypeOverride: SpawnedCompanionCreatureTypeOverride;
  readonly placement: BattleCompanionPlacement;
  readonly ownerId: CombatantId;
}): BattleCompanionPresentState;
export declare function spawnedCompanionTemporarilyDismissedState(input: {
  readonly storedForm: BattleCompanionStoredForm;
  readonly identity: BattleCompanionIdentity;
  readonly protocol: BattleCompanionProtocol;
  readonly creatureTypeOverride: SpawnedCompanionCreatureTypeOverride;
  readonly hitPoints: BattleCompanionHitPoints;
  readonly ammunitionStocks: readonly BattleAmmunitionStock[];
  readonly reactionAvailable: boolean;
  readonly reappearanceCombatantId: CombatantId;
  readonly ownerId: CombatantId;
}): BattleCompanionTemporarilyDismissedState;
export declare function presentSpawnedCompanionHitPoints(
  state: BattleState,
  familiarId: CombatantId | undefined,
): BattleCompanionHitPoints | string;
export declare function spawnedCompanionCurrentHitPoints(
  currentHp: Hp,
): BattleCompanionCurrentHitPoints | string;
export declare function temporarilyDismissSpawnedCompanion(
  input: SpawnedCompanionLifecycleInputBase,
): BattleResolutionResult;
export declare function permanentlyDismissSpawnedCompanion(
  input: SpawnedCompanionOwnerInput,
): BattleResolutionResult;
export declare function reappearAdmittedTemporarilyDismissedSpawnedCompanion(
  input: AdmittedSpawnedCompanionReappearanceInput,
): BattleResolutionResult;
export declare function applySpawnedCompanionZeroHitPointDisappearance(input: {
  readonly state: BattleState;
  readonly familiarId: CombatantId;
  readonly heldObjectIds?: readonly BattleDroppedObjectOutcome["objectId"][];
}): BattleResolutionResult;
export declare function withSpawnedCompanionCombatant(input: {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly familiarId: CombatantId;
  readonly familiar: BattleCompanionPresentState;
  readonly initiative: InitiativeScore;
  readonly combatantAdmission: import("./stat-block-combatant-execution-state.ts").AdmittedBattleStatBlockCombatant;
  readonly currentHp?: Hp;
  readonly tempHp?: Hp;
  readonly ammunitionStocks: readonly import("./battle-state-execution.ts").BattleAmmunitionStock[];
  readonly reactionAvailable: boolean;
}):
  | {
      readonly tag: "resolved";
      readonly state: BattleState;
    }
  | Extract<
      BattleResolutionResult,
      {
        readonly tag: "invalid";
      }
    >;
export declare function familiarStatBlockWithCreatureTypeOverride(input: {
  readonly statBlock: BattleStatBlockExecutionSource;
  readonly creatureTypeOverride: SpawnedCompanionCreatureTypeOverride;
}): BattleStatBlockExecutionSource;
export declare function familiarMaxHp(
  statBlock: BattleStatBlockExecutionSource,
): Hp | string;
export declare function spawnedCompanionIdentityIssue(
  state: BattleState,
  casterId: CombatantId,
  familiarId: CombatantId,
): string | null;
export type SpawnedCompanionIdentityIssue =
  | {
      readonly tag: "casterCollision";
      readonly casterId: CombatantId;
      readonly familiarId: CombatantId;
    }
  | {
      readonly tag: "ownedByAnotherCaster";
      readonly familiarId: CombatantId;
      readonly existingOwnerId: CombatantId;
    }
  | {
      readonly tag: "ordinaryCombatantCollision";
      readonly familiarId: CombatantId;
    };
export declare function spawnedCompanionIdentityIssueFacts(
  state: BattleState,
  casterId: CombatantId,
  familiarId: CombatantId,
): SpawnedCompanionIdentityIssue | null;
export declare function spawnedCompanionIdentityIssueMessage(
  issue: SpawnedCompanionIdentityIssue,
): string;
export declare function spendSpawnedCompanionMagicAction(
  state: BattleState,
  casterId: CombatantId,
  actionLabel: string,
):
  | {
      readonly tag: "resolved";
      readonly state: BattleState;
    }
  | Extract<
      BattleResolutionResult,
      {
        readonly tag: "invalid";
      }
    >;
export declare function resolvedSpawnedCompanionResult(
  state: BattleState,
  droppedObjects: readonly BattleDroppedObjectOutcome[],
  routeEvents?: BattleReducerRouteEvents,
): Extract<
  BattleResolutionResult,
  {
    readonly tag: "resolved";
  }
>;
export declare function invalidSpawnedCompanionResult(
  state: BattleState,
  reason: Extract<
    BattleResolutionResult,
    {
      readonly tag: "invalid";
    }
  >["reason"],
  message: string,
): Extract<
  BattleResolutionResult,
  {
    readonly tag: "invalid";
  }
>;
