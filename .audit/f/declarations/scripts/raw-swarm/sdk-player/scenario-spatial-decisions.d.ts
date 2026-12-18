import type {
  BattleCreatureSpaceTraversalMovementFact,
  BattleId,
  BattleMovementPath,
  BattleMovementSpeedKind,
  BattleObjectId,
  BattleOpportunityAttackThreat,
  BattleProcedureExecutionRef,
  CombatantId,
} from "@dnd/battle-runtime/consumer-protocol";
import { type CoverType } from "../../../packages/shared/src/types.ts";
import {
  type ArenaSnapshot,
  type BoundaryOpenness,
  type CoordinateInput,
  type DistanceFeet,
  type SpatialSnapshot,
} from "../../../packages/tactical-space/src/index.ts";
import type { Result as ResultTypes } from "effect";
import { Schema } from "effect";
export type ScenarioTokenId = CombatantId | BattleObjectId;
declare const ScenarioSpatialDecisionId: Schema.brand<
  Schema.Trimmed,
  "ScenarioSpatialDecisionId"
>;
export type ScenarioSpatialDecisionId = typeof ScenarioSpatialDecisionId.Type;
declare const ScenarioTableSpatialFingerprint: Schema.brand<
  Schema.String,
  "ScenarioTableSpatialFingerprint"
>;
export type ScenarioTableSpatialFingerprint =
  typeof ScenarioTableSpatialFingerprint.Type;
