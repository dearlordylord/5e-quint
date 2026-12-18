/**
 * A public, single-level five-foot tactical-space kernel.
 *
 * The module intentionally contains no D&D runtime, adjudicator, networking,
 * or content imports.  Its only policy is quantized square-cell geometry;
 * callers own movement costs and battle legality.
 */
import type { DistanceFeet } from "@dnd/shared/types";
export type { DistanceFeet } from "@dnd/shared/types";
declare const TERRAIN_KINDS: readonly ["ordinary", "difficult"];
export type TerrainKind = (typeof TERRAIN_KINDS)[number];
declare const BOUNDARY_OPENNESS: readonly ["open", "blocked"];
export type BoundaryOpenness = (typeof BOUNDARY_OPENNESS)[number];
declare const COVER_DEGREES: readonly [
  "none",
  "half",
  "three-quarters",
  "total",
];
export type CoverDegree = (typeof COVER_DEGREES)[number];
export type ProtectedOccupantCoverDegree = Exclude<CoverDegree, "none">;
export type BoundaryCoverDefinition =
  | Readonly<{
      readonly kind: "intervening";
      readonly degree: CoverDegree;
    }>
  | Readonly<{
      readonly kind: "protected-occupant";
      readonly degree: ProtectedOccupantCoverDegree;
      readonly protectedCell: CoordinateInput;
    }>;
export declare const DIRECTIONS: readonly [
  "same-horizontal-position",
  "north",
  "north-east",
  "east",
  "south-east",
  "south",
  "south-west",
  "west",
  "north-west",
];
export type Direction = (typeof DIRECTIONS)[number];
export declare const PREVIEW_RELATION_PHASES: readonly ["before", "after"];
export type PreviewRelationPhase = (typeof PREVIEW_RELATION_PHASES)[number];
export type GeometricSight = "clear" | "blocked";
declare const tokenIdBrand: unique symbol;
declare const coordinateBrand: unique symbol;
declare const opaqueWeightBrand: unique symbol;
declare const spatialRevisionBrand: unique symbol;
declare const arenaFingerprintBrand: unique symbol;
declare const fingerprintBrand: unique symbol;
declare const arenaBrand: unique symbol;
declare const stateBrand: unique symbol;
declare const previewBrand: unique symbol;
export type TokenId = string & {
  readonly [tokenIdBrand]: true;
};
export type CoordinateInput = Readonly<{
  readonly x: number;
  readonly y: number;
}>;
export type CellCoordinate = CoordinateInput & {
  readonly [coordinateBrand]: true;
};
export type CellStepFeet = 5 & DistanceFeet;
export type OpaqueWeight = number & {
  readonly [opaqueWeightBrand]: true;
};
export type SpatialRevision = number & {
  readonly [spatialRevisionBrand]: true;
};
export type ArenaFingerprint = string & {
  readonly [arenaFingerprintBrand]: true;
};
export type StateFingerprint = string & {
  readonly [fingerprintBrand]: true;
};
export declare const CELL_SIZE_FEET: CellStepFeet;
export type CellDefinition = Readonly<{
  readonly x: number;
  readonly y: number;
  readonly terrain: TerrainKind;
}>;
export type BoundaryDefinition = Readonly<{
  readonly between: readonly [CoordinateInput, CoordinateInput];
  readonly traversal: BoundaryOpenness;
  readonly sight: BoundaryOpenness;
  readonly cover: BoundaryCoverDefinition;
}>;
export type ArenaDefinition = Readonly<{
  readonly cells: readonly CellDefinition[];
  readonly boundaries: readonly BoundaryDefinition[];
}>;
export type Arena = Readonly<{
  readonly [arenaBrand]: true;
}>;
export type SpatialState = Readonly<{
  readonly [stateBrand]: true;
}>;
export type StepPreview = Readonly<{
  readonly [previewBrand]: true;
  readonly stateFingerprint: StateFingerprint;
  readonly revision: SpatialRevision;
  readonly mover: TokenId;
  readonly step: RouteStep;
}>;
export type ArenaCell = Readonly<{
  readonly coordinate: CellCoordinate;
  readonly terrain: TerrainKind;
}>;
export type ArenaBoundary = Readonly<{
  readonly between: readonly [CellCoordinate, CellCoordinate];
  readonly traversal: BoundaryOpenness;
  readonly sight: BoundaryOpenness;
  readonly cover:
    | Readonly<{
        readonly kind: "intervening";
        readonly degree: CoverDegree;
      }>
    | Readonly<{
        readonly kind: "protected-occupant";
        readonly degree: ProtectedOccupantCoverDegree;
        readonly protectedCell: CellCoordinate;
      }>;
}>;
export type ArenaSnapshot = Readonly<{
  readonly cellSizeFeet: CellStepFeet;
  readonly fingerprint: ArenaFingerprint;
  readonly cells: readonly ArenaCell[];
  readonly boundaries: readonly ArenaBoundary[];
}>;
export type TokenPlacement = Readonly<{
  readonly token: TokenId;
  readonly coordinate: CellCoordinate;
}>;
export type SpatialSnapshot = Readonly<{
  readonly arenaFingerprint: ArenaFingerprint;
  readonly revision: SpatialRevision;
  readonly fingerprint: StateFingerprint;
  readonly placements: readonly TokenPlacement[];
}>;
export type SpatialRelation = Readonly<{
  readonly source: TokenId;
  readonly target: TokenId;
  readonly direction: Direction;
  readonly distanceFeet: DistanceFeet;
  readonly sight: GeometricSight;
  readonly cover: CoverDegree;
}>;
export type InterveningTokens = Readonly<{
  readonly source: TokenId;
  readonly target: TokenId;
  readonly tokens: readonly TokenId[];
}>;
export type ProspectiveStep = Readonly<{
  readonly from: CellCoordinate;
  readonly to: CellCoordinate;
  readonly distanceFeet: CellStepFeet;
  readonly terrain: TerrainKind;
  readonly occupants: readonly TokenId[];
}>;
export type StepEvaluation =
  | Readonly<{
      readonly tag: "passable";
      readonly weight: number;
    }>
  | Readonly<{
      readonly tag: "impassable";
    }>;
