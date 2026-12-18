import type {
  BattleIllumination,
  BattleId,
  BattleObjectDamageDisposition,
  BattleObjectId,
  BattleOrdinaryHole,
  BattleFill,
  BattleHole,
  BattleMovementSpeedKind,
  BattleRuntimeSession,
  BattleRuntimeResolutionResult,
  BattleSubject,
  BattleTargetSpatialFact,
  CombatantId,
  StatBlockDamageComponentNotation,
  AvailableBattleAct,
  TableD20TestCircumstanceDecision,
  TableD20TestCircumstanceSource,
  BattleRuntimeTableD20TestResolutionResult,
  BattleD20TestCircumstanceRequest,
  D20TestResolutionId,
} from "@dnd/battle-runtime/consumer-protocol";
import { opportunityAttackExecutionCandidates } from "@dnd/battle-runtime/consumer-protocol";
import type { ArmorClass } from "@dnd/shared-algebras/armor-class-algebra";
import {
  type CoverType,
  type Hp,
  type MovementFeet,
  type ReadonlyNonEmptyArray,
} from "../../../packages/shared/src/types.ts";
import {
  type ArenaDefinition,
  type BoundaryOpenness,
  type CoverDegree,
  type SpatialSnapshot,
  type TokenId,
  type CoordinateInput,
  type DistanceFeet,
  type StateFingerprint,
} from "../../../packages/tactical-space/src/index.ts";
import { Result } from "effect";
import type { PlayerBattleFill } from "./continuation-contract.ts";
import {
  type ScenarioDirection,
  type ScenarioSpatialBoundary,
  type ScenarioSpatialDecisionInput,
  type ScenarioSpatialDecisionIssue,
  type ScenarioSpatialDecisionQuestion,
  type ScenarioSessionLineageId,
  type ScenarioSpatialWitnessSource,
  type ScenarioTableSpatialDecision,
  type ScenarioTokenId,
} from "./scenario-spatial-decisions.ts";
export type {
  ScenarioDirection,
  ScenarioSpatialBoundary,
  ScenarioSpatialDecision,
  ScenarioSpatialDecisionId,
  ScenarioSpatialDecisionInput,
  ScenarioSpatialDecisionIssue,
  ScenarioSpatialDistanceFeetIssue,
  ScenarioNonMovementSpatialDecisionInput,
  ScenarioSpatialDecisionQuestion,
  ScenarioSessionLineageId,
  ScenarioSpatialRelationAnswer,
  ScenarioTableSpatialFingerprint,
  ScenarioSpatialWitness,
  ScenarioSpatialWitnessSource,
  ScenarioTableSpatialDecision,
  ScenarioTableSpatialPostMoveState,
  ScenarioTableSpatialPostMoveStateInput,
  ScenarioTokenId,
} from "./scenario-spatial-decisions.ts";
export {
  scenarioDistanceFeet,
  scenarioSpatialDecisionIds,
  scenarioSpatialDecisionEntityReferences,
  scenarioTableSpatialFingerprint,
  tableAuthoredSpatialDecision,
} from "./scenario-spatial-decisions.ts";
declare const scenarioSessionBrand: unique symbol;
export type ScenarioBattleObject = Readonly<{
  readonly objectId: BattleObjectId;
  readonly armorClass: ArmorClass;
  readonly damageDisposition: BattleObjectDamageDisposition;
  readonly traversal: BoundaryOpenness;
  readonly sight: BoundaryOpenness;
  readonly interveningCover: CoverDegree;
}>;
export type ScenarioBarrierHeight = Readonly<{
  readonly between: readonly [CoordinateInput, CoordinateInput];
  readonly heightFeet: MovementFeet;
}>;
export type ScenarioEnvironment = Readonly<{
  readonly overhead:
    | Readonly<{
        readonly kind: "open";
      }>
    | Readonly<{
        readonly kind: "ceiling";
        readonly heightFeet: MovementFeet;
      }>;
  readonly barrierHeights: readonly ScenarioBarrierHeight[];
}>;
export type ScenarioInitialRangedAttackEnemyRelationship = Readonly<{
  readonly attackerId: CombatantId;
  readonly enemyId: CombatantId;
}>;
export type ScenarioMovementAllyRelationship = Readonly<{
  readonly moverId: CombatantId;
  readonly allyId: CombatantId;
}>;
export type ScenarioOpportunityAttackEnemyRelationship = Readonly<{
  readonly reactorId: CombatantId;
  readonly moverId: CombatantId;
}>;
export type ScenarioBattlefield = Readonly<{
  /** Canonical spatial ownership boundary; geometry is optional by construction. */
  readonly spatial: ScenarioSpatialBoundary;
  readonly ambientIllumination: BattleIllumination;
  readonly statBlockDamageSelectionPolicy: ScenarioStatBlockDamageSelectionPolicy;
  readonly environment: ScenarioEnvironment;
  readonly initialRangedAttackEnemyRelationships: readonly ScenarioInitialRangedAttackEnemyRelationship[];
  readonly movementAllyRelationships: readonly ScenarioMovementAllyRelationship[];
  readonly opportunityAttackEnemyRelationships: readonly ScenarioOpportunityAttackEnemyRelationship[];
  readonly objects: readonly ScenarioBattleObject[];
}>;
export type ScenarioStatBlockDamageSelectionPolicy = Readonly<{
  readonly preferredComponentNotation: StatBlockDamageComponentNotation;
}>;
export type ScenarioPlacement = Readonly<{
  readonly tokenId: CombatantId | BattleObjectId;
  readonly coordinate: CoordinateInput;
}>;
export type ScenarioSpatialSetupInput =
  | Readonly<{
      readonly kind: "geometryDerived";
      readonly arena: ArenaDefinition;
      readonly placements: readonly ScenarioPlacement[];
      /** Geometry is the sole source for every supported spatial question. */
      readonly spatialDecisions: readonly [];
    }>
  | Readonly<{
      readonly kind: "tableAuthored";
      readonly spatialDecisions: readonly ScenarioSpatialDecisionInput[];
    }>;