declare const SCENARIO_DIRECTIONS: readonly [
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
export type ScenarioDirection = (typeof SCENARIO_DIRECTIONS)[number];
export type ScenarioSpatialRelationAnswer = Readonly<{
  readonly direction: ScenarioDirection;
  readonly distanceFeet: DistanceFeet;
  readonly attackerCanSeeTarget: boolean;
  readonly cover: CoverType;
  readonly traversal: BoundaryOpenness;
}>;
export type ScenarioPhysicalReachabilityAnswer = Readonly<{
  readonly kind: "physicalReachability";
}>;
type ScenarioSpatialDecisionQuestionCore =
  | Readonly<{
      readonly kind: "relation";
      readonly sourceId: ScenarioTokenId;
      readonly targetId: ScenarioTokenId;
    }>
  | Readonly<{
      readonly kind: "spellTarget";
      readonly casterId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
    }>
  | Readonly<{
      readonly kind: "objectTarget";
      readonly actorId: CombatantId;
      readonly objectId: BattleObjectId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
    }>
  | Readonly<{
      readonly kind: "attackTarget";
      readonly actorId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly targetConstraint: "meleeReach" | "rangedRange";
    }>
  | Readonly<{
      readonly kind: "grappleTarget";
      readonly grapplerId: CombatantId;
      readonly targetId: CombatantId;
    }>
  | Readonly<{
      readonly kind: "shoveTarget";
      readonly shoverId: CombatantId;
      readonly targetId: CombatantId;
    }>
  | Readonly<{
      readonly kind: "stagedConditionShakeAwakeTarget";
      readonly actorId: CombatantId;
      readonly targetId: CombatantId;
    }>
  | Readonly<{
      readonly kind: "areaControlShakeAwakeTarget";
      readonly actorId: CombatantId;
      readonly targetId: CombatantId;
    }>
  | Readonly<{
      readonly kind: "helpAttackTarget";
      readonly helperId: CombatantId;
      readonly targetEnemyId: CombatantId;
    }>
  | Readonly<{
      readonly kind: "movementRoute";
      readonly moverId: CombatantId;
      readonly route: readonly [CoordinateInput, ...CoordinateInput[]];
      readonly speedKind: BattleMovementSpeedKind;
    }>;
export type ScenarioSpatialDecisionQuestion =
  ScenarioSpatialDecisionQuestionCore;
export type ScenarioTableSpatialPostMoveStateInput = Readonly<{
  readonly kind: "tableAuthored";
  readonly spatialFingerprint: ScenarioTableSpatialFingerprint;
  readonly tableAuthoredDecisions: readonly ScenarioNonMovementSpatialDecisionInput[];
}>;
export type ScenarioTableSpatialPostMoveState = Readonly<{
  readonly kind: "tableAuthored";
  readonly spatialFingerprint: ScenarioTableSpatialFingerprint;
  readonly tableAuthoredDecisions: readonly ScenarioNonMovementSpatialDecision[];
}>;
type ScenarioMovementRouteAnswerInput = Readonly<{
  readonly kind: "movementRoute";
  readonly path: BattleMovementPath;
  readonly provokedOpportunityAttacks: readonly BattleOpportunityAttackThreat[];
  readonly creatureSpaceTraversal:
    | Readonly<{
        readonly kind: "notRequired";
      }>
    | Readonly<{
        readonly kind: "fact";
        readonly value: BattleCreatureSpaceTraversalMovementFact;
      }>;
  readonly postMoveSpatialState: ScenarioTableSpatialPostMoveStateInput;
}>;
type ScenarioMovementRouteAnswer = Readonly<{
  readonly kind: "movementRoute";
  readonly path: BattleMovementPath;
  readonly provokedOpportunityAttacks: readonly BattleOpportunityAttackThreat[];
  readonly creatureSpaceTraversal:
    | Readonly<{
        readonly kind: "notRequired";
      }>
    | Readonly<{
        readonly kind: "fact";
        readonly value: BattleCreatureSpaceTraversalMovementFact;
      }>;
  readonly postMoveSpatialState: ScenarioTableSpatialPostMoveState;
}>;
type ScenarioRelationSpatialDecisionInput = Readonly<{
  readonly decisionId: string;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "relation";
    }
  >;
  readonly answer: ScenarioSpatialRelationAnswer;
}>;
type ScenarioSpellTargetSpatialDecisionInput = Readonly<{
  readonly decisionId: string;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "spellTarget";
    }
  >;
  readonly answer: ScenarioSpatialRelationAnswer;
}>;
type ScenarioObjectTargetSpatialDecisionInput = Readonly<{
  readonly decisionId: string;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "objectTarget";
    }
  >;
  readonly answer: ScenarioSpatialRelationAnswer;
}>;
type ScenarioAttackTargetSpatialDecisionInput = Readonly<{
  readonly decisionId: string;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "attackTarget";
    }
  >;
  readonly answer: ScenarioSpatialRelationAnswer;
}>;
type ScenarioGrappleTargetSpatialDecisionInput = Readonly<{
  readonly decisionId: string;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "grappleTarget";
    }
  >;
  readonly answer: ScenarioSpatialRelationAnswer;
}>;
type ScenarioShoveTargetSpatialDecisionInput = Readonly<{
  readonly decisionId: string;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "shoveTarget";
    }
  >;
  readonly answer: ScenarioSpatialRelationAnswer;
}>;
type ScenarioStagedConditionShakeAwakeTargetSpatialDecisionInput = Readonly<{
  readonly decisionId: string;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "stagedConditionShakeAwakeTarget";
    }
  >;
  readonly answer: ScenarioSpatialRelationAnswer;
}>;
type ScenarioAreaControlShakeAwakeTargetSpatialDecisionInput = Readonly<{
  readonly decisionId: string;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "areaControlShakeAwakeTarget";
    }
  >;
  readonly answer: ScenarioPhysicalReachabilityAnswer;
}>;
type ScenarioHelpAttackTargetSpatialDecisionInput = Readonly<{
  readonly decisionId: string;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "helpAttackTarget";
    }
  >;
  readonly answer: ScenarioSpatialRelationAnswer;
}>;
type ScenarioMovementRouteSpatialDecisionInput = Readonly<{
  readonly decisionId: string;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "movementRoute";
    }
  >;
  readonly answer: ScenarioMovementRouteAnswerInput;
}>;
export type ScenarioSpatialDecisionInput =
  | ScenarioRelationSpatialDecisionInput
  | ScenarioSpellTargetSpatialDecisionInput
  | ScenarioObjectTargetSpatialDecisionInput
  | ScenarioAttackTargetSpatialDecisionInput
  | ScenarioGrappleTargetSpatialDecisionInput
  | ScenarioShoveTargetSpatialDecisionInput
  | ScenarioStagedConditionShakeAwakeTargetSpatialDecisionInput
  | ScenarioAreaControlShakeAwakeTargetSpatialDecisionInput
  | ScenarioHelpAttackTargetSpatialDecisionInput
  | ScenarioMovementRouteSpatialDecisionInput;
