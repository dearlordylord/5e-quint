import type { RetainedCompanionProtocol } from "@dnd/shared-algebras/companion-protocol-algebra";
import { Hp, type PositiveInteger } from "@dnd/shared/types";
import type {
  SpawnedCompanionCreatureTypeOverride,
  StatBlockId,
} from "@dnd/shared/game-facts";
import type {
  BattleTablePositionId,
  CombatantId,
  InitiativeScore,
} from "./identity.ts";
import type { BattleAmmunitionStock } from "./battle-state-execution.ts";
export type BattleCompanionDurableId = string;
export type BattleCompanionIdentity =
  | {
      readonly tag: "battleOnly";
    }
  | {
      readonly tag: "retainedBetweenBattles";
      readonly durableCompanionId: BattleCompanionDurableId;
    };
export type BattleCompanionProtocol = RetainedCompanionProtocol;
export type BattleCompanionPlacement =
  | {
      readonly kind: "unoccupiedSpaceWithinSpellRange";
      readonly positionId?: BattleTablePositionId;
    }
  | {
      readonly kind: "unoccupiedSpaceWithin30Feet";
      readonly positionId?: BattleTablePositionId;
    };
export type BattleCompanionStoredForm =
  | {
      readonly formAccess: "spawnedCompanion";
      readonly resolvedStatBlockId: StatBlockId;
    }
  | {
      readonly formAccess: "pactOfTheChain";
      readonly resolvedStatBlockId: StatBlockId;
    };
export type BattleCompanionFormAccess =
  | {
      readonly formAccess: "spawnedCompanion";
    }
  | {
      readonly formAccess: "pactOfTheChain";
    };
export type BattleCompanionCurrentHitPoints = Hp & PositiveInteger;
export type BattleCompanionHitPoints = {
  readonly currentHp: BattleCompanionCurrentHitPoints;
  readonly tempHp: Hp;
};
export type BattleCompanionAbsentEncounterResources = {
  readonly reactionAvailable: boolean;
};
export type BattleCompanionProtocolState = {
  readonly ownerId: CombatantId;
  readonly identity: BattleCompanionIdentity;
  readonly protocol: BattleCompanionProtocol;
  readonly creatureTypeOverride: SpawnedCompanionCreatureTypeOverride;
};
export type BattleCompanionPresentState = BattleCompanionFormAccess &
  BattleCompanionProtocolState & {
    readonly status: "present";
    readonly combatantId: CombatantId;
    readonly placement: BattleCompanionPlacement;
  };
export type BattleCompanionTemporarilyDismissedState =
  BattleCompanionStoredForm &
    BattleCompanionAbsentEncounterResources &
    BattleCompanionProtocolState & {
      readonly status: "temporarilyDismissed";
      readonly reappearanceCombatantId: CombatantId;
      readonly hitPoints: BattleCompanionHitPoints;
      readonly ammunitionStocks: readonly BattleAmmunitionStock[];
    };
export type BattleCompanionDisappearedAtZeroHitPointsState =
  BattleCompanionStoredForm &
    BattleCompanionAbsentEncounterResources &
    BattleCompanionProtocolState & {
      readonly status: "disappearedAtZeroHitPoints";
    };
export declare function spawnedCompanionDisappearedAtZeroHitPointsState(input: {
  readonly storedForm: BattleCompanionStoredForm;
  readonly identity: BattleCompanionIdentity;
  readonly protocol: BattleCompanionProtocol;
  readonly creatureTypeOverride: SpawnedCompanionCreatureTypeOverride;
  readonly ownerId: CombatantId;
  readonly reactionAvailable: boolean;
}): BattleCompanionDisappearedAtZeroHitPointsState;
export type BattleCompanionAbsentState =
  | BattleCompanionTemporarilyDismissedState
  | BattleCompanionDisappearedAtZeroHitPointsState;
export type BattleCompanionDismissedForeverState =
  BattleCompanionProtocolState & {
    readonly status: "dismissedForever";
  };
export type BattleCompanionState =
  | BattleCompanionPresentState
  | BattleCompanionAbsentState
  | BattleCompanionDismissedForeverState;
type BattleCompanionPresentSnapshotFields = {
  readonly companionId: CombatantId;
  readonly resolvedStatBlockId: StatBlockId;
  readonly initiative: InitiativeScore;
};
export type BattleCompanionSnapshot =
  | (Omit<BattleCompanionPresentState, "combatantId"> &
      BattleCompanionPresentSnapshotFields)
  | BattleCompanionAbsentState;
export type BattleCompanions = ReadonlyMap<CombatantId, BattleCompanionState>;
export type BattleCompanionEntry = {
  readonly ownerId: CombatantId;
  readonly companion: BattleCompanionState;
};
export declare function companionEntries(
  companions: BattleCompanions,
): readonly BattleCompanionEntry[];
export declare function findCompanionByOwner(
  companions: BattleCompanions,
  ownerId: CombatantId,
): BattleCompanionState | undefined;
export declare function findCompanionEntryByOwner(
  companions: BattleCompanions,
  ownerId: CombatantId,
): BattleCompanionEntry | undefined;
export declare function setCompanion(
  companions: BattleCompanions,
  companion: BattleCompanionState,
): BattleCompanions;
export {};