type ScenarioMovementResolution =
  | Readonly<{
      readonly kind: "idle";
    }>
  | Readonly<{
      readonly kind: "geometryDerivedPending";
      readonly subject: Extract<
        BattleSubject,
        {
          readonly tag: "runtimeCommand";
          readonly command: "move";
        }
      >;
      readonly fill: Extract<
        BattleFill,
        {
          readonly kind: "movement";
        }
      >;
      readonly pricedMovementCostFeet: MovementFeet;
      readonly originFingerprint: StateFingerprint;
      readonly plannedSpace: SpatialSnapshot;
    }>
  | Readonly<{
      readonly kind: "tableAuthoredPending";
      readonly subject: Extract<
        BattleSubject,
        {
          readonly tag: "runtimeCommand";
          readonly command: "move";
        }
      >;
      readonly fill: Extract<
        BattleFill,
        {
          readonly kind: "movement";
        }
      >;
      readonly pricedMovementCostFeet: MovementFeet;
      readonly decision: ScenarioTableSpatialDecision;
      readonly postMoveSpatial: ScenarioSpatialBoundary;
    }>;
export type ScenarioSession = Readonly<{
  readonly battle: BattleRuntimeSession;
  readonly battlefield: ScenarioBattlefield;
  readonly movementResolution: ScenarioMovementResolution;
  readonly tableD20TestCircumstances: ScenarioTableD20TestCircumstanceState;
  readonly lineage: Readonly<{
    readonly scenarioSessionLineageId: ScenarioSessionLineageId;
    readonly battleRuntimeSessionIdentity: string;
  }>;
  readonly [scenarioSessionBrand]: true;
}>;
export type ScenarioTableD20TestCircumstanceBinding = Readonly<{
  readonly selection:
    | Readonly<{
        readonly kind: "subject";
        readonly subject: BattleSubject;
      }>
    | Readonly<{
        readonly kind: "nextD20TestForActor";
        readonly testKind: "abilityCheck" | "savingThrow" | "attackRoll";
        readonly actorId: CombatantId;
      }>;
  readonly targetId?: CombatantId;
  readonly source: TableD20TestCircumstanceSource;
}>;
export type ScenarioTableD20TestCircumstanceState = Readonly<{
  readonly resolutionOrdinal: number;
  readonly bindings: readonly ScenarioTableD20TestCircumstanceBinding[];
  readonly activeDecisions: readonly TableD20TestCircumstanceDecision[];
}>;
export type ScenarioAvailableBattleAct = AvailableBattleAct & {
  readonly d20TestCircumstanceRequests: readonly BattleD20TestCircumstanceRequest[];
};
export declare function scenarioBattleActs(
  session: ScenarioSession,
): readonly ScenarioAvailableBattleAct[];
export declare function projectGeometryTargetHoles(input: {
  readonly session: ScenarioSession;
  readonly subject: BattleSubject;
  readonly holes: readonly BattleHole[];
}): readonly BattleHole[];
export declare function projectOrdinaryGeometryTargetHoles(input: {
  readonly session: ScenarioSession;
  readonly subject: BattleSubject;
  readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
}): ReadonlyNonEmptyArray<BattleOrdinaryHole>;
export declare function scenarioBattleFills(
  session: ScenarioSession,
  subject: BattleSubject,
  fills: readonly PlayerBattleFill[],
): readonly PlayerBattleFill[];
export declare function scenarioBattleSubject(
  session: ScenarioSession,
  subject: BattleSubject,
): BattleSubject;
export declare function scenarioOpportunityAttackExecutionCandidates(input: {
  readonly session: ScenarioSession;
  readonly reactorId: CombatantId;
  readonly moverId: CombatantId;
}): ReturnType<typeof opportunityAttackExecutionCandidates>;
export type ScenarioSessionFactIssue =
  | Readonly<{
      readonly tag: "arena-definition";
      readonly path: string;
      readonly message: string;
    }>
  | Readonly<{
      readonly tag: "placement";
      readonly tokenId: string;
      readonly coordinate: CoordinateInput;
      readonly message: string;
    }>
  | Readonly<{
      readonly tag: "duplicate-object-id" | "combatant-object-id-collision";
      readonly objectId: BattleObjectId;
      readonly message: string;
    }>
  | Readonly<{
      readonly tag: "barrier-height";
      readonly between: readonly [CoordinateInput, CoordinateInput];
      readonly heightFeet: MovementFeet;
      readonly message: string;
    }>
  | Readonly<{
      readonly tag: "missing-placement";
      readonly tokenId: string;
      readonly message: string;
    }>
  | Readonly<{
      readonly tag: "unexpected-placement";
      readonly tokenId: string;
      readonly message: string;
    }>
  | Readonly<{
      readonly tag:
        | "duplicate-ranged-attack-enemy-relationship"
        | "self-ranged-attack-enemy-relationship"
        | "unknown-ranged-attack-relationship-combatant";
      readonly combatantId: CombatantId;
      readonly message: string;
    }>
  | Readonly<{
      readonly tag:
        | "duplicate-movement-ally-relationship"
        | "self-movement-ally-relationship"
        | "unknown-movement-ally-relationship-combatant"
        | "duplicate-opportunity-attack-enemy-relationship"
        | "self-opportunity-attack-enemy-relationship"
        | "unknown-opportunity-attack-enemy-relationship-combatant";
      readonly combatantId: CombatantId;
      readonly message: string;
    }>
  | ScenarioSpatialDecisionIssue;