type ScenarioRelationSpatialDecision = Readonly<{
  readonly decisionId: ScenarioSpatialDecisionId;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "relation";
    }
  >;
  readonly answer: ScenarioSpatialRelationAnswer;
}>;
type ScenarioSpellTargetSpatialDecision = Readonly<{
  readonly decisionId: ScenarioSpatialDecisionId;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "spellTarget";
    }
  >;
  readonly answer: ScenarioSpatialRelationAnswer;
}>;
type ScenarioObjectTargetSpatialDecision = Readonly<{
  readonly decisionId: ScenarioSpatialDecisionId;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "objectTarget";
    }
  >;
  readonly answer: ScenarioSpatialRelationAnswer;
}>;
type ScenarioAttackTargetSpatialDecision = Readonly<{
  readonly decisionId: ScenarioSpatialDecisionId;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "attackTarget";
    }
  >;
  readonly answer: ScenarioSpatialRelationAnswer;
}>;
type ScenarioGrappleTargetSpatialDecision = Readonly<{
  readonly decisionId: ScenarioSpatialDecisionId;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "grappleTarget";
    }
  >;
  readonly answer: ScenarioSpatialRelationAnswer;
}>;
type ScenarioShoveTargetSpatialDecision = Readonly<{
  readonly decisionId: ScenarioSpatialDecisionId;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "shoveTarget";
    }
  >;
  readonly answer: ScenarioSpatialRelationAnswer;
}>;
type ScenarioStagedConditionShakeAwakeTargetSpatialDecision = Readonly<{
  readonly decisionId: ScenarioSpatialDecisionId;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "stagedConditionShakeAwakeTarget";
    }
  >;
  readonly answer: ScenarioSpatialRelationAnswer;
}>;
type ScenarioAreaControlShakeAwakeTargetSpatialDecision = Readonly<{
  readonly decisionId: ScenarioSpatialDecisionId;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "areaControlShakeAwakeTarget";
    }
  >;
  readonly answer: ScenarioPhysicalReachabilityAnswer;
}>;
type ScenarioHelpAttackTargetSpatialDecision = Readonly<{
  readonly decisionId: ScenarioSpatialDecisionId;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "helpAttackTarget";
    }
  >;
  readonly answer: ScenarioSpatialRelationAnswer;
}>;
type ScenarioMovementRouteSpatialDecision = Readonly<{
  readonly decisionId: ScenarioSpatialDecisionId;
  readonly question: Extract<
    ScenarioSpatialDecisionQuestionCore,
    {
      readonly kind: "movementRoute";
    }
  >;
  readonly answer: ScenarioMovementRouteAnswer;
}>;
export type ScenarioSpatialDecision =
  | ScenarioRelationSpatialDecision
  | ScenarioSpellTargetSpatialDecision
  | ScenarioObjectTargetSpatialDecision
  | ScenarioAttackTargetSpatialDecision
  | ScenarioGrappleTargetSpatialDecision
  | ScenarioShoveTargetSpatialDecision
  | ScenarioStagedConditionShakeAwakeTargetSpatialDecision
  | ScenarioAreaControlShakeAwakeTargetSpatialDecision
  | ScenarioHelpAttackTargetSpatialDecision
  | ScenarioMovementRouteSpatialDecision;
/** Return every authored decision id, including canonical post-move decisions. */
export declare function scenarioSpatialDecisionIds(
  decision: ScenarioSpatialDecision,
): readonly ScenarioSpatialDecisionId[];
export type ScenarioNonMovementSpatialDecisionInput =
  | ScenarioRelationSpatialDecisionInput
  | ScenarioSpellTargetSpatialDecisionInput
  | ScenarioObjectTargetSpatialDecisionInput
  | ScenarioAttackTargetSpatialDecisionInput
  | ScenarioGrappleTargetSpatialDecisionInput
  | ScenarioShoveTargetSpatialDecisionInput
  | ScenarioStagedConditionShakeAwakeTargetSpatialDecisionInput
  | ScenarioAreaControlShakeAwakeTargetSpatialDecisionInput
  | ScenarioHelpAttackTargetSpatialDecisionInput;
