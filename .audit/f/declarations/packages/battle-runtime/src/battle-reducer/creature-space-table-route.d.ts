import {
  type MovementFeet,
  type ReadonlyNonEmptyArray,
  type Size,
} from "@dnd/shared/types";
import type { BattleCreatureSpaceTraversalMovementFact } from "../battle-state-execution.ts";
import type { BattleTablePositionId, CombatantId } from "../identity.ts";
export type BattleCreatureSpaceSizeRelationToMover = "larger" | "notLarger";
export type BattleCreatureSpaceTableRouteDerivationInvalidReason =
  | "duplicateCreatureFootprint"
  | "occupiedRouteIncludesMoverFootprint"
  | "occupiedRouteCreatureIsNotLarger";
type OccupiedCreatureSpaceWitness =
  BattleCreatureSpaceTraversalMovementFact["occupiedSpaces"][number];
export type BattleRouteDerivedCreatureSpaceTraversalMovementFact = {
  readonly kind: "occupiedCreatureSpaceTraversal";
  readonly occupiedSpaces: ReadonlyNonEmptyArray<OccupiedCreatureSpaceWitness>;
  readonly destination: BattleCreatureSpaceTraversalMovementFact["destination"];
};
export type BattleCreatureSpaceTableRoute = {
  readonly positionsEnteredBeforeDestination: readonly BattleTablePositionId[];
  readonly destination: {
    readonly positionId: BattleTablePositionId;
  };
};
export type BattleCreatureSpaceOccupantFootprintFact = {
  readonly occupantId: CombatantId;
  readonly creatureSizeRelationToMover: BattleCreatureSpaceSizeRelationToMover;
  readonly occupiedPositions: ReadonlyNonEmptyArray<BattleTablePositionId>;
};
export type BattleCreatureSpaceTableRouteDerivationInput = {
  readonly moverId: CombatantId;
  readonly route: BattleCreatureSpaceTableRoute;
  readonly occupiedCreatureFootprints: readonly BattleCreatureSpaceOccupantFootprintFact[];
};
export type BattleCreatureSpaceTableRouteDerivationResult =
  | {
      readonly tag: "movementFact";
      readonly creatureSpaceTraversal: BattleRouteDerivedCreatureSpaceTraversalMovementFact;
    }
  | {
      readonly tag: "noOccupiedCreatureSpaceTraversal";
    }
  | {
      readonly tag: "invalid";
      readonly reason: BattleCreatureSpaceTableRouteDerivationInvalidReason;
      readonly message: string;
    };
export type BattleOrdinaryMovementRouteOccupant =
  | {
      readonly kind: "livingCreature";
      readonly occupantId: CombatantId;
      readonly creatureSize: Size;
      readonly incapacitated: boolean;
      readonly allyOfMover: boolean;
      readonly occupiedPositions: ReadonlyNonEmptyArray<BattleTablePositionId>;
    }
  | {
      readonly kind: "corpse";
      readonly tokenId: CombatantId;
      readonly occupiedPositions: ReadonlyNonEmptyArray<BattleTablePositionId>;
    };
export type BattleOrdinaryMovementTableRouteResult =
  | {
      readonly tag: "routeFacts";
      readonly difficultTerrainSteps: readonly {
        readonly positionId: BattleTablePositionId;
        readonly distanceFeet: MovementFeet;
      }[];
      readonly creatureSpaceTraversal?: BattleRouteDerivedCreatureSpaceTraversalMovementFact;
    }
  | {
      readonly tag: "invalid";
      readonly reason:
        | "livingCreatureBlocksTraversal"
        | "livingCreatureDestination"
        | "corpseDestinationUnsupported";
      readonly tokenId: CombatantId;
      readonly message: string;
    };
export declare function deriveOrdinaryMovementTableRouteFacts(input: {
  readonly moverId: CombatantId;
  readonly moverSize: Size;
  readonly route: {
    readonly positionsEnteredBeforeDestination: readonly {
      readonly positionId: BattleTablePositionId;
      readonly distanceFeet: MovementFeet;
    }[];
    readonly destination: {
      readonly positionId: BattleTablePositionId;
      readonly distanceFeet: MovementFeet;
    };
  };
  readonly occupants: readonly BattleOrdinaryMovementRouteOccupant[];
}): BattleOrdinaryMovementTableRouteResult;
export declare function deriveCreatureSpaceTraversalMovementFactFromTableRoute(
  input: BattleCreatureSpaceTableRouteDerivationInput,
): BattleCreatureSpaceTableRouteDerivationResult;
export {};