export type ScenarioSessionIssue = Readonly<{
  readonly tag: "invalid-scenario-session";
  readonly issues: readonly [
    ScenarioSessionFactIssue,
    ...ScenarioSessionFactIssue[],
  ];
}>;
export type ScenarioSessionUpdateIssue =
  | Readonly<{
      readonly tag: "battle-lineage-conflict";
      readonly expectedBattleId: BattleId;
      readonly receivedBattleId: BattleId;
      readonly message: string;
    }>
  | Readonly<{
      readonly tag: "unknown-object-damage";
      readonly objectId: BattleObjectId;
      readonly message: string;
    }>
  | Readonly<{
      readonly tag: "object-damage-state-conflict";
      readonly objectId: BattleObjectId;
      readonly outcomePriorHitPoints: Hp;
      readonly message: string;
    }>
  | Readonly<{
      readonly tag:
        | "unexpected-battle-movement"
        | "movement-outcome-conflict"
        | "multiple-battle-movements";
      readonly message: string;
    }>
  | Readonly<ScenarioSpatialDecisionIssue>;
export type ScenarioMovementIssue =
  | Readonly<{
      readonly tag: "scenario-movement-rejected";
      readonly message: string;
    }>
  | Readonly<{
      readonly tag: "spatial-decision-lineage-conflict";
      readonly decisionId: string;
      readonly question: ScenarioSpatialDecisionQuestion;
      readonly message: string;
    }>;