export type StepEvaluator = (step: ProspectiveStep) => StepEvaluation;
export type RouteStep = ProspectiveStep &
  Readonly<{
    readonly weight: OpaqueWeight;
  }>;
export type RoutePlan = Readonly<{
  readonly plannedAtStateFingerprint: StateFingerprint;
  readonly plannedAtRevision: SpatialRevision;
  readonly mover: TokenId;
  readonly origin: CellCoordinate;
  readonly destination: CellCoordinate;
  readonly steps: readonly RouteStep[];
  readonly distanceFeet: DistanceFeet;
  readonly weight: OpaqueWeight;
}>;
export type Result<Value, Error> =
  | Readonly<{
      readonly tag: "ok";
      readonly value: Value;
    }>
  | Readonly<{
      readonly tag: "error";
      readonly error: Error;
    }>;
export type ArenaIssue = Readonly<{
  readonly tag:
    | "invalid-arena"
    | "invalid-cells"
    | "invalid-boundaries"
    | "invalid-cell-coordinate"
    | "invalid-terrain"
    | "duplicate-cell"
    | "invalid-boundary-shape"
    | "invalid-boundary-coordinate"
    | "missing-boundary-cell"
    | "invalid-boundary-adjacency"
    | "duplicate-boundary"
    | "invalid-traversal"
    | "invalid-sight"
    | "invalid-cover"
    | "arena-span-too-large";
  readonly path: string;
  readonly message: string;
}>;
export type ArenaParseResult =
  | Readonly<{
      readonly tag: "ok";
      readonly value: Arena;
    }>
  | Readonly<{
      readonly tag: "error";
      readonly issues: readonly [ArenaIssue, ...ArenaIssue[]];
    }>;
export type TokenIdError = Readonly<{
  readonly tag: "invalid-token-id";
  readonly message: string;
}>;
export type CoordinateError = Readonly<{
  readonly tag: "invalid-coordinate";
  readonly message: string;
}>;
export type MissingCellError = Readonly<{
  readonly tag: "missing-cell";
  readonly coordinate: CellCoordinate;
}>;
export type DuplicateTokenError = Readonly<{
  readonly tag: "duplicate-token";
  readonly token: TokenId;
}>;
export type UnknownTokenError = Readonly<{
  readonly tag: "unknown-token";
  readonly token: TokenId;
}>;
export type RevisionLimitError = Readonly<{
  readonly tag: "revision-limit";
  readonly message: string;
}>;
export type PlaceTokenError =
  | CoordinateError
  | MissingCellError
  | DuplicateTokenError
  | RevisionLimitError;
export type RemoveTokenError = UnknownTokenError | RevisionLimitError;
export type OccupantsAtError = CoordinateError | MissingCellError;
export type PlacementOfError = UnknownTokenError;
export type RelationError = UnknownTokenError;
export type RestoreStateError = Readonly<{
  readonly tag: "invalid-spatial-snapshot";
  readonly message: string;
}>;
export type InvalidEvaluatorError = Readonly<{
  readonly tag: "invalid-evaluator";
  readonly message: string;
}>;
export type EvaluatorThrewError = Readonly<{
  readonly tag: "evaluator-threw";
  readonly message: string;
}>;
export type InvalidEvaluatorOutputError = Readonly<{
  readonly tag: "invalid-evaluator-output";
  readonly message: string;
}>;
export type RouteError =
  | UnknownTokenError
  | CoordinateError
  | Readonly<{
      readonly tag: "missing-destination-cell";
      readonly coordinate: CellCoordinate;
    }>
  | InvalidEvaluatorError
  | EvaluatorThrewError
  | InvalidEvaluatorOutputError
  | Readonly<{
      readonly tag: "no-route";
      readonly mover: TokenId;
      readonly destination: CellCoordinate;
    }>;