type ScenarioNonMovementSpatialDecision =
  | ScenarioRelationSpatialDecision
  | ScenarioSpellTargetSpatialDecision
  | ScenarioObjectTargetSpatialDecision
  | ScenarioAttackTargetSpatialDecision
  | ScenarioGrappleTargetSpatialDecision
  | ScenarioShoveTargetSpatialDecision
  | ScenarioStagedConditionShakeAwakeTargetSpatialDecision
  | ScenarioAreaControlShakeAwakeTargetSpatialDecision
  | ScenarioHelpAttackTargetSpatialDecision;
export type ScenarioSpatialBoundary =
  | Readonly<{
      readonly kind: "geometryDerived";
      readonly arena: ArenaSnapshot;
      readonly space: SpatialSnapshot;
    }>
  | Readonly<{
      readonly kind: "tableAuthored";
      readonly spatialFingerprint: ScenarioTableSpatialFingerprint;
      readonly tableAuthoredDecisions: readonly ScenarioTableSpatialDecision[];
    }>;
declare const scenarioSessionLineageIdBrand: unique symbol;
export type ScenarioSessionLineageId = string & {
  readonly [scenarioSessionLineageIdBrand]: true;
};
export type ScenarioTableSpatialDecision = Readonly<{
  readonly source: "tableAuthored";
  readonly decision: ScenarioSpatialDecision;
  readonly lineage: Readonly<{
    readonly battleId: BattleId;
    readonly scenarioSessionLineageId: ScenarioSessionLineageId;
    readonly battleRuntimeSessionIdentity: string;
    readonly spatialFingerprint: ScenarioTableSpatialFingerprint;
  }>;
}>;
export type ScenarioSpatialDecisionIssue = Readonly<{
  readonly tag:
    | "invalid-spatial-decision"
    | "duplicate-spatial-decision"
    | "contradictory-spatial-decision"
    | "spatial-decision-lineage-conflict";
  readonly decisionId: string;
  readonly message: string;
}>;
export type ScenarioSpatialDistanceFeetIssue = Readonly<{
  readonly tag: "invalid-spatial-distance-feet";
  readonly value: number;
  readonly message: string;
}>;
export type ScenarioSpatialWitnessSource =
  | Readonly<{
      readonly kind: "geometryDerived";
      readonly adapter: "tactical-space";
    }>
  | Readonly<{
      readonly kind: "tableAuthored";
      readonly decisionId: ScenarioSpatialDecisionId;
      readonly lineage: Readonly<{
        readonly battleId: BattleId;
        readonly scenarioSessionLineageId: ScenarioSessionLineageId;
        readonly battleRuntimeSessionIdentity: string;
        readonly spatialFingerprint: ScenarioTableSpatialFingerprint;
      }>;
    }>;
export type ScenarioSpatialWitness<A> = Readonly<{
  readonly source: ScenarioSpatialWitnessSource;
  readonly question: ScenarioSpatialDecisionQuestion;
  readonly value: A;
}>;
export declare function stableSpatialDecisionJson(value: unknown): string;
export declare function scenarioTableSpatialFingerprint(
  value: unknown,
): ScenarioTableSpatialFingerprint;
export declare function scenarioDistanceFeet(
  value: number,
): ResultTypes.Result<DistanceFeet, ScenarioSpatialDistanceFeetIssue>;
export declare function spatialQuestionKey(
  question: ScenarioSpatialDecisionQuestion,
): string;
export declare function spatialDecisionValueKey(
  decision: Pick<ScenarioSpatialDecision, "question" | "answer">,
): string;
export declare function spatialDecisionIssue(
  tag: ScenarioSpatialDecisionIssue["tag"],
  decisionId: string,
  message: string,
): ScenarioSpatialDecisionIssue;
export declare function isNonMovementSpatialDecision(
  decision: ScenarioSpatialDecision,
): decision is ScenarioNonMovementSpatialDecision;
/**
 * Returns every scenario entity named by a normalized decision, including
 * movement witnesses and decisions carried by its canonical post-move state.
 * The setup boundary uses this complete set to reject stale or malformed
 * table facts before they can enter a session.
 */
export declare function scenarioSpatialDecisionEntityReferences(
  decision: ScenarioSpatialDecision,
): readonly ScenarioTokenId[];
export declare function tableAuthoredSpatialDecision(
  input: unknown,
): ResultTypes.Result<ScenarioSpatialDecision, ScenarioSpatialDecisionIssue>;
export {};