export type ScenarioMovementPlan = Readonly<{
  readonly session: ScenarioSession;
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "move";
    }
  >;
  readonly fills: readonly BattleFill[];
}>;
export type ScenarioTableD20TestCircumstanceBindingIssue = Readonly<{
  readonly tag: "unknown-d20-test-actor" | "duplicate-d20-test-binding";
  readonly message: string;
}>;
export declare function scenarioSessionWithTableD20TestCircumstance(input: {
  readonly session: ScenarioSession;
  readonly binding: ScenarioTableD20TestCircumstanceBinding;
}): Result.Result<
  ScenarioSession,
  ScenarioTableD20TestCircumstanceBindingIssue
>;
export declare function scenarioD20TestResolutionId(
  session: ScenarioSession,
): D20TestResolutionId;
export type ScenarioD20TestCircumstancePreparation = Readonly<{
  readonly decisions: readonly TableD20TestCircumstanceDecision[];
  readonly state: ScenarioTableD20TestCircumstanceState;
}>;
export declare function scenarioD20TestCircumstancePreparation(input: {
  readonly session: ScenarioSession;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly requests: readonly BattleD20TestCircumstanceRequest[];
}): ScenarioD20TestCircumstancePreparation;
export declare function scenarioBattleResultWithD20TestCircumstances(input: {
  readonly result: BattleRuntimeTableD20TestResolutionResult;
  readonly decisions: readonly TableD20TestCircumstanceDecision[];
}): BattleRuntimeTableD20TestResolutionResult;
export declare function scenarioSessionAfterD20TestCircumstanceResolution(input: {
  readonly session: ScenarioSession;
  readonly state: ScenarioTableD20TestCircumstanceState;
  readonly resolutionTag: BattleRuntimeTableD20TestResolutionResult["tag"];
}): ScenarioSession;
export declare function createScenarioSession(input: {
  readonly battle: BattleRuntimeSession;
  readonly spatial: ScenarioSpatialSetupInput;
  readonly ambientIllumination: BattleIllumination;
  readonly statBlockDamageSelectionPolicy: ScenarioStatBlockDamageSelectionPolicy;
  readonly environment: ScenarioEnvironment;
  readonly initialRangedAttackEnemyRelationships: readonly ScenarioInitialRangedAttackEnemyRelationship[];
  readonly movementAllyRelationships: readonly ScenarioMovementAllyRelationship[];
  readonly opportunityAttackEnemyRelationships: readonly ScenarioOpportunityAttackEnemyRelationship[];
  readonly objects: readonly ScenarioBattleObject[];
}): Result.Result<ScenarioSession, ScenarioSessionIssue>;
export type ScenarioRelationResult =
  | Readonly<{
      readonly tag: "relation";
      readonly relation: ScenarioSpatialRelation;
    }>
  | Readonly<{
      readonly tag: "unknown-token";
      readonly tokenId: string;
      readonly message: string;
    }>
  | Readonly<{
      readonly tag: "spatial-decision-required";
      readonly question: ScenarioSpatialDecisionQuestion;
      readonly message: string;
    }>
  | Readonly<{
      readonly tag: "stale-spatial-decision";
      readonly decisionId: string;
      readonly question: ScenarioSpatialDecisionQuestion;
      readonly message: string;
    }>
  | Readonly<{
      readonly tag: "spatial-decision-lineage-conflict";
      readonly decisionId: string;
      readonly question: ScenarioSpatialDecisionQuestion;
      readonly message: string;
    }>;
export type ScenarioSpatialRelation = Readonly<{
  readonly source: TokenId;
  readonly target: TokenId;
  readonly direction: ScenarioDirection;
  readonly distanceFeet: DistanceFeet;
  readonly attackerCanSeeTarget: boolean;
  readonly cover: CoverType;
  readonly traversal: BoundaryOpenness;
  readonly spatialSource: ScenarioSpatialWitnessSource;
}>;
export declare function scenarioTokenId(
  session: ScenarioSession,
  input: string,
): ScenarioTokenId | undefined;
export declare function scenarioRelation(input: {
  readonly session: ScenarioSession;
  readonly sourceId: ScenarioTokenId;
  readonly targetId: ScenarioTokenId;
}): ScenarioRelationResult;
export declare function planScenarioMovement(input: {
  readonly session: ScenarioSession;
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "move";
    }
  >;
  readonly route: readonly [CoordinateInput, ...CoordinateInput[]];
  readonly speedKind: BattleMovementSpeedKind;
  readonly fills: readonly BattleFill[];
}): Result.Result<ScenarioMovementPlan, ScenarioMovementIssue>;
export declare function continueScenarioMovement(input: {
  readonly session: ScenarioSession;
  readonly fills: readonly BattleFill[];
}): Result.Result<ScenarioMovementPlan, ScenarioMovementIssue>;
export type ScenarioObjectAttackProjectionIssue = Readonly<{
  readonly tag: "object-attack-projection";
  readonly message: string;
}>;
export type ScenarioCreatureSpellTargetProjectionIssue = Readonly<{
  readonly tag: "spell-target-projection";
  readonly message: string;
}>;
export declare function scenarioCreatureSpellTargetFills(input: {
  readonly session: ScenarioSession;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
}): Result.Result<
  readonly BattleFill[],
  ScenarioCreatureSpellTargetProjectionIssue