export type PreviewError =
  | CoordinateError
  | MissingCellError
  | UnknownTokenError
  | Readonly<{
      readonly tag: "not-adjacent";
      readonly from: CellCoordinate;
      readonly to: CellCoordinate;
    }>
  | Readonly<{
      readonly tag: "blocked-diagonal";
      readonly from: CellCoordinate;
      readonly to: CellCoordinate;
    }>
  | Readonly<{
      readonly tag: "blocked-step";
      readonly from: CellCoordinate;
      readonly to: CellCoordinate;
    }>
  | Readonly<{
      readonly tag: "step-impassable";
    }>
  | InvalidEvaluatorError
  | EvaluatorThrewError
  | InvalidEvaluatorOutputError;
export type CommitError =
  | Readonly<{
      readonly tag: "forged-preview";
    }>
  | Readonly<{
      readonly tag: "cross-arena-preview";
    }>
  | RevisionLimitError
  | StalePreviewError;
export type StalePreviewCause =
  | Readonly<{
      readonly tag: "state-changed";
    }>
  | Readonly<{
      readonly tag: "mover-missing";
      readonly mover: TokenId;
    }>
  | Readonly<{
      readonly tag: "mover-origin-changed";
      readonly mover: TokenId;
      readonly expected: CellCoordinate;
      readonly actual: CellCoordinate;
    }>;
export type StalePreviewError = Readonly<{
  readonly tag: "stale-preview";
  readonly cause: StalePreviewCause;
  readonly expectedFingerprint: StateFingerprint;
  readonly actualFingerprint: StateFingerprint;
  readonly expectedRevision: SpatialRevision;
  readonly actualRevision: SpatialRevision;
}>;
export type PreviewRelationError =
  | Readonly<{
      readonly tag: "forged-preview";
    }>
  | UnknownTokenError;
export declare function parseTokenId(
  input: unknown,
): Result<TokenId, TokenIdError>;
export declare function parseCoordinate(
  input: unknown,
): Result<CellCoordinate, CoordinateError>;
export declare function parseArena(input: unknown): ArenaParseResult;
export declare function arenaSnapshot(arena: Arena): ArenaSnapshot;
export declare function createState(arena: Arena): SpatialState;
export declare function snapshot(state: SpatialState): SpatialSnapshot;
export declare function restoreState(
  arenaEvidence: ArenaSnapshot,
  stateEvidence: SpatialSnapshot,
): Result<SpatialState, RestoreStateError>;
export declare function placeToken(
  state: SpatialState,
  token: TokenId,
  coordinate: CellCoordinate,
): Result<SpatialState, PlaceTokenError>;
export declare function removeToken(
  state: SpatialState,
  token: TokenId,
): Result<SpatialState, RemoveTokenError>;
export declare function occupantsAt(
  state: SpatialState,
  coordinate: CellCoordinate,
): Result<readonly TokenId[], OccupantsAtError>;
export declare function placementOf(
  state: SpatialState,
  token: TokenId,
): Result<TokenPlacement, PlacementOfError>;
export declare function relationBetween(
  state: SpatialState,
  source: TokenId,
  target: TokenId,
): Result<SpatialRelation, RelationError>;
/** Returns tokens whose occupied cell interior is crossed between two tokens. */
export declare function interveningTokens(
  state: SpatialState,
  source: TokenId,
  target: TokenId,
): Result<InterveningTokens, RelationError>;
export declare function renderRelation(relation: SpatialRelation): string;
export declare const physicalDistanceEvaluator: StepEvaluator;
export declare function planRoute(
  state: SpatialState,
  mover: TokenId,
  destination: CellCoordinate,
  evaluateStep: StepEvaluator,
): Result<RoutePlan, RouteError>;
export declare function renderRoute(plan: RoutePlan): string;
export declare function previewStep(
  state: SpatialState,
  mover: TokenId,
  destination: CellCoordinate,
  evaluateStep: StepEvaluator,
): Result<StepPreview, PreviewError>;
export declare function previewRelation(
  preview: StepPreview,
  counterpart: TokenId,
  phase: PreviewRelationPhase,
): Result<SpatialRelation, PreviewRelationError>;
export declare function commitPreview(
  state: SpatialState,
  preview: StepPreview,
): Result<SpatialState, CommitError>;