>;
export type ScenarioAttackTargetProjectionIssue = Readonly<{
  readonly tag: "attack-target-projection";
  readonly message: string;
}>;
export type ScenarioTableSpatialFactProjectionIssue = Readonly<{
  readonly tag: "table-spatial-fact-projection";
  readonly message: string;
}>;
export type ScenarioTableSpatialFactQuestion = Extract<
  ScenarioSpatialDecisionQuestion,
  | {
      readonly kind: "grappleTarget";
    }
  | {
      readonly kind: "shoveTarget";
    }
  | {
      readonly kind: "stagedConditionShakeAwakeTarget";
    }
  | {
      readonly kind: "areaControlShakeAwakeTarget";
    }
  | {
      readonly kind: "helpAttackTarget";
    }
>;
type ScenarioDistanceBoundTableSpatialFactQuestion = Exclude<
  ScenarioTableSpatialFactQuestion,
  {
    readonly kind: "areaControlShakeAwakeTarget";
  }
>;
export declare function scenarioTableSpatialFactDistanceLimitFeet(
  question: ScenarioDistanceBoundTableSpatialFactQuestion,
): MovementFeet;
export declare function scenarioTableSpatialFactDistanceWithinLimit(
  question: ScenarioDistanceBoundTableSpatialFactQuestion,
  distanceFeet: MovementFeet | DistanceFeet,
): boolean;
export declare function scenarioAreaControlShakeAwakePhysicalReachabilityFact(
  session: ScenarioSession,
  question: Extract<
    ScenarioTableSpatialFactQuestion,
    {
      readonly kind: "areaControlShakeAwakeTarget";
    }
  >,
): Result.Result<
  Extract<
    BattleTargetSpatialFact,
    {
      readonly kind: "areaControlShakeAwakePhysicalReachability";
    }
  >,
  ScenarioTableSpatialFactProjectionIssue
>;
/**
 * Projects the exact Table/geometry spatial witness for target choices and
 * Help enemy decisions whose Battle hole consumes a reach or adjacency fact.
 * The caller supplies the target; only the spatial witness is automatic and
 * canonical.
 */
export declare function scenarioTableSpatialFactFills(input: {
  readonly session: ScenarioSession;
  readonly subject: BattleSubject;
  readonly fills: readonly PlayerBattleFill[];
}): Result.Result<
  readonly BattleFill[],
  ScenarioTableSpatialFactProjectionIssue
>;
export declare function scenarioAttackTargetFills(input: {
  readonly session: ScenarioSession;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
}): Result.Result<readonly BattleFill[], ScenarioAttackTargetProjectionIssue>;
export declare function scenarioObjectAttackFills(input: {
  readonly session: ScenarioSession;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
}): Result.Result<readonly BattleFill[], ScenarioObjectAttackProjectionIssue>;
export declare function scenarioSessionIssueMessage(
  issue: ScenarioSessionIssue,
): string;
export declare function isScenarioSession(
  value: unknown,
): value is ScenarioSession;
export declare function scenarioSessionWithBattleResult(
  session: ScenarioSession,
  result: BattleRuntimeResolutionResult,
): Result.Result<ScenarioSession, ScenarioSessionUpdateIssue>;
export declare function scenarioSessionAfterRejectedMovement(
  session: ScenarioSession,
  result: Extract<
    BattleRuntimeResolutionResult,
    {
      readonly tag: "invalid";
    }
  >,
): Result.Result<ScenarioSession, ScenarioSessionUpdateIssue>;
export declare function scenarioEnemyWithinFiveFeetCanSeeAttacker(
  session: ScenarioSession,
  attackerId: CombatantId,
): boolean;
export declare function scenarioRangedAttackEnemyWithinProximity(
  distanceFeet: MovementFeet | DistanceFeet,
): boolean;
