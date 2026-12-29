// KERNEL-COVERAGE: runtime-owner BATTLE.MOVEMENT.ORDINARY_CREATURE_SPACE_TABLE_ROUTE
// KERNEL-COVERAGE: runtime-owner BATTLE.MOVEMENT.FRONTIER_AND_RESOURCE_SPEND
// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.TABLE_CIRCUMSTANCE_DECISION
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.PRONE_TARGET_ROLL_MODE
import type {
  AttackTargetConstraint,
  BattleIllumination,
  BattleId,
  BattleObjectDamageDisposition,
  BattleObjectId,
  BattleOrdinaryHole,
  BattleOrdinaryMovementRouteOccupant,
  BattleOpportunityAttackThreat,
  BattleOpportunityAttackThreatReport,
  BattleFill,
  BattleHole,
  BattleTargetChoiceHole,
  BattleMovementSpeedKind,
  BattleProcedureExecutionRef,
  BattleReadyResponse,
  BattleResolvedMovement,
  BattleRuntimeSession,
  BattleRuntimeResolutionResult,
  BattleStatBlockProcedureExecutionRef,
  BattleSubject,
  BattleTargetSpatialFact,
  BattleMovementPath,
  BattleTablePositionId,
  CombatantId,
  StatBlockAttackDamageSelection,
  StatBlockDamageComponentNotation,
  AvailableBattleAct,
  TableD20TestCircumstanceDecision,
  TableD20TestCircumstanceSource,
  BattleRuntimeTableD20TestResolutionResult,
  BattleD20TestCircumstanceRequest,
  D20TestResolutionId,
} from "@dnd/battle-runtime/consumer-protocol";
import {
  GRAPPLE_TARGET_REACH_FEET,
  HELP_ATTACK_TARGET_ADJACENCY_FEET,
  HIT_POINT_BUDGET_CONDITION_SHAKE_AWAKE_ADJACENCY_FEET,
  RANGED_ATTACK_ENEMY_PROXIMITY_FEET,
  SHOVE_TARGET_REACH_FEET,
  battleTablePositionId,
  battleObserverSensesForContext,
  battleRuntimeSessionFollows,
  combatantEffectiveSize,
  deriveOrdinaryMovementTableRouteFacts,
  discoverBattleActs,
  isBattleRuntimeSession,
  opportunityAttackExecutionCandidates,
  opportunityAttackLeavesReach,
  opportunityAttackThreatIdentityEqual,
  opportunityAttackThreatEqual,
  resolveBattleRuntimeSubject,
  admitTableD20TestCircumstanceDecisions,
  battleHolesWithTableD20TestCircumstances,
  battleD20TestCircumstanceRequests,
  d20TestResolutionId,
  sameBattleSubject,
  zeroHpLifecycleIsTerminal,
  combatantConditions,
} from "@dnd/battle-runtime/consumer-protocol";
import {
  battleMovementPathCostFeet,
  plainStepMovementActivity,
  priceBattleMovementPath,
} from "../../../packages/battle-runtime/src/battle-reducer/movement-path.ts";
import { statBlockAttackDamageComponentRefKey } from "../../../packages/battle-runtime/src/stat-block-attack-damage-selection.ts";
import type { StatBlockAttackExecutionSelection } from "../../../packages/battle-runtime/src/battle-action-options.ts";
import type { ArmorClass } from "@dnd/shared-algebras/armor-class-algebra";
import {
  coverTargeting,
  ruledCoverField,
} from "../../../packages/shared-algebras/src/cover-algebra.ts";
import { isIncapacitated } from "../../../packages/shared-algebras/src/conditions-algebra.ts";
import {
  movementFeet,
  type CoverType,
  type Hp,
  type MovementFeet,
  type ReadonlyNonEmptyArray,
} from "../../../packages/shared/src/types.ts";
import {
  arenaSnapshot,
  createState,
  interveningTokens,
  parseArena,
  parseCoordinate,
  parseTokenId,
  placeToken,
  previewStep,
  commitPreview,
  relationBetween,
  restoreState,
  snapshot,
  type ArenaDefinition,
  type BoundaryOpenness,
  type CellCoordinate,
  type CoverDegree,
  type PlaceTokenError,
  type SpatialSnapshot,
  type TokenId,
  type CoordinateInput,
  type DistanceFeet,
  type StateFingerprint,
  type SpatialState,
} from "../../../packages/tactical-space/src/index.ts";
import { Result, Match } from "effect";
import type { PlayerBattleFill } from "./continuation-contract.ts";
import {
  scenarioTableSpatialFingerprint,
  scenarioSpatialDecisionEntityReferences,
  scenarioSpatialDecisionIds,
  spatialDecisionIssue,
  spatialDecisionValueKey,
  spatialQuestionKey,
  tableAuthoredSpatialDecision,
  type ScenarioDirection,
  type ScenarioSpatialBoundary,
  type ScenarioSpatialDecisionInput,
  type ScenarioSpatialDecisionIssue,
  type ScenarioSpatialDecisionQuestion,
  type ScenarioSpatialRelationAnswer,
  type ScenarioSessionLineageId,
  type ScenarioSpatialWitnessSource,
  type ScenarioTableSpatialDecision,
  type ScenarioTableSpatialPostMoveState,
  type ScenarioTokenId,
} from "./scenario-spatial-decisions.ts";
import { jsonValue, sha256Canonical } from "./json-value.ts";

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
    | Readonly<{ readonly kind: "open" }>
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
  | Readonly<{ readonly kind: "idle" }>
  | Readonly<{
      readonly kind: "geometryDerivedPending";
      readonly subject: Extract<
        BattleSubject,
        { readonly tag: "runtimeCommand"; readonly command: "move" }
      >;
      readonly fill: Extract<BattleFill, { readonly kind: "movement" }>;
      readonly pricedMovementCostFeet: MovementFeet;
      readonly originFingerprint: StateFingerprint;
      readonly plannedSpace: SpatialSnapshot;
    }>
  | Readonly<{
      readonly kind: "tableAuthoredPending";
      readonly subject: Extract<
        BattleSubject,
        { readonly tag: "runtimeCommand"; readonly command: "move" }
      >;
      readonly fill: Extract<BattleFill, { readonly kind: "movement" }>;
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
    | Readonly<{ readonly kind: "subject"; readonly subject: BattleSubject }>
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

type ScenarioStatBlockAttackSubject = Extract<
  BattleSubject,
  | Readonly<{
      readonly tag: "action";
      readonly action: "attack";
      readonly procedureRef: BattleStatBlockProcedureExecutionRef;
    }>
  | Readonly<{ readonly tag: "companionAttack" }>
>;

function isStatBlockAttackSubject(
  subject: BattleSubject,
): subject is ScenarioStatBlockAttackSubject {
  return (
    subject.tag === "companionAttack" ||
    (subject.tag === "action" &&
      subject.action === "attack" &&
      !("attackAbility" in subject))
  );
}

type ScenarioStatBlockDamageOption = Readonly<{
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly statBlockDamageSelection: StatBlockAttackDamageSelection;
}>;

function scenarioStatBlockDamageOptionIsAdmitted(input: {
  readonly policy: ScenarioStatBlockDamageSelectionPolicy;
  readonly option: ScenarioStatBlockDamageOption;
  readonly available: readonly ScenarioStatBlockDamageOption[];
}): boolean {
  const sameProcedureOptions = input.available.filter(
    (candidate) => candidate.procedureRef === input.option.procedureRef,
  );
  return input.option.statBlockDamageSelection.every((component) => {
    const componentRefKey = statBlockAttackDamageComponentRefKey(
      component.componentRef,
    );
    const preferredComponentNotationIsAvailable = sameProcedureOptions.some(
      (candidate) =>
        candidate.statBlockDamageSelection.some(
          (candidateComponent) =>
            statBlockAttackDamageComponentRefKey(
              candidateComponent.componentRef,
            ) === componentRefKey &&
            candidateComponent.notation ===
              input.policy.preferredComponentNotation,
        ),
    );
    return (
      !preferredComponentNotationIsAvailable ||
      component.notation === input.policy.preferredComponentNotation
    );
  });
}

function scenarioReadyResponseChoices(input: {
  readonly policy: ScenarioStatBlockDamageSelectionPolicy;
  readonly choices: readonly BattleReadyResponse[];
}): readonly BattleReadyResponse[] {
  const statBlockOptions = input.choices.flatMap((choice) =>
    choice.kind === "attack" && choice.selection.attackAbility === undefined
      ? [choice.selection]
      : [],
  );
  return input.choices.filter((choice) => {
    if (
      choice.kind !== "attack" ||
      choice.selection.attackAbility !== undefined
    ) {
      return true;
    }
    return scenarioStatBlockDamageOptionIsAdmitted({
      policy: input.policy,
      option: choice.selection,
      available: statBlockOptions,
    });
  });
}

type ScenarioStatBlockAttackChoice = Pick<
  StatBlockAttackExecutionSelection,
  "procedureRef" | "statBlockAttackType" | "attackDamageType"
>;

/**
 * Whether both are the same attack with the same choices of the player. Only
 * how the damage is noted, rolled or static, is the scenario's.
 */
function sameStatBlockAttackChoice(
  left: ScenarioStatBlockAttackChoice,
  right: ScenarioStatBlockAttackChoice,
): boolean {
  return (
    left.procedureRef === right.procedureRef &&
    left.statBlockAttackType === right.statBlockAttackType &&
    left.attackDamageType === right.attackDamageType
  );
}

function sameStatBlockAttack(
  left: ScenarioStatBlockAttackSubject,
  right: ScenarioStatBlockAttackSubject,
): boolean {
  return (
    left.tag === right.tag &&
    left.actorId === right.actorId &&
    sameStatBlockAttackChoice(left, right) &&
    (left.tag !== "companionAttack" ||
      (right.tag === "companionAttack" && left.familiarId === right.familiarId))
  );
}

export type ScenarioAvailableBattleAct = AvailableBattleAct & {
  readonly d20TestCircumstanceRequests: readonly BattleD20TestCircumstanceRequest[];
};

export function scenarioBattleActs(
  session: ScenarioSession,
): readonly ScenarioAvailableBattleAct[] {
  const acts = discoverBattleActs(session.battle);
  const statBlockOptions = acts.flatMap(({ subject }) =>
    isStatBlockAttackSubject(subject) ? [subject] : [],
  );
  return acts
    .filter(({ subject }) => {
      if (!isStatBlockAttackSubject(subject)) return true;
      return scenarioStatBlockDamageOptionIsAdmitted({
        policy: session.battlefield.statBlockDamageSelectionPolicy,
        option: subject,
        available: statBlockOptions,
      });
    })
    .map((act) => {
      const initialHoles = projectGeometryTargetHoles({
        session,
        subject: act.subject,
        holes: act.initialHoles,
      }).map((hole) =>
        hole.kind === "readyDeclaration"
          ? {
              ...hole,
              responseChoices: scenarioReadyResponseChoices({
                policy: session.battlefield.statBlockDamageSelectionPolicy,
                choices: hole.responseChoices,
              }),
            }
          : hole,
      );
      const requests = battleD20TestCircumstanceRequests({
        resolutionId: scenarioD20TestResolutionId(session),
        holes: initialHoles,
        resolvedFills: [],
      });
      const preparation = scenarioD20TestCircumstancePreparation({
        session,
        subject: act.subject,
        fills: [],
        requests,
      });
      const currentRequestRefs = new Set(
        requests.map(({ requestRef }) => requestRef),
      );
      const admitted = admitTableD20TestCircumstanceDecisions({
        requests,
        decisions: preparation.decisions.filter(({ requestRef }) =>
          currentRequestRefs.has(requestRef),
        ),
      });
      return {
        ...act,
        initialHoles: Result.isFailure(admitted)
          ? initialHoles
          : battleHolesWithTableD20TestCircumstances({
              holes: initialHoles,
              requests,
              admitted: admitted.success,
            }),
        d20TestCircumstanceRequests: requests,
      };
    });
}

export function projectGeometryTargetHoles(input: {
  readonly session: ScenarioSession;
  readonly subject: BattleSubject;
  readonly holes: readonly BattleHole[];
}): readonly BattleHole[] {
  if (input.session.battlefield.spatial.kind !== "geometryDerived") {
    return input.holes;
  }
  return input.holes.map((hole) =>
    projectGeometryHole({
      session: input.session,
      subject: input.subject,
      hole,
    }),
  );
}

export function projectOrdinaryGeometryTargetHoles(input: {
  readonly session: ScenarioSession;
  readonly subject: BattleSubject;
  readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
}): ReadonlyNonEmptyArray<BattleOrdinaryHole> {
  if (input.session.battlefield.spatial.kind !== "geometryDerived") {
    return input.holes;
  }
  const [first, ...rest] = input.holes;
  return [
    projectOrdinaryGeometryHole({
      session: input.session,
      subject: input.subject,
      hole: first,
    }),
    ...rest.map((hole) =>
      projectOrdinaryGeometryHole({
        session: input.session,
        subject: input.subject,
        hole,
      }),
    ),
  ];
}

function projectGeometryHole(input: {
  readonly session: ScenarioSession;
  readonly subject: BattleSubject;
  readonly hole: BattleHole;
}): BattleHole {
  const { hole } = input;
  if (hole.kind === "interruptDecision") {
    return hole;
  }
  return projectOrdinaryGeometryHole({ ...input, hole });
}

function projectOrdinaryGeometryHole(input: {
  readonly session: ScenarioSession;
  readonly subject: BattleSubject;
  readonly hole: BattleOrdinaryHole;
}): BattleOrdinaryHole {
  const { hole } = input;
  if (hole.kind === "helpAttackEnemyDecision") {
    return {
      ...hole,
      choices: hole.choices.filter((targetEnemyId) =>
        Result.isSuccess(
          scenarioHelpAttackTargetEligibility({
            session: input.session,
            helperId: hole.helperId,
            targetEnemyId,
          }),
        ),
      ),
    };
  }
  if (hole.kind !== "targetChoice") {
    return hole;
  }
  if (hole.attack !== undefined) {
    const attack = hole.attack;
    const choices = hole.choices.filter((targetId) => {
      const eligibility = scenarioAttackTargetEligibility({
        session: input.session,
        attack,
        targetId,
      });
      return (
        Result.isSuccess(eligibility) && eligibility.success.tag === "eligible"
      );
    });
    const { requiresTableSpatialFact: _tableSpatialFact, ...geometryHole } =
      hole;
    return { ...geometryHole, choices };
  }
  const targetQuestionForSubject =
    scenarioTableSpatialFactQuestionFactoryForSubject(input.subject);
  if (targetQuestionForSubject === undefined) {
    return hole;
  }
  const choices = hole.choices.filter((targetId) => {
    const question = targetQuestionForSubject(targetId);
    if (question.kind === "areaControlShakeAwakeTarget") return false;
    const relation = scenarioRelationForSpatialQuestion(
      input.session,
      question,
    );
    return (
      relation.tag === "relation" &&
      scenarioTableSpatialFactDistanceWithinLimit(
        question,
        relation.relation.distanceFeet,
      )
    );
  });
  const { requiresTableSpatialFact: _tableSpatialFact, ...geometryHole } = hole;
  return { ...geometryHole, choices };
}

export function scenarioBattleFills(
  session: ScenarioSession,
  subject: BattleSubject,
  fills: readonly PlayerBattleFill[],
): readonly PlayerBattleFill[] {
  if (
    subject.tag !== "action" ||
    subject.action !== "ready" ||
    fills[0]?.kind !== "readyDeclaration"
  ) {
    return fills;
  }
  const fill = fills[0];
  const selectedResponse = fill.value.response;
  if (
    selectedResponse.kind !== "attack" ||
    selectedResponse.selection.attackAbility !== undefined
  ) {
    return fills;
  }
  const { selection } = selectedResponse;
  const readyHole = scenarioBattleActs(session)
    .find(
      (act) =>
        act.subject.tag === "action" &&
        act.subject.action === "ready" &&
        act.subject.actorId === subject.actorId,
    )
    ?.initialHoles.find((hole) => hole.kind === "readyDeclaration");
  const projectedResponse = readyHole?.responseChoices.find(
    (candidate) =>
      candidate.kind === "attack" &&
      candidate.selection.attackAbility === undefined &&
      sameStatBlockAttackChoice(candidate.selection, selection),
  );
  return projectedResponse === undefined
    ? fills
    : [
        {
          ...fill,
          value: { ...fill.value, response: projectedResponse },
        },
      ];
}

export function scenarioBattleSubject(
  session: ScenarioSession,
  subject: BattleSubject,
): BattleSubject {
  if (!isStatBlockAttackSubject(subject)) return subject;
  const resolutionPhase = session.battle.state.subjectResolutionPhase;
  if (
    resolutionPhase.kind === "subjectContinuation" &&
    isStatBlockAttackSubject(resolutionPhase.subject) &&
    sameStatBlockAttack(subject, resolutionPhase.subject)
  ) {
    return resolutionPhase.subject;
  }
  const available = discoverBattleActs(session.battle).flatMap(({ subject }) =>
    isStatBlockAttackSubject(subject) ? [subject] : [],
  );
  const sameAttack = available.filter((candidate) =>
    sameStatBlockAttack(subject, candidate),
  );
  return (
    sameAttack.find((candidate) =>
      scenarioStatBlockDamageOptionIsAdmitted({
        policy: session.battlefield.statBlockDamageSelectionPolicy,
        option: candidate,
        available: sameAttack,
      }),
    ) ??
    sameAttack[0] ??
    subject
  );
}

export function scenarioOpportunityAttackExecutionCandidates(input: {
  readonly session: ScenarioSession;
  readonly reactorId: CombatantId;
  readonly moverId: CombatantId;
}): ReturnType<typeof opportunityAttackExecutionCandidates> {
  const candidates = opportunityAttackExecutionCandidates(
    input.session.battle.state,
    input.reactorId,
    input.moverId,
    battleObserverSensesForContext(input.session.battle.context),
  );
  const statBlockOptions = candidates.flatMap(({ selection }) =>
    selection.attackAbility === undefined ? [selection] : [],
  );
  return candidates.filter(({ selection }) => {
    if (selection.attackAbility !== undefined) return true;
    return scenarioStatBlockDamageOptionIsAdmitted({
      policy: input.session.battlefield.statBlockDamageSelectionPolicy,
      option: selection,
      available: statBlockOptions,
    });
  });
}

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
    { readonly tag: "runtimeCommand"; readonly command: "move" }
  >;
  readonly fills: readonly BattleFill[];
}>;

const sessions = new WeakSet<object>();
let nextScenarioSessionLineage = 0;

function runtimeValueIdentity(value: object): string {
  return `runtime-object:${sha256Canonical(jsonValue(value))}`;
}

function newScenarioSessionLineageId(): ScenarioSessionLineageId {
  nextScenarioSessionLineage += 1;
  return `scenario-session:${String(nextScenarioSessionLineage)}` as ScenarioSessionLineageId;
}

function freezeObject(object: ScenarioBattleObject): ScenarioBattleObject {
  return Object.freeze({
    ...object,
    damageDisposition: Object.freeze({ ...object.damageDisposition }),
  });
}

function makeScenarioSession(
  battle: BattleRuntimeSession,
  battlefield: ScenarioBattlefield,
  movementResolution: ScenarioMovementResolution = Object.freeze({
    kind: "idle",
  }),
  sessionLineageId: ScenarioSessionLineageId = newScenarioSessionLineageId(),
  tableD20TestCircumstances: ScenarioTableD20TestCircumstanceState = Object.freeze(
    {
      resolutionOrdinal: 0,
      bindings: Object.freeze([]),
      activeDecisions: Object.freeze([]),
    },
  ),
): ScenarioSession {
  const session = Object.freeze({
    battle,
    battlefield,
    movementResolution,
    tableD20TestCircumstances,
    lineage: Object.freeze({
      scenarioSessionLineageId: sessionLineageId,
      battleRuntimeSessionIdentity: runtimeValueIdentity(battle),
    }),
  });
  sessions.add(session);
  // The brand is compile-time only; WeakSet membership is the runtime proof
  // that this value passed createScenarioSession's composition checks.
  return session as ScenarioSession;
}

export type ScenarioTableD20TestCircumstanceBindingIssue = Readonly<{
  readonly tag: "unknown-d20-test-actor" | "duplicate-d20-test-binding";
  readonly message: string;
}>;

function sameScenarioD20TestSelection(
  left: ScenarioTableD20TestCircumstanceBinding["selection"],
  right: ScenarioTableD20TestCircumstanceBinding["selection"],
): boolean {
  return Match.value(left).pipe(
    Match.when(
      { kind: "subject" },
      ({ subject }) =>
        right.kind === "subject" && sameBattleSubject(subject, right.subject),
    ),
    Match.when(
      { kind: "nextD20TestForActor" },
      ({ testKind, actorId }) =>
        right.kind === "nextD20TestForActor" &&
        right.testKind === testKind &&
        right.actorId === actorId,
    ),
    Match.exhaustive,
  );
}

export function scenarioSessionWithTableD20TestCircumstance(input: {
  readonly session: ScenarioSession;
  readonly binding: ScenarioTableD20TestCircumstanceBinding;
}): Result.Result<
  ScenarioSession,
  ScenarioTableD20TestCircumstanceBindingIssue
> {
  const selectedActorId =
    input.binding.selection.kind === "nextD20TestForActor"
      ? input.binding.selection.actorId
      : input.binding.selection.subject.actorId;
  if (!input.session.battle.state.combatants.has(selectedActorId)) {
    return Result.fail({
      tag: "unknown-d20-test-actor",
      message: `A Table D20 Test circumstance binding names unknown combatant ${String(selectedActorId)}.`,
    });
  }
  const duplicate = input.session.tableD20TestCircumstances.bindings.some(
    (binding) =>
      sameScenarioD20TestSelection(
        binding.selection,
        input.binding.selection,
      ) && binding.targetId === input.binding.targetId,
  );
  if (duplicate) {
    return Result.fail({
      tag: "duplicate-d20-test-binding",
      message:
        "A battle subject and target can have only one pending Table D20 Test circumstance binding.",
    });
  }
  return Result.succeed(
    makeScenarioSession(
      input.session.battle,
      input.session.battlefield,
      input.session.movementResolution,
      input.session.lineage.scenarioSessionLineageId,
      Object.freeze({
        ...input.session.tableD20TestCircumstances,
        bindings: Object.freeze([
          ...input.session.tableD20TestCircumstances.bindings,
          Object.freeze({ ...input.binding }),
        ]),
      }),
    ),
  );
}

export function scenarioD20TestResolutionId(
  session: ScenarioSession,
): D20TestResolutionId {
  return d20TestResolutionId(
    `${session.lineage.scenarioSessionLineageId}:d20-resolution:${String(session.tableD20TestCircumstances.resolutionOrdinal)}`,
  );
}

export type ScenarioD20TestCircumstancePreparation = Readonly<{
  readonly decisions: readonly TableD20TestCircumstanceDecision[];
  readonly state: ScenarioTableD20TestCircumstanceState;
}>;

function bindingMatchesD20TestRequest(input: {
  readonly binding: ScenarioTableD20TestCircumstanceBinding;
  readonly request: BattleD20TestCircumstanceRequest;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
}): boolean {
  const selectionMatches =
    input.binding.selection.kind === "subject"
      ? sameBattleSubject(input.binding.selection.subject, input.subject)
      : input.binding.selection.actorId === input.subject.actorId &&
        input.binding.selection.testKind === input.request.testKind;
  if (!selectionMatches) return false;
  if (input.binding.targetId === undefined) return true;
  if (input.request.targetId !== undefined) {
    return input.request.targetId === input.binding.targetId;
  }
  return (
    input.request.testKind === "attackRoll" &&
    [...input.fills].reverse().find((fill) => fill.kind === "targetChoice")
      ?.value === input.binding.targetId
  );
}

export function scenarioD20TestCircumstancePreparation(input: {
  readonly session: ScenarioSession;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly requests: readonly BattleD20TestCircumstanceRequest[];
}): ScenarioD20TestCircumstancePreparation {
  const remainingBindings = [
    ...input.session.tableD20TestCircumstances.bindings,
  ];
  const decisions = [
    ...input.session.tableD20TestCircumstances.activeDecisions,
  ];
  for (const request of input.requests) {
    if (decisions.some(({ requestRef }) => requestRef === request.requestRef)) {
      continue;
    }
    const bindingIndex = remainingBindings.findIndex((binding) =>
      bindingMatchesD20TestRequest({
        binding,
        request,
        subject: input.subject,
        fills: input.fills,
      }),
    );
    const binding = remainingBindings[bindingIndex];
    if (binding === undefined) continue;
    decisions.push({
      requestRef: request.requestRef,
      testKind: request.testKind,
      source: binding.source,
    });
    remainingBindings.splice(bindingIndex, 1);
  }
  return {
    decisions: Object.freeze(decisions),
    state: Object.freeze({
      ...input.session.tableD20TestCircumstances,
      bindings: Object.freeze(remainingBindings),
      activeDecisions: Object.freeze(decisions),
    }),
  };
}

export function scenarioBattleResultWithD20TestCircumstances(input: {
  readonly result: BattleRuntimeTableD20TestResolutionResult;
  readonly decisions: readonly TableD20TestCircumstanceDecision[];
}): BattleRuntimeTableD20TestResolutionResult {
  if (
    input.result.tag !== "needsHoles" ||
    input.result.envelope.frontier.kind !== "holes"
  )
    return input.result;
  const currentDecisionRefs = new Set(
    input.result.d20TestCircumstanceRequests.map(
      ({ requestRef }) => requestRef,
    ),
  );
  const currentDecisions = input.decisions.filter(({ requestRef }) =>
    currentDecisionRefs.has(requestRef),
  );
  const admitted = admitTableD20TestCircumstanceDecisions({
    requests: input.result.d20TestCircumstanceRequests,
    decisions: currentDecisions,
  });
  if (Result.isFailure(admitted)) return input.result;
  const projectedHoles = battleHolesWithTableD20TestCircumstances({
    holes: input.result.envelope.frontier.holes,
    requests: input.result.d20TestCircumstanceRequests,
    admitted: admitted.success,
  });
  return {
    ...input.result,
    envelope: {
      ...input.result.envelope,
      frontier: {
        ...input.result.envelope.frontier,
        holes: projectedHoles,
      },
    },
  };
}

export function scenarioSessionAfterD20TestCircumstanceResolution(input: {
  readonly session: ScenarioSession;
  readonly state: ScenarioTableD20TestCircumstanceState;
  readonly resolutionTag: BattleRuntimeTableD20TestResolutionResult["tag"];
}): ScenarioSession {
  const state =
    input.resolutionTag === "resolved"
      ? Object.freeze({
          resolutionOrdinal: input.state.resolutionOrdinal + 1,
          bindings: input.state.bindings,
          activeDecisions: Object.freeze([]),
        })
      : input.state;
  return makeScenarioSession(
    input.session.battle,
    input.session.battlefield,
    input.session.movementResolution,
    input.session.lineage.scenarioSessionLineageId,
    state,
  );
}

function nonEmptyIssues(
  issues: readonly ScenarioSessionFactIssue[],
):
  | readonly [ScenarioSessionFactIssue, ...ScenarioSessionFactIssue[]]
  | undefined {
  const first = issues[0];
  return first === undefined ? undefined : [first, ...issues.slice(1)];
}

function placementIssueMessage(
  error: PlaceTokenError,
  tokenId: string,
): string {
  const byTag = Match.discriminator("tag");
  return Match.value(error).pipe(
    byTag("invalid-coordinate", ({ message }) => message),
    byTag(
      "missing-cell",
      () => `Scenario token ${tokenId} was placed outside the tactical arena.`,
    ),
    byTag(
      "duplicate-token",
      () => `Scenario token ${tokenId} has more than one placement.`,
    ),
    byTag("revision-limit", ({ message }) => message),
    Match.exhaustive,
  );
}

export function createScenarioSession(input: {
  readonly battle: BattleRuntimeSession;
  readonly spatial: ScenarioSpatialSetupInput;
  readonly ambientIllumination: BattleIllumination;
  readonly statBlockDamageSelectionPolicy: ScenarioStatBlockDamageSelectionPolicy;
  readonly environment: ScenarioEnvironment;
  readonly initialRangedAttackEnemyRelationships: readonly ScenarioInitialRangedAttackEnemyRelationship[];
  readonly movementAllyRelationships: readonly ScenarioMovementAllyRelationship[];
  readonly opportunityAttackEnemyRelationships: readonly ScenarioOpportunityAttackEnemyRelationship[];
  readonly objects: readonly ScenarioBattleObject[];
}): Result.Result<ScenarioSession, ScenarioSessionIssue> {
  const issues: ScenarioSessionFactIssue[] = [];
  const geometrySupplied = input.spatial.kind === "geometryDerived";
  const suppliedArena = geometrySupplied ? input.spatial.arena : undefined;
  const suppliedPlacements = geometrySupplied ? input.spatial.placements : [];
  const parsedArena =
    suppliedArena === undefined ? undefined : parseArena(suppliedArena);
  if (parsedArena?.tag === "error") {
    const [first, ...rest] = parsedArena.issues;
    const arenaFactIssue = ({ path, message }: typeof first) => ({
      tag: "arena-definition" as const,
      path,
      message,
    });
    issues.push(arenaFactIssue(first), ...rest.map(arenaFactIssue));
  }

  const combatantIds = new Set(
    [...input.battle.state.combatants.keys()].map(String),
  );
  const rangedAttackEnemyRelationships = new Set<string>();
  for (const relationship of input.initialRangedAttackEnemyRelationships) {
    const relationshipKey = `${String(relationship.attackerId)}\u0000${String(relationship.enemyId)}`;
    for (const combatantId of [relationship.attackerId, relationship.enemyId]) {
      if (!combatantIds.has(String(combatantId))) {
        issues.push({
          tag: "unknown-ranged-attack-relationship-combatant",
          combatantId,
          message: `Initial ranged-attack enemy relationship names unknown scenario combatant ${String(combatantId)}.`,
        });
      }
    }
    if (relationship.attackerId === relationship.enemyId) {
      issues.push({
        tag: "self-ranged-attack-enemy-relationship",
        combatantId: relationship.attackerId,
        message: `Scenario combatant ${String(relationship.attackerId)} cannot be its own enemy for the initial ranged-attack proximity decision.`,
      });
    }
    if (rangedAttackEnemyRelationships.has(relationshipKey)) {
      issues.push({
        tag: "duplicate-ranged-attack-enemy-relationship",
        combatantId: relationship.attackerId,
        message: `Initial ranged-attack enemy relationship ${String(relationship.attackerId)} to ${String(relationship.enemyId)} is declared more than once.`,
      });
    }
    rangedAttackEnemyRelationships.add(relationshipKey);
  }
  const movementAllyRelationships = new Set<string>();
  for (const relationship of input.movementAllyRelationships) {
    const relationshipKey = `${String(relationship.moverId)}\u0000${String(relationship.allyId)}`;
    for (const combatantId of [relationship.moverId, relationship.allyId]) {
      if (!combatantIds.has(String(combatantId))) {
        issues.push({
          tag: "unknown-movement-ally-relationship-combatant",
          combatantId,
          message: `Movement ally relationship names unknown scenario combatant ${String(combatantId)}.`,
        });
      }
    }
    if (relationship.moverId === relationship.allyId) {
      issues.push({
        tag: "self-movement-ally-relationship",
        combatantId: relationship.moverId,
        message: `Scenario combatant ${String(relationship.moverId)} cannot be its own movement ally.`,
      });
    }
    if (movementAllyRelationships.has(relationshipKey)) {
      issues.push({
        tag: "duplicate-movement-ally-relationship",
        combatantId: relationship.moverId,
        message: `Movement ally relationship ${String(relationship.moverId)} to ${String(relationship.allyId)} is declared more than once.`,
      });
    }
    movementAllyRelationships.add(relationshipKey);
  }
  const opportunityAttackEnemyRelationships = new Set<string>();
  for (const relationship of input.opportunityAttackEnemyRelationships) {
    const relationshipKey = `${String(relationship.reactorId)}\u0000${String(relationship.moverId)}`;
    for (const combatantId of [relationship.reactorId, relationship.moverId]) {
      if (!combatantIds.has(String(combatantId))) {
        issues.push({
          tag: "unknown-opportunity-attack-enemy-relationship-combatant",
          combatantId,
          message: `Movement Opportunity Attack enemy relationship names unknown scenario combatant ${String(combatantId)}.`,
        });
      }
    }
    if (relationship.reactorId === relationship.moverId) {
      issues.push({
        tag: "self-opportunity-attack-enemy-relationship",
        combatantId: relationship.reactorId,
        message: `Scenario combatant ${String(relationship.reactorId)} cannot be its own enemy for a movement Opportunity Attack.`,
      });
    }
    if (opportunityAttackEnemyRelationships.has(relationshipKey)) {
      issues.push({
        tag: "duplicate-opportunity-attack-enemy-relationship",
        combatantId: relationship.reactorId,
        message: `Movement Opportunity Attack enemy relationship ${String(relationship.reactorId)} to ${String(relationship.moverId)} is declared more than once.`,
      });
    }
    opportunityAttackEnemyRelationships.add(relationshipKey);
  }
  const objectIds = new Set<string>();
  for (const object of input.objects) {
    const objectId = String(object.objectId);
    if (objectIds.has(objectId)) {
      issues.push({
        tag: "duplicate-object-id",
        objectId: object.objectId,
        message: `Scenario object ${objectId} is declared more than once.`,
      });
    }
    objectIds.add(objectId);
    if (combatantIds.has(objectId)) {
      issues.push({
        tag: "combatant-object-id-collision",
        objectId: object.objectId,
        message: `Scenario object ${objectId} collides with a combatant id.`,
      });
    }
  }

  const parsedPlacements: Array<{
    readonly token: TokenId;
    readonly coordinate: CellCoordinate;
    readonly supplied: ScenarioPlacement;
  }> = [];
  for (const placement of suppliedPlacements) {
    const token = parseTokenId(String(placement.tokenId));
    const coordinate = parseCoordinate(placement.coordinate);
    if (token.tag === "error") {
      issues.push({
        tag: "placement",
        tokenId: String(placement.tokenId),
        coordinate: placement.coordinate,
        message: token.error.message,
      });
    }
    if (coordinate.tag === "error") {
      issues.push({
        tag: "placement",
        tokenId: String(placement.tokenId),
        coordinate: placement.coordinate,
        message: coordinate.error.message,
      });
    }
    if (token.tag === "ok" && coordinate.tag === "ok") {
      parsedPlacements.push({
        token: token.value,
        coordinate: coordinate.value,
        supplied: placement,
      });
    }
  }

  if (parsedArena?.tag === "error") {
    // The arena parser's nonempty issue list was appended above.
    return Result.fail({
      tag: "invalid-scenario-session",
      issues: [issues[0]!, ...issues.slice(1)],
    });
  }

  const arena =
    parsedArena === undefined ? undefined : arenaSnapshot(parsedArena.value);
  let spatialState =
    parsedArena === undefined ? undefined : createState(parsedArena.value);
  for (const placement of parsedPlacements) {
    if (spatialState === undefined) continue;
    const placed = placeToken(
      spatialState,
      placement.token,
      placement.coordinate,
    );
    if (placed.tag === "error") {
      issues.push({
        tag: "placement",
        tokenId: String(placement.supplied.tokenId),
        coordinate: placement.supplied.coordinate,
        message: placementIssueMessage(
          placed.error,
          String(placement.supplied.tokenId),
        ),
      });
      continue;
    }
    spatialState = placed.value;
  }
  const space = spatialState === undefined ? undefined : snapshot(spatialState);

  for (const barrier of input.environment.barrierHeights) {
    if (arena === undefined) {
      issues.push({
        tag: "invalid-spatial-decision",
        decisionId: "scenario-geometry",
        message:
          "Barrier heights require a tactical-space arena; Table-authored spatial decisions cannot retain a geometry boundary.",
      });
      break;
    }
    const matchingBoundary = arena.boundaries.some(
      ({ between, traversal }) =>
        traversal === "blocked" && sameUndirectedEdge(between, barrier.between),
    );
    if (!matchingBoundary) {
      const subject = barrier.between.map(({ x, y }) => `${x},${y}`).join("–");
      issues.push({
        tag: "barrier-height",
        between: barrier.between,
        heightFeet: barrier.heightFeet,
        message: `Barrier height ${subject} does not identify a blocked tactical-space boundary.`,
      });
    }
  }

  const expectedTokens = new Set([...combatantIds, ...objectIds]);
  const placedTokens = new Set(
    space?.placements.map(({ token }) => String(token)) ?? [],
  );
  if (geometrySupplied) {
    for (const token of expectedTokens) {
      if (!placedTokens.has(token)) {
        issues.push({
          tag: "missing-placement",
          tokenId: token,
          message: `Scenario token ${token} has no tactical-space placement.`,
        });
      }
    }
    for (const token of placedTokens) {
      if (!expectedTokens.has(token)) {
        issues.push({
          tag: "unexpected-placement",
          tokenId: token,
          message: `Tactical-space token ${token} is neither a combatant nor a scenario object.`,
        });
      }
    }
  }

  const spatialDecisions: ScenarioTableSpatialDecision[] = [];
  const decisionByQuestion = new Map<string, ScenarioTableSpatialDecision>();
  const decisionIds = new Set<string>();
  const sessionLineageId = newScenarioSessionLineageId();
  const battleRuntimeSessionIdentity = runtimeValueIdentity(input.battle);
  const spatialEvidence = Match.value(input.spatial).pipe(
    Match.when({ kind: "geometryDerived" }, () => ({
      kind: "geometryDerived" as const,
    })),
    Match.when({ kind: "tableAuthored" }, () => ({
      kind: "tableAuthored" as const,
      fingerprint: scenarioTableSpatialFingerprint({
        kind: "initial-table-authored-spatial-state",
        battleId: String(input.battle.state.battleId),
      }),
    })),
    Match.exhaustive,
  );
  for (const suppliedDecision of input.spatial.spatialDecisions) {
    const normalized = tableAuthoredSpatialDecision(suppliedDecision);
    if (Result.isFailure(normalized)) {
      issues.push(normalized.failure);
      continue;
    }
    const decision = normalized.success;
    if (spatialEvidence.kind === "geometryDerived") {
      issues.push(
        spatialDecisionIssue(
          "contradictory-spatial-decision",
          decision.decisionId,
          `Table-authored spatial decision ${decision.decisionId} cannot be combined with a geometry-derived spatial boundary; geometry owns every supported spatial question.`,
        ),
      );
      continue;
    }
    const initialSpatialFingerprint = spatialEvidence.fingerprint;
    const unknownReference = scenarioSpatialDecisionEntityReferences(
      decision,
    ).find(
      (tokenId) =>
        !combatantIds.has(String(tokenId)) && !objectIds.has(String(tokenId)),
    );
    if (unknownReference !== undefined) {
      issues.push(
        spatialDecisionIssue(
          "invalid-spatial-decision",
          decision.decisionId,
          `Table-authored spatial decision ${decision.decisionId} names unknown scenario entity ${String(unknownReference)}.`,
        ),
      );
      continue;
    }
    const candidateDecisionIds =
      scenarioSpatialDecisionIds(decision).map(String);
    const candidateDecisionIdSet = new Set<string>();
    const reusedDecisionId = candidateDecisionIds.find((candidateId) => {
      if (candidateDecisionIdSet.has(candidateId)) return true;
      candidateDecisionIdSet.add(candidateId);
      return decisionIds.has(candidateId);
    });
    if (reusedDecisionId !== undefined) {
      issues.push(
        spatialDecisionIssue(
          "duplicate-spatial-decision",
          reusedDecisionId,
          `Table-authored spatial decision id ${reusedDecisionId} is reused across distinct or nested questions.`,
        ),
      );
      continue;
    }
    const questionKey = spatialQuestionKey(decision.question);
    const previous = decisionByQuestion.get(questionKey);
    if (previous !== undefined) {
      issues.push(
        spatialDecisionIssue(
          spatialDecisionValueKey(previous.decision) ===
            spatialDecisionValueKey(decision)
            ? "duplicate-spatial-decision"
            : "contradictory-spatial-decision",
          decision.decisionId,
          `Table-authored spatial decision ${decision.decisionId} answers the same exact question as ${previous.decision.decisionId}.`,
        ),
      );
      continue;
    }
    const bound: ScenarioTableSpatialDecision = Object.freeze({
      source: "tableAuthored",
      decision,
      lineage: Object.freeze({
        battleId: input.battle.state.battleId,
        scenarioSessionLineageId: sessionLineageId,
        battleRuntimeSessionIdentity,
        spatialFingerprint: initialSpatialFingerprint,
      }),
    });
    decisionByQuestion.set(questionKey, bound);
    for (const decisionId of candidateDecisionIds) {
      decisionIds.add(decisionId);
    }
    spatialDecisions.push(bound);
  }

  const invalid = nonEmptyIssues(issues);
  if (invalid !== undefined) {
    return Result.fail({ tag: "invalid-scenario-session", issues: invalid });
  }
  const spatialResult = Match.value(spatialEvidence).pipe(
    Match.when(
      { kind: "geometryDerived" },
      (): Result.Result<
        Extract<ScenarioSpatialBoundary, { readonly kind: "geometryDerived" }>,
        ScenarioSessionIssue
      > => {
        if (arena === undefined || space === undefined) {
          return Result.fail({
            tag: "invalid-scenario-session",
            issues: [
              {
                tag: "invalid-spatial-decision",
                decisionId: "scenario-geometry",
                message:
                  "A geometry-derived spatial setup must produce both an arena and a spatial snapshot.",
              },
            ],
          });
        }
        return Result.succeed(
          Object.freeze({
            kind: "geometryDerived" as const,
            arena,
            space,
          }),
        );
      },
    ),
    Match.when({ kind: "tableAuthored" }, (evidence) =>
      Result.succeed(
        Object.freeze({
          kind: "tableAuthored" as const,
          spatialFingerprint: evidence.fingerprint,
          tableAuthoredDecisions: Object.freeze(spatialDecisions),
        }),
      ),
    ),
    Match.exhaustive,
  );
  if (Result.isFailure(spatialResult))
    return Result.fail(spatialResult.failure);
  const battlefieldValue = {
    spatial: spatialResult.success,
    ambientIllumination: input.ambientIllumination,
    statBlockDamageSelectionPolicy: Object.freeze({
      ...input.statBlockDamageSelectionPolicy,
    }),
    environment: Object.freeze({
      overhead: Object.freeze({ ...input.environment.overhead }),
      barrierHeights: Object.freeze(
        input.environment.barrierHeights.map((barrier) =>
          Object.freeze({
            between: Object.freeze([
              Object.freeze({ ...barrier.between[0] }),
              Object.freeze({ ...barrier.between[1] }),
            ] as const),
            heightFeet: barrier.heightFeet,
          }),
        ),
      ),
    }),
    initialRangedAttackEnemyRelationships: Object.freeze(
      input.initialRangedAttackEnemyRelationships.map((relationship) =>
        Object.freeze({ ...relationship }),
      ),
    ),
    movementAllyRelationships: Object.freeze(
      input.movementAllyRelationships.map((relationship) =>
        Object.freeze({ ...relationship }),
      ),
    ),
    opportunityAttackEnemyRelationships: Object.freeze(
      input.opportunityAttackEnemyRelationships.map((relationship) =>
        Object.freeze({ ...relationship }),
      ),
    ),
    objects: Object.freeze(input.objects.map(freezeObject)),
  };
  const battlefield = Object.freeze(battlefieldValue);
  return Result.succeed(
    makeScenarioSession(
      input.battle,
      battlefield,
      Object.freeze({ kind: "idle" }),
      sessionLineageId,
    ),
  );
}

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

export function scenarioTokenId(
  session: ScenarioSession,
  input: string,
): ScenarioTokenId | undefined {
  const combatantId = [...session.battle.state.combatants.keys()].find(
    (candidate) => String(candidate) === input,
  );
  if (combatantId !== undefined) return combatantId;
  return session.battlefield.objects.find(
    ({ objectId }) => String(objectId) === input,
  )?.objectId;
}

export function scenarioRelation(input: {
  readonly session: ScenarioSession;
  readonly sourceId: ScenarioTokenId;
  readonly targetId: ScenarioTokenId;
}): ScenarioRelationResult {
  const question: Extract<
    ScenarioSpatialDecisionQuestion,
    { readonly kind: "relation" }
  > = {
    kind: "relation",
    sourceId: input.sourceId,
    targetId: input.targetId,
  };
  return scenarioRelationForSpatialQuestion(input.session, question);
}

type ScenarioRelationSpatialQuestion = Exclude<
  ScenarioSpatialDecisionQuestion,
  Extract<
    ScenarioSpatialDecisionQuestion,
    | { readonly kind: "movementRoute" }
    | { readonly kind: "areaControlShakeAwakeTarget" }
  >
>;

function scenarioSpatialQuestionEndpoints(
  question: ScenarioRelationSpatialQuestion,
): Readonly<{
  readonly sourceId: ScenarioTokenId;
  readonly targetId: ScenarioTokenId;
}> {
  return Match.value(question).pipe(
    Match.when({ kind: "relation" }, ({ sourceId, targetId }) => ({
      sourceId,
      targetId,
    })),
    Match.when({ kind: "spellTarget" }, ({ casterId, targetId }) => ({
      sourceId: casterId,
      targetId,
    })),
    Match.when({ kind: "objectTarget" }, ({ actorId, objectId }) => ({
      sourceId: actorId,
      targetId: objectId,
    })),
    Match.when({ kind: "attackTarget" }, ({ actorId, targetId }) => ({
      sourceId: actorId,
      targetId,
    })),
    Match.when({ kind: "grappleTarget" }, ({ grapplerId, targetId }) => ({
      sourceId: grapplerId,
      targetId,
    })),
    Match.when({ kind: "shoveTarget" }, ({ shoverId, targetId }) => ({
      sourceId: shoverId,
      targetId,
    })),
    Match.when(
      { kind: "stagedConditionShakeAwakeTarget" },
      ({ actorId, targetId }) => ({ sourceId: actorId, targetId }),
    ),
    Match.when({ kind: "helpAttackTarget" }, ({ helperId, targetEnemyId }) => ({
      sourceId: helperId,
      targetId: targetEnemyId,
    })),
    Match.exhaustive,
  );
}

function scenarioRelationForSpatialQuestion(
  session: ScenarioSession,
  question: ScenarioRelationSpatialQuestion,
): ScenarioRelationResult {
  const tableDecision =
    session.battlefield.spatial.kind === "tableAuthored"
      ? scenarioSpatialDecision(session, question)
      : ({ tag: "none" } as const);
  if (tableDecision.tag === "lineageConflict") {
    return {
      tag: "spatial-decision-lineage-conflict",
      decisionId: tableDecision.decision.decision.decisionId,
      question,
      message: `Table-authored spatial decision ${tableDecision.decision.decision.decisionId} belongs to a different ScenarioSession/BattleRuntime lineage.`,
    };
  }
  if (tableDecision.tag === "stale") {
    return {
      tag: "stale-spatial-decision",
      decisionId: tableDecision.decision.decision.decisionId,
      question,
      message: `Table-authored spatial decision ${tableDecision.decision.decision.decisionId} is stale for the current ScenarioSession spatial lineage.`,
    };
  }
  if (tableDecision.tag === "found") {
    if ("kind" in tableDecision.decision.decision.answer) {
      return {
        tag: "unknown-token",
        tokenId: "scenario-spatial-decision",
        message:
          "A movement-route answer cannot satisfy a relation, spell-target, or object-target question.",
      };
    }
    return scenarioRelationFromAnswer(
      session,
      question,
      tableDecision.decision.decision.answer,
      {
        kind: "tableAuthored",
        decisionId: tableDecision.decision.decision.decisionId,
        lineage: tableDecision.decision.lineage,
      },
    );
  }
  const geometry = spatialBoundary(session);
  if (geometry === undefined) {
    return {
      tag: "spatial-decision-required",
      question,
      message: `Scenario ${question.kind} requires a Table-authored spatial decision when tactical-space is not selected.`,
    };
  }
  const spatial = restoreSpatialState(geometry);
  if (spatial === undefined) {
    return {
      tag: "unknown-token",
      tokenId: "scenario-spatial-state",
      message:
        "Scenario geometry-derived spatial evidence could not be restored from its canonical snapshots.",
    };
  }
  const { sourceId, targetId } = scenarioSpatialQuestionEndpoints(question);
  return scenarioRelationInSpace(session, spatial, sourceId, targetId);
}

type ScenarioSpatialDecisionLookup =
  | Readonly<{ readonly tag: "none" }>
  | Readonly<{
      readonly tag: "found";
      readonly decision: ScenarioTableSpatialDecision;
    }>
  | Readonly<{
      readonly tag: "stale";
      readonly decision: ScenarioTableSpatialDecision;
    }>
  | Readonly<{
      readonly tag: "lineageConflict";
      readonly decision: ScenarioTableSpatialDecision;
    }>;

function spatialBoundary(
  session: ScenarioSession,
):
  | Extract<ScenarioSpatialBoundary, { readonly kind: "geometryDerived" }>
  | undefined {
  return session.battlefield.spatial.kind === "geometryDerived"
    ? session.battlefield.spatial
    : undefined;
}

function scenarioSpatialDecision(
  session: ScenarioSession,
  question: ScenarioSpatialDecisionQuestion,
): ScenarioSpatialDecisionLookup {
  if (session.battlefield.spatial.kind !== "tableAuthored") {
    return { tag: "none" };
  }
  const decision = session.battlefield.spatial.tableAuthoredDecisions.find(
    (candidate) =>
      spatialQuestionKey(candidate.decision.question) ===
      spatialQuestionKey(question),
  );
  if (decision === undefined) return { tag: "none" };
  if (
    decision.lineage.battleId !== session.battle.state.battleId ||
    decision.lineage.spatialFingerprint !==
      session.battlefield.spatial.spatialFingerprint
  ) {
    return { tag: "stale", decision };
  }
  if (
    decision.lineage.scenarioSessionLineageId !==
      session.lineage.scenarioSessionLineageId ||
    decision.lineage.battleRuntimeSessionIdentity !==
      session.lineage.battleRuntimeSessionIdentity
  ) {
    return { tag: "lineageConflict", decision };
  }
  return { tag: "found", decision };
}

function scenarioTablePostMoveSpatialBoundary(
  session: ScenarioSession,
  state: ScenarioTableSpatialPostMoveState,
): ScenarioSpatialBoundary {
  const decisions = state.tableAuthoredDecisions.map((decision) =>
    Object.freeze({
      source: "tableAuthored" as const,
      decision,
      lineage: Object.freeze({
        battleId: session.battle.state.battleId,
        scenarioSessionLineageId: session.lineage.scenarioSessionLineageId,
        battleRuntimeSessionIdentity:
          session.lineage.battleRuntimeSessionIdentity,
        spatialFingerprint: state.spatialFingerprint,
      }),
    }),
  );
  return Object.freeze({
    kind: "tableAuthored" as const,
    spatialFingerprint: state.spatialFingerprint,
    tableAuthoredDecisions: Object.freeze(decisions),
  });
}

function scenarioRelationFromAnswer(
  _session: ScenarioSession,
  question: ScenarioRelationSpatialQuestion,
  answer: ScenarioSpatialRelationAnswer,
  source: ScenarioSpatialWitnessSource,
): ScenarioRelationResult {
  const { sourceId, targetId } = scenarioSpatialQuestionEndpoints(question);
  const sourceToken = parseTokenId(String(sourceId));
  const targetToken = parseTokenId(String(targetId));
  if (sourceToken.tag === "error") {
    return {
      tag: "unknown-token",
      tokenId: String(sourceId),
      message: sourceToken.error.message,
    };
  }
  if (targetToken.tag === "error") {
    return {
      tag: "unknown-token",
      tokenId: String(targetId),
      message: targetToken.error.message,
    };
  }
  return {
    tag: "relation",
    relation: {
      source: sourceToken.value,
      target: targetToken.value,
      ...answer,
      spatialSource: source,
    },
  };
}

function scenarioRelationInSpace(
  session: ScenarioSession,
  space: SpatialState,
  sourceId: ScenarioTokenId,
  targetId: ScenarioTokenId,
): ScenarioRelationResult {
  const source = parseTokenId(String(sourceId));
  const target = parseTokenId(String(targetId));
  if (source.tag === "error") {
    return {
      tag: "unknown-token",
      tokenId: String(sourceId),
      message: source.error.message,
    };
  }
  if (target.tag === "error") {
    return {
      tag: "unknown-token",
      tokenId: String(targetId),
      message: target.error.message,
    };
  }
  const relationResult = relationBetween(space, source.value, target.value);
  if (relationResult.tag === "error") {
    return {
      tag: "unknown-token",
      tokenId: String(relationResult.error.token),
      message: `Scenario token ${String(relationResult.error.token)} has no current placement.`,
    };
  }
  const relation = relationResult.value;
  const interveningObjects = scenarioObjectsBetween(
    session,
    space,
    source.value,
    target.value,
  );
  return {
    tag: "relation",
    relation: {
      source: relation.source,
      target: relation.target,
      direction: relation.direction,
      distanceFeet: relation.distanceFeet,
      attackerCanSeeTarget:
        relation.sight === "clear" &&
        interveningObjects.every(({ sight }) => sight === "open"),
      cover: battleCover(
        interveningObjects.reduce(
          (cover, object) =>
            moreProtectiveCover(cover, object.interveningCover),
          relation.cover,
        ),
      ),
      traversal: interveningObjects.some(
        ({ traversal }) => traversal === "blocked",
      )
        ? "blocked"
        : "open",
      spatialSource: { kind: "geometryDerived", adapter: "tactical-space" },
    },
  };
}

export function planScenarioMovement(input: {
  readonly session: ScenarioSession;
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "runtimeCommand"; readonly command: "move" }
  >;
  readonly route: readonly [CoordinateInput, ...CoordinateInput[]];
  readonly speedKind: BattleMovementSpeedKind;
  readonly fills: readonly BattleFill[];
}): Result.Result<ScenarioMovementPlan, ScenarioMovementIssue> {
  if (input.session.movementResolution.kind !== "idle") {
    return Result.fail({
      tag: "scenario-movement-rejected",
      message:
        "Resolve the pending scenario movement interrupt before planning another route.",
    });
  }
  if (input.speedKind !== "walk") {
    return Result.fail({
      tag: "scenario-movement-rejected",
      message:
        "Scenario route composition currently supports ordinary walking on its two-dimensional grid only.",
    });
  }
  const mover = parseTokenId(String(input.subject.actorId));
  if (mover.tag === "error") {
    return Result.fail({
      tag: "scenario-movement-rejected",
      message: mover.error.message,
    });
  }
  const frontier = resolveBattleRuntimeSubject({
    session: input.session.battle,
    subject: input.subject,
    fills: [],
  });
  const movementHole =
    frontier.tag === "needsHoles" && frontier.envelope.frontier.kind === "holes"
      ? frontier.envelope.frontier.holes.find(
          (hole) => hole.kind === "movement",
        )
      : undefined;
  if (movementHole?.kind !== "movement") {
    return Result.fail({
      tag: "scenario-movement-rejected",
      message:
        "The selected battle subject does not currently expose an ordinary Movement frontier.",
    });
  }

  const movementQuestion: Extract<
    ScenarioSpatialDecisionQuestion,
    { readonly kind: "movementRoute" }
  > = {
    kind: "movementRoute",
    moverId: input.subject.actorId,
    route: input.route,
    speedKind: input.speedKind,
  };
  const tableDecision = scenarioSpatialDecision(
    input.session,
    movementQuestion,
  );
  if (tableDecision.tag === "stale") {
    return Result.fail({
      tag: "scenario-movement-rejected",
      message: `Table-authored movement route decision ${String(tableDecision.decision.decision.decisionId)} is stale for the current spatial fingerprint.`,
    });
  }
  if (tableDecision.tag === "lineageConflict") {
    return Result.fail({
      tag: "spatial-decision-lineage-conflict",
      decisionId: String(tableDecision.decision.decision.decisionId),
      question: tableDecision.decision.decision.question,
      message: `Table-authored movement route decision ${String(tableDecision.decision.decision.decisionId)} belongs to a different ScenarioSession/BattleRuntime lineage.`,
    });
  }
  if (tableDecision.tag === "found") {
    const decision = tableDecision.decision;
    if (
      !("kind" in decision.decision.answer) ||
      decision.decision.answer.kind !== "movementRoute"
    ) {
      return Result.fail({
        tag: "scenario-movement-rejected",
        message:
          "A relation answer cannot satisfy the exact movement-route question.",
      });
    }
    const answer = decision.decision.answer;
    const creatureSpaceTraversal =
      answer.creatureSpaceTraversal.kind === "fact"
        ? answer.creatureSpaceTraversal.value
        : undefined;
    const fill: Extract<BattleFill, { readonly kind: "movement" }> =
      Object.freeze({
        kind: "movement",
        holeId: movementHole.holeId,
        value: Object.freeze({
          speedKind: input.speedKind,
          path: answer.path,
          provokedOpportunityAttacks: Object.freeze(
            answer.provokedOpportunityAttacks.map((threat) =>
              Object.freeze({ ...threat }),
            ),
          ),
          ...(creatureSpaceTraversal === undefined
            ? {}
            : { creatureSpaceTraversal }),
        }),
      });
    const pricedMovementCostFeet = scenarioMovementCostFeet(
      input.session.battle.state,
      input.subject.actorId,
      fill.value,
    );
    if (Result.isFailure(pricedMovementCostFeet)) {
      return Result.fail(pricedMovementCostFeet.failure);
    }
    const postMoveSpatial = scenarioTablePostMoveSpatialBoundary(
      input.session,
      answer.postMoveSpatialState,
    );
    const movementResolution = Object.freeze({
      kind: "tableAuthoredPending" as const,
      subject: Object.freeze({ ...input.subject }),
      fill,
      pricedMovementCostFeet: pricedMovementCostFeet.success,
      decision,
      postMoveSpatial,
    });
    return Result.succeed({
      session: makeScenarioSession(
        input.session.battle,
        input.session.battlefield,
        movementResolution,
        input.session.lineage.scenarioSessionLineageId,
        input.session.tableD20TestCircumstances,
      ),
      subject: movementResolution.subject,
      fills: [fill, ...input.fills],
    });
  }

  const geometry = spatialBoundary(input.session);
  if (geometry === undefined) {
    return Result.fail({
      tag: "scenario-movement-rejected",
      message:
        "Scenario movement requires a Table-authored route when tactical-space is not selected.",
    });
  }
  const restoredSpatialState = restoreSpatialState(geometry);
  if (restoredSpatialState === undefined) {
    return Result.fail({
      tag: "scenario-movement-rejected",
      message:
        "Scenario geometry-derived spatial evidence could not be restored from its canonical snapshots.",
    });
  }

  let routeState = restoredSpatialState;
  const originFingerprint = geometry.space.fingerprint;
  const objectByToken = new Map(
    input.session.battlefield.objects.map((object) => [
      String(object.objectId),
      object,
    ]),
  );
  const combatantByToken = new Map(
    [...input.session.battle.state.combatants].map(
      ([combatantId, combatant]) => [String(combatantId), combatant],
    ),
  );
  const routeSteps: Array<{
    readonly positionId: BattleTablePositionId;
    readonly distanceFeet: MovementFeet;
  }> = [];
  const tacticalDifficultTerrainPositions = new Set<BattleTablePositionId>();
  const provokedOpportunityAttacks: BattleOpportunityAttackThreat[] = [];
  const moverState = input.session.battle.state.combatants.get(
    input.subject.actorId,
  );
  if (moverState === undefined) {
    return Result.fail({
      tag: "scenario-movement-rejected",
      message: `Scenario movement actor ${String(input.subject.actorId)} is not a current battle combatant.`,
    });
  }
  const moverSize = combatantEffectiveSize(
    input.session.battle.state,
    moverState,
  );
  const opportunityAttackEnemyRelationships =
    input.session.battlefield.opportunityAttackEnemyRelationships.filter(
      ({ moverId }) => moverId === input.subject.actorId,
    );
  if (
    opportunityAttackEnemyRelationships.length > 0 &&
    input.session.battlefield.ambientIllumination !== "brightLight"
  ) {
    return Result.fail({
      tag: "scenario-movement-rejected",
      message:
        "Scenario Opportunity Attack route projection currently supports bright-light encounters only.",
    });
  }
  for (const { reactorId } of opportunityAttackEnemyRelationships) {
    const reactor = input.session.battle.state.combatants.get(reactorId);
    if (
      reactor !== undefined &&
      combatantEffectiveSize(input.session.battle.state, reactor) !== "small" &&
      combatantEffectiveSize(input.session.battle.state, reactor) !== "medium"
    ) {
      return Result.fail({
        tag: "scenario-movement-rejected",
        message: `Scenario Opportunity Attack route projection supports only Small or Medium reactors; ${String(reactorId)} has a larger tactical footprint.`,
      });
    }
  }
  if (
    opportunityAttackEnemyRelationships.length > 0 &&
    moverSize !== "small" &&
    moverSize !== "medium"
  ) {
    return Result.fail({
      tag: "scenario-movement-rejected",
      message: `Scenario Opportunity Attack route projection supports only Small or Medium movers; ${String(input.subject.actorId)} has a different tactical footprint.`,
    });
  }
  const movementOccupants = [
    ...combatantByToken.values(),
  ].flatMap<BattleOrdinaryMovementRouteOccupant>((combatant) => {
    const placement = geometry.space.placements.find(
      ({ token }) => String(token) === String(combatant.combatantId),
    );
    if (placement === undefined) return [];
    const occupiedPositions = [
      scenarioPositionId(placement.coordinate),
    ] as const;
    if (zeroHpLifecycleIsTerminal(combatant)) {
      return [
        {
          kind: "corpse" as const,
          tokenId: combatant.combatantId,
          occupiedPositions,
        },
      ];
    }
    const occupantSize = combatantEffectiveSize(
      input.session.battle.state,
      combatant,
    );
    return [
      {
        kind: "livingCreature" as const,
        occupantId: combatant.combatantId,
        creatureSize: occupantSize,
        incapacitated: isIncapacitated(
          combatantConditions(input.session.battle.state, combatant),
        ),
        allyOfMover: input.session.battlefield.movementAllyRelationships.some(
          ({ moverId, allyId }) =>
            moverId === input.subject.actorId &&
            allyId === combatant.combatantId,
        ),
        occupiedPositions,
      },
    ];
  });
  for (const suppliedCoordinate of input.route) {
    const coordinate = parseCoordinate(suppliedCoordinate);
    if (coordinate.tag === "error") {
      return Result.fail({
        tag: "scenario-movement-rejected",
        message: coordinate.error.message,
      });
    }
    let tableRejection: string | undefined;
    const preview = previewStep(
      routeState,
      mover.value,
      coordinate.value,
      (step) => {
        const blockingObject = step.occupants
          .map(String)
          .map((token) => objectByToken.get(token))
          .find((object) => object?.traversal === "blocked");
        if (blockingObject !== undefined) {
          tableRejection = `Scenario object ${String(blockingObject.objectId)} blocks movement into the requested square.`;
          return { tag: "impassable" };
        }
        const cost =
          Number(step.distanceFeet) * (step.terrain === "difficult" ? 2 : 1);
        return { tag: "passable", weight: cost };
      },
    );
    if (preview.tag === "error") {
      return Result.fail({
        tag: "scenario-movement-rejected",
        message:
          tableRejection ??
          `Scenario route step is invalid: ${preview.error.tag}.`,
      });
    }
    const routePosition = scenarioPositionId(preview.value.step.to);
    routeSteps.push({
      positionId: routePosition,
      distanceFeet: movementFeet(Number(preview.value.step.distanceFeet)),
    });
    if (preview.value.step.terrain === "difficult") {
      tacticalDifficultTerrainPositions.add(routePosition);
    }
    const committed = commitPreview(routeState, preview.value);
    if (committed.tag === "error") {
      return Result.fail({
        tag: "scenario-movement-rejected",
        message: `Scenario route could not commit its planned step: ${committed.error.tag}.`,
      });
    }
    for (const relationship of opportunityAttackEnemyRelationships) {
      const candidates = scenarioOpportunityAttackExecutionCandidates({
        session: input.session,
        reactorId: relationship.reactorId,
        moverId: input.subject.actorId,
      });
      for (const candidate of candidates) {
        const before = scenarioRelationInSpace(
          input.session,
          routeState,
          relationship.reactorId,
          input.subject.actorId,
        );
        const after = scenarioRelationInSpace(
          input.session,
          committed.value,
          relationship.reactorId,
          input.subject.actorId,
        );
        if (
          before.tag === "relation" &&
          after.tag === "relation" &&
          before.relation.attackerCanSeeTarget &&
          opportunityAttackLeavesReach({
            beforeDistanceFeet: movementFeet(
              Number(before.relation.distanceFeet),
            ),
            afterDistanceFeet: movementFeet(
              Number(after.relation.distanceFeet),
            ),
            reachFeet: candidate.reachFeet,
          })
        ) {
          const threat = {
            reactorId: candidate.reactorId,
            distanceFeet: movementFeet(Number(before.relation.distanceFeet)),
            // The guard above plans a threat only along an open line, so a
            // reactor whose Blindsight alone reaches the mover gets none.
            moverSightFacts: {
              hasSightLine: before.relation.attackerCanSeeTarget,
              illumination: input.session.battlefield.ambientIllumination,
            },
            ...candidate.selection,
          };
          if (
            provokedOpportunityAttacks.some((provoked) =>
              opportunityAttackThreatIdentityEqual(provoked, threat),
            )
          ) {
            return Result.fail({
              tag: "scenario-movement-rejected",
              message: `Scenario route leaves ${String(relationship.reactorId)}'s reach more than once; split the movement after resolving the first Opportunity Attack window.`,
            });
          }
          provokedOpportunityAttacks.push(threat);
        }
      }
    }
    routeState = committed.value;
  }
  const destination = routeSteps.at(-1);
  if (destination === undefined) {
    return Result.fail({
      tag: "scenario-movement-rejected",
      message: "Scenario movement requires a nonempty route.",
    });
  }
  const routeFacts = deriveOrdinaryMovementTableRouteFacts({
    moverId: input.subject.actorId,
    moverSize,
    route: {
      positionsEnteredBeforeDestination: routeSteps.slice(0, -1),
      destination,
    },
    occupants: movementOccupants,
  });
  if (routeFacts.tag === "invalid") {
    return Result.fail({
      tag: "scenario-movement-rejected",
      message: routeFacts.message,
    });
  }
  // SRD 5.2.1 "Difficult Terrain" is not cumulative: a step is Difficult
  // Terrain when the tactical space marks it or a creature's space makes it so.
  const creatureSpaceDifficultTerrainPositions = new Set(
    routeFacts.difficultTerrainSteps.map(({ positionId }) => positionId),
  );
  const stepActivity = plainStepMovementActivity(
    input.session.battle.state,
    moverState,
  );
  const [firstStep, ...laterSteps] = routeSteps.map((step) =>
    Object.freeze({
      distanceFeet: step.distanceFeet,
      activity: stepActivity,
      difficultTerrain:
        tacticalDifficultTerrainPositions.has(step.positionId) ||
        creatureSpaceDifficultTerrainPositions.has(step.positionId)
          ? ("tableTerrain" as const)
          : ("none" as const),
      movesCloserThroughDirectionalArea: false,
      draggedGrappledTargetIds: Object.freeze([]),
    }),
  );
  if (firstStep === undefined) {
    return Result.fail({
      tag: "scenario-movement-rejected",
      message: "Scenario movement requires a nonempty route.",
    });
  }
  const path: BattleMovementPath = [firstStep, ...laterSteps];
  Object.freeze(path);
  const creatureSpaceTraversal = routeFacts.creatureSpaceTraversal;
  const fill: Extract<BattleFill, { readonly kind: "movement" }> =
    Object.freeze({
      kind: "movement",
      holeId: movementHole.holeId,
      value: Object.freeze({
        speedKind: input.speedKind,
        path,
        provokedOpportunityAttacks: Object.freeze(
          provokedOpportunityAttacks.map((threat) =>
            Object.freeze({ ...threat }),
          ),
        ),
        ...(creatureSpaceTraversal === undefined
          ? {}
          : { creatureSpaceTraversal }),
      }),
    });
  const pricedMovementCostFeet = scenarioMovementCostFeet(
    input.session.battle.state,
    input.subject.actorId,
    fill.value,
  );
  if (Result.isFailure(pricedMovementCostFeet)) {
    return Result.fail(pricedMovementCostFeet.failure);
  }
  const movementResolution = Object.freeze({
    kind: "geometryDerivedPending" as const,
    subject: Object.freeze({ ...input.subject }),
    fill,
    pricedMovementCostFeet: pricedMovementCostFeet.success,
    originFingerprint,
    plannedSpace: snapshot(routeState),
  });
  return Result.succeed({
    session: makeScenarioSession(
      input.session.battle,
      input.session.battlefield,
      movementResolution,
      input.session.lineage.scenarioSessionLineageId,
      input.session.tableD20TestCircumstances,
    ),
    subject: movementResolution.subject,
    fills: [fill, ...input.fills],
  });
}

export function continueScenarioMovement(input: {
  readonly session: ScenarioSession;
  readonly fills: readonly BattleFill[];
}): Result.Result<ScenarioMovementPlan, ScenarioMovementIssue> {
  const pending = input.session.movementResolution;
  if (pending.kind === "idle") {
    return Result.fail({
      tag: "scenario-movement-rejected",
      message: "No scenario movement transaction is awaiting continuation.",
    });
  }
  return Result.succeed({
    session: input.session,
    subject: pending.subject,
    fills: [pending.fill, ...input.fills],
  });
}

export type ScenarioObjectAttackProjectionIssue = Readonly<{
  readonly tag: "object-attack-projection";
  readonly message: string;
}>;

type ScenarioCreatureSpellTargetFill = Extract<
  BattleFill,
  {
    readonly kind: "targetChoice" | "spellTargetAllocation" | "spellTargetList";
  }
>;

export type ScenarioCreatureSpellTargetProjectionIssue = Readonly<{
  readonly tag: "spell-target-projection";
  readonly message: string;
}>;

function isScenarioCreatureSpellTargetFill(
  fill: BattleFill,
): fill is ScenarioCreatureSpellTargetFill {
  return (
    fill.kind === "targetChoice" ||
    fill.kind === "spellTargetAllocation" ||
    fill.kind === "spellTargetList"
  );
}

/**
 * Whether a ranged attack fill carries exactly one enemy proximity fact for
 * this attacker and procedure. The runtime checks the enemies themselves.
 */
function hasOneScopedEnemyProximityFact(
  facts: readonly BattleTargetSpatialFact[],
  scope: Pick<
    Extract<
      BattleTargetSpatialFact,
      { readonly kind: "rangedAttackEnemyProximity" }
    >,
    "attackerId" | "procedureRef"
  >,
): boolean {
  const qualifications = facts.filter(
    (fact) => fact.kind === "rangedAttackEnemyProximity",
  );
  const [qualification] = qualifications;
  return (
    qualifications.length === 1 &&
    qualification?.attackerId === scope.attackerId &&
    qualification.procedureRef === scope.procedureRef
  );
}

export function scenarioCreatureSpellTargetFills(input: {
  readonly session: ScenarioSession;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
}): Result.Result<
  readonly BattleFill[],
  ScenarioCreatureSpellTargetProjectionIssue
> {
  const projectedFills: BattleFill[] = [];
  for (const fill of input.fills) {
    const frontier = resolveBattleRuntimeSubject({
      session: input.session.battle,
      subject: input.subject,
      fills: projectedFills,
    });
    if (
      frontier.tag !== "needsHoles" ||
      frontier.envelope.frontier.kind !== "holes"
    ) {
      projectedFills.push(fill);
      continue;
    }
    const hole = frontier.envelope.frontier.holes.find(
      (candidate) =>
        candidate.holeId === fill.holeId && candidate.kind === fill.kind,
    );
    if (
      hole === undefined ||
      !("spellTargetSpatialFactRequest" in hole) ||
      hole.spellTargetSpatialFactRequest === undefined ||
      !isScenarioCreatureSpellTargetFill(fill)
    ) {
      projectedFills.push(fill);
      continue;
    }
    const request = hole.spellTargetSpatialFactRequest;
    const targetIds = Match.value(fill).pipe(
      Match.when({ kind: "targetChoice" }, ({ value }) => [value]),
      Match.when({ kind: "spellTargetAllocation" }, ({ value }) =>
        value.allocations.map(({ targetId }) => targetId),
      ),
      Match.when({ kind: "spellTargetList" }, ({ value }) => value.targetIds),
      Match.exhaustive,
    );
    const canonicalFacts: Array<
      Extract<BattleTargetSpatialFact, { readonly kind: "spellTarget" }>
    > = [];
    for (const targetId of [...new Set(targetIds)]) {
      const relation = scenarioRelationForSpatialQuestion(input.session, {
        kind: "spellTarget",
        casterId: request.casterId,
        targetId,
        sourceProcedureRef: request.sourceProcedureRef,
      });
      if (relation.tag !== "relation") {
        return Result.fail({
          tag: "spell-target-projection",
          message: relation.message,
        });
      }
      if (
        Number(relation.relation.distanceFeet) > Number(request.rangeFeet) ||
        relation.relation.cover === "total" ||
        (request.visibility === "requiresSight" &&
          !relation.relation.attackerCanSeeTarget)
      ) {
        continue;
      }
      canonicalFacts.push({
        kind: "spellTarget" as const,
        ...ruledCoverField(relation.relation.cover),
        casterId: request.casterId,
        targetId,
        sourceProcedureRef: request.sourceProcedureRef,
        ...(request.requiresExactDistance === true
          ? {
              distanceFeet: movementFeet(
                Number(relation.relation.distanceFeet),
              ),
            }
          : {}),
      });
    }
    if (
      canonicalFacts.length > 0 &&
      request.requiresEnemyProximityQualification === true
    ) {
      if (
        !hasOneScopedEnemyProximityFact(fill.spatialFacts ?? [], {
          attackerId: request.casterId,
          procedureRef: request.sourceProcedureRef,
        })
      ) {
        return Result.fail({
          tag: "spell-target-projection",
          message: `requiresEnemyProximityQualification is true for casterId ${String(request.casterId)} and sourceProcedureRef ${String(request.sourceProcedureRef)}. Supply exactly one rangedAttackEnemyProximity spatial fact scoped to those references, with the complete Table-decided enemy list and each enemy's current distanceFeet and enemyCanSeeAttacker. Use enemies: [] only after checking none qualify. The retained initial enemy relationships do not establish this cast's complete qualification.`,
        });
      }
    }
    projectedFills.push(
      Match.value(fill).pipe(
        Match.when({ kind: "targetChoice" }, (targetChoice) => ({
          ...targetChoice,
          spatialFacts: [
            ...(targetChoice.spatialFacts ?? []).filter(
              ({ kind }) => kind !== "spellTarget",
            ),
            ...canonicalFacts,
          ],
        })),
        Match.when({ kind: "spellTargetAllocation" }, (allocation) => ({
          ...allocation,
          spatialFacts: [
            ...allocation.spatialFacts.filter(
              ({ kind }) => kind !== "spellTarget",
            ),
            ...canonicalFacts,
          ],
        })),
        Match.when({ kind: "spellTargetList" }, (targetList) => ({
          ...targetList,
          spatialFacts: [
            ...targetList.spatialFacts.filter(
              ({ kind }) => kind !== "spellTarget",
            ),
            ...canonicalFacts,
          ],
        })),
        Match.exhaustive,
      ),
    );
  }
  return Result.succeed(projectedFills);
}

export type ScenarioAttackTargetProjectionIssue = Readonly<{
  readonly tag: "attack-target-projection";
  readonly message: string;
}>;

export type ScenarioTableSpatialFactProjectionIssue = Readonly<{
  readonly tag: "table-spatial-fact-projection";
  readonly message: string;
}>;

function scenarioHelpAttackTargetEligibility(input: {
  readonly session: ScenarioSession;
  readonly helperId: CombatantId;
  readonly targetEnemyId: CombatantId;
}): Result.Result<
  ScenarioSpatialRelation,
  ScenarioTableSpatialFactProjectionIssue
> {
  const question: Extract<
    ScenarioSpatialDecisionQuestion,
    { readonly kind: "helpAttackTarget" }
  > = {
    kind: "helpAttackTarget",
    helperId: input.helperId,
    targetEnemyId: input.targetEnemyId,
  };
  const relation = scenarioRelationForSpatialQuestion(input.session, question);
  if (relation.tag !== "relation") {
    return Result.fail({
      tag: "table-spatial-fact-projection",
      message: relation.message,
    });
  }
  if (
    !scenarioTableSpatialFactDistanceWithinLimit(
      question,
      relation.relation.distanceFeet,
    )
  ) {
    return Result.fail({
      tag: "table-spatial-fact-projection",
      message: `The helpAttackTarget spatial witness is outside the supported ${HELP_ATTACK_TARGET_ADJACENCY_FEET}-foot adjacency boundary.`,
    });
  }
  return Result.succeed(relation.relation);
}

export type ScenarioTableSpatialFactQuestion = Extract<
  ScenarioSpatialDecisionQuestion,
  | { readonly kind: "grappleTarget" }
  | { readonly kind: "shoveTarget" }
  | { readonly kind: "stagedConditionShakeAwakeTarget" }
  | { readonly kind: "areaControlShakeAwakeTarget" }
  | { readonly kind: "helpAttackTarget" }
>;

type ScenarioDistanceBoundTableSpatialFactQuestion = Exclude<
  ScenarioTableSpatialFactQuestion,
  { readonly kind: "areaControlShakeAwakeTarget" }
>;

type ScenarioTableSpatialFactQuestionForSubject = Extract<
  ScenarioTableSpatialFactQuestion,
  | { readonly kind: "grappleTarget" }
  | { readonly kind: "shoveTarget" }
  | { readonly kind: "stagedConditionShakeAwakeTarget" }
  | { readonly kind: "areaControlShakeAwakeTarget" }
>;

export function scenarioTableSpatialFactDistanceLimitFeet(
  question: ScenarioDistanceBoundTableSpatialFactQuestion,
): MovementFeet {
  return Match.value(question).pipe(
    Match.when({ kind: "grappleTarget" }, () => GRAPPLE_TARGET_REACH_FEET),
    Match.when({ kind: "shoveTarget" }, () => SHOVE_TARGET_REACH_FEET),
    Match.when(
      { kind: "stagedConditionShakeAwakeTarget" },
      () => HIT_POINT_BUDGET_CONDITION_SHAKE_AWAKE_ADJACENCY_FEET,
    ),
    Match.when(
      { kind: "helpAttackTarget" },
      () => HELP_ATTACK_TARGET_ADJACENCY_FEET,
    ),
    Match.exhaustive,
  );
}

export function scenarioTableSpatialFactDistanceWithinLimit(
  question: ScenarioDistanceBoundTableSpatialFactQuestion,
  distanceFeet: MovementFeet | DistanceFeet,
): boolean {
  return (
    Number(distanceFeet) <=
    Number(scenarioTableSpatialFactDistanceLimitFeet(question))
  );
}

function scenarioTableSpatialFactForQuestion(
  question: ScenarioDistanceBoundTableSpatialFactQuestion,
): BattleTargetSpatialFact {
  return Match.value(question).pipe(
    Match.when({ kind: "grappleTarget" }, ({ grapplerId, targetId }) => ({
      kind: "grappleTargetWithinReach" as const,
      grapplerId,
      targetId,
    })),
    Match.when({ kind: "shoveTarget" }, ({ shoverId, targetId }) => ({
      kind: "shoveTargetWithinReach" as const,
      shoverId,
      targetId,
    })),
    Match.when(
      { kind: "stagedConditionShakeAwakeTarget" },
      ({ actorId, targetId }) => ({
        kind: "stagedConditionShakeAwakeActorWithin5Feet" as const,
        actorId,
        targetId,
      }),
    ),
    Match.when({ kind: "helpAttackTarget" }, ({ helperId, targetEnemyId }) => ({
      kind: "helpAttackTargetWithin5Feet" as const,
      helperId,
      targetEnemyId,
    })),
    Match.exhaustive,
  );
}

export function scenarioAreaControlShakeAwakePhysicalReachabilityFact(
  session: ScenarioSession,
  question: Extract<
    ScenarioTableSpatialFactQuestion,
    { readonly kind: "areaControlShakeAwakeTarget" }
  >,
): Result.Result<
  Extract<
    BattleTargetSpatialFact,
    { readonly kind: "areaControlShakeAwakePhysicalReachability" }
  >,
  ScenarioTableSpatialFactProjectionIssue
> {
  if (session.battlefield.spatial.kind !== "tableAuthored") {
    return Result.fail({
      tag: "table-spatial-fact-projection",
      message:
        "Area-control shake-awake physical reachability requires an exact Table-authored actor/target decision; geometry distance is not a rules criterion.",
    });
  }
  const decision = scenarioSpatialDecision(session, question);
  if (decision.tag !== "found") {
    return Result.fail({
      tag: "table-spatial-fact-projection",
      message:
        decision.tag === "stale"
          ? `Table-authored area-control physical reachability decision ${String(decision.decision.decision.decisionId)} is stale for the current ScenarioSession spatial lineage.`
          : decision.tag === "lineageConflict"
            ? `Table-authored area-control physical reachability decision ${String(decision.decision.decision.decisionId)} belongs to a different ScenarioSession/BattleRuntime lineage.`
            : "Area-control shake-awake physical reachability requires an exact Table-authored actor/target decision.",
    });
  }
  return Result.succeed({
    kind: "areaControlShakeAwakePhysicalReachability",
    actorId: question.actorId,
    targetId: question.targetId,
  });
}

type ScenarioTableSpatialFactQuestionFactory = (
  targetId: CombatantId,
) => ScenarioTableSpatialFactQuestionForSubject;

function scenarioTableSpatialFactQuestionFactoryForSubject(
  subject: BattleSubject,
): ScenarioTableSpatialFactQuestionFactory | undefined {
  if (subject.tag !== "action") return undefined;
  return Match.value(subject).pipe(
    Match.when(
      { tag: "action", action: "grapple" },
      ({ actorId }) =>
        (targetId: CombatantId) => ({
          kind: "grappleTarget" as const,
          grapplerId: actorId,
          targetId,
        }),
    ),
    Match.when(
      { tag: "action", action: "shove" },
      ({ actorId }) =>
        (targetId: CombatantId) => ({
          kind: "shoveTarget" as const,
          shoverId: actorId,
          targetId,
        }),
    ),
    Match.when(
      { tag: "action", action: "shakeAwakeFromStagedCondition" },
      ({ actorId }) =>
        (targetId: CombatantId) => ({
          kind: "stagedConditionShakeAwakeTarget" as const,
          actorId,
          targetId,
        }),
    ),
    Match.when(
      { tag: "action", action: "shakeAwakeFromAreaControl" },
      ({ actorId }) =>
        (targetId: CombatantId) => ({
          kind: "areaControlShakeAwakeTarget" as const,
          actorId,
          targetId,
        }),
    ),
    Match.orElse(() => undefined),
  );
}

function scenarioTableSpatialFactQuestionForSubject(
  subject: BattleSubject,
  targetId: CombatantId,
): ScenarioTableSpatialFactQuestionForSubject | undefined {
  return scenarioTableSpatialFactQuestionFactoryForSubject(subject)?.(targetId);
}

/**
 * Projects the exact Table/geometry spatial witness for target choices and
 * Help enemy decisions whose Battle hole consumes a reach or adjacency fact.
 * The caller supplies the target; only the spatial witness is automatic and
 * canonical.
 */
export function scenarioTableSpatialFactFills(input: {
  readonly session: ScenarioSession;
  readonly subject: BattleSubject;
  readonly fills: readonly PlayerBattleFill[];
}): Result.Result<
  readonly BattleFill[],
  ScenarioTableSpatialFactProjectionIssue
> {
  const projectedFills: BattleFill[] = [];
  for (const fill of input.fills) {
    const frontier = resolveBattleRuntimeSubject({
      session: input.session.battle,
      subject: input.subject,
      fills: projectedFills,
    });
    if (fill.kind === "helpAttackEnemyDecision") {
      if (
        frontier.tag !== "needsHoles" ||
        frontier.envelope.frontier.kind !== "holes" ||
        input.subject.tag !== "action" ||
        input.subject.action !== "helpAttack"
      ) {
        return Result.fail({
          tag: "table-spatial-fact-projection",
          message:
            "The Help enemy choice does not match the pending Help attack target question.",
        });
      }
      const eligibility = scenarioHelpAttackTargetEligibility({
        session: input.session,
        helperId: input.subject.actorId,
        targetEnemyId: fill.targetEnemyId,
      });
      if (Result.isFailure(eligibility))
        return Result.fail(eligibility.failure);
      projectedFills.push({
        kind: "helpAttackEnemyDecision",
        holeId: fill.holeId,
        targetEnemyId: fill.targetEnemyId,
        targetWithinFiveFeetOfHelper: true,
      });
      continue;
    }

    if (
      frontier.tag !== "needsHoles" ||
      frontier.envelope.frontier.kind !== "holes"
    ) {
      projectedFills.push(fill);
      continue;
    }

    if (
      fill.kind === "abilityCheck" &&
      input.subject.tag === "action" &&
      input.subject.action === "escapeSpellRestraint" &&
      input.subject.actorId !== input.subject.targetId
    ) {
      return Result.fail({
        tag: "table-spatial-fact-projection",
        message:
          "Escape Spell Restraint by a helper is unsupported: the public Battle hole exposes no canonical reach constraint, so spatial facts cannot be player-authored.",
      });
    }

    if (
      fill.kind === "abilityCheck" &&
      input.subject.tag === "action" &&
      input.subject.action === "stanchWound" &&
      input.subject.actorId !== input.subject.targetId
    ) {
      return Result.fail({
        tag: "table-spatial-fact-projection",
        message:
          "Stanching another creature's wound is unsupported: the public Battle hole exposes no canonical reach constraint, so spatial facts cannot be player-authored.",
      });
    }

    if (
      input.subject.tag === "action" &&
      input.subject.action === "detachCreature" &&
      input.subject.actorId !== input.subject.targetId
    ) {
      return Result.fail({
        tag: "table-spatial-fact-projection",
        message:
          "Detaching a monster from another creature is unsupported: the public Battle hole exposes no canonical reach constraint, so spatial facts cannot be player-authored.",
      });
    }

    if (fill.kind !== "targetChoice") {
      projectedFills.push(fill);
      continue;
    }
    const targetQuestion = scenarioTableSpatialFactQuestionForSubject(
      input.subject,
      fill.value,
    );
    if (targetQuestion === undefined) {
      projectedFills.push(fill);
      continue;
    }
    const targetHole = frontier.envelope.frontier.holes.find(
      (hole) => hole.kind === "targetChoice" && hole.holeId === fill.holeId,
    );
    if (targetHole?.kind !== "targetChoice") {
      projectedFills.push(fill);
      continue;
    }
    const fact =
      targetQuestion.kind === "areaControlShakeAwakeTarget"
        ? scenarioAreaControlShakeAwakePhysicalReachabilityFact(
            input.session,
            targetQuestion,
          )
        : (() => {
            const relation = scenarioRelationForSpatialQuestion(
              input.session,
              targetQuestion,
            );
            if (relation.tag !== "relation") {
              return Result.fail({
                tag: "table-spatial-fact-projection" as const,
                message: relation.message,
              });
            }
            if (
              !scenarioTableSpatialFactDistanceWithinLimit(
                targetQuestion,
                relation.relation.distanceFeet,
              )
            ) {
              return Result.fail({
                tag: "table-spatial-fact-projection" as const,
                message: `The ${targetQuestion.kind} spatial witness is outside the supported ${scenarioTableSpatialFactDistanceLimitFeet(targetQuestion)}-foot reach/adjacency boundary.`,
              });
            }
            return Result.succeed(
              scenarioTableSpatialFactForQuestion(targetQuestion),
            );
          })();
    if (Result.isFailure(fact)) return Result.fail(fact.failure);
    const canonicalKinds: ReadonlySet<BattleTargetSpatialFact["kind"]> =
      new Set([
        "grappleTargetWithinReach",
        "shoveTargetWithinReach",
        "stagedConditionShakeAwakeActorWithin5Feet",
        "areaControlShakeAwakePhysicalReachability",
        "helpAttackTargetWithin5Feet",
      ]);
    projectedFills.push({
      ...fill,
      spatialFacts: [
        ...(fill.spatialFacts ?? []).filter(
          (candidate) => !canonicalKinds.has(candidate.kind),
        ),
        fact.success,
      ],
    });
  }
  return Result.succeed(projectedFills);
}

type ScenarioAttackRange =
  | Readonly<{ readonly kind: "meleeReach" }>
  | Readonly<{
      readonly kind: "rangedRange";
      readonly band: "normal" | "long";
    }>;

function scenarioAttackRange(input: {
  readonly constraint: AttackTargetConstraint;
  readonly distanceFeet: number;
  readonly targetLabel: "Target" | "Object";
}): Result.Result<ScenarioAttackRange, string> {
  return Match.value(input.constraint).pipe(
    Match.when({ kind: "meleeReach" }, ({ reachFeet }) =>
      input.distanceFeet <= Number(reachFeet)
        ? Result.succeed({ kind: "meleeReach" as const })
        : Result.fail(
            `${input.targetLabel} is ${input.distanceFeet} feet away, outside ${Number(reachFeet)}-foot reach.`,
          ),
    ),
    Match.when({ kind: "rangedRange" }, ({ normalFeet, longFeet }) =>
      input.distanceFeet <= Number(normalFeet)
        ? Result.succeed({
            kind: "rangedRange" as const,
            band: "normal" as const,
          })
        : input.distanceFeet <= Number(longFeet)
          ? Result.succeed({
              kind: "rangedRange" as const,
              band: "long" as const,
            })
          : Result.fail(
              `${input.targetLabel} is ${input.distanceFeet} feet away, outside ${Number(longFeet)}-foot long range.`,
            ),
    ),
    Match.exhaustive,
  );
}

type ScenarioAttackTargetEligibility =
  | Readonly<{
      readonly tag: "eligible";
      readonly relation: ScenarioSpatialRelation;
      readonly range: ScenarioAttackRange;
    }>
  | Readonly<{
      readonly tag: "out-of-range" | "total-cover";
      readonly message: string;
    }>;

function scenarioAttackTargetEligibility(input: {
  readonly session: ScenarioSession;
  readonly attack: NonNullable<BattleTargetChoiceHole["attack"]>;
  readonly targetId: CombatantId;
}): Result.Result<
  ScenarioAttackTargetEligibility,
  ScenarioAttackTargetProjectionIssue
> {
  const relation = scenarioRelationForSpatialQuestion(input.session, {
    kind: "attackTarget",
    actorId: input.attack.actorId,
    targetId: input.targetId,
    sourceProcedureRef: input.attack.selection.procedureRef,
    targetConstraint: input.attack.targetConstraint.kind,
  });
  if (relation.tag !== "relation") {
    return Result.fail({
      tag: "attack-target-projection",
      message: relation.message,
    });
  }
  const range = scenarioAttackRange({
    constraint: input.attack.targetConstraint,
    distanceFeet: Number(relation.relation.distanceFeet),
    targetLabel: "Target",
  });
  if (Result.isFailure(range)) {
    return Result.succeed({
      tag: "out-of-range",
      message: range.failure,
    });
  }
  if (coverTargeting(relation.relation.cover).tag === "totalCover") {
    return Result.succeed({
      tag: "total-cover",
      message: "Target has Total Cover and cannot be targeted directly.",
    });
  }
  return Result.succeed({
    tag: "eligible",
    relation: relation.relation,
    range: range.success,
  });
}

export function scenarioAttackTargetFills(input: {
  readonly session: ScenarioSession;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
}): Result.Result<readonly BattleFill[], ScenarioAttackTargetProjectionIssue> {
  const projectedFills: BattleFill[] = [];
  for (const fill of input.fills) {
    const frontier = resolveBattleRuntimeSubject({
      session: input.session.battle,
      subject: input.subject,
      fills: projectedFills,
    });
    if (
      frontier.tag !== "needsHoles" ||
      frontier.envelope.frontier.kind !== "holes" ||
      fill.kind !== "targetChoice"
    ) {
      projectedFills.push(fill);
      continue;
    }
    const targetHole = frontier.envelope.frontier.holes.find(
      (hole) =>
        hole.kind === "targetChoice" &&
        hole.holeId === fill.holeId &&
        hole.attack !== undefined,
    );
    if (
      targetHole?.kind !== "targetChoice" ||
      targetHole.attack === undefined
    ) {
      projectedFills.push(fill);
      continue;
    }
    const attack = targetHole.attack;
    const eligibility = scenarioAttackTargetEligibility({
      session: input.session,
      attack,
      targetId: fill.value,
    });
    if (Result.isFailure(eligibility)) {
      return Result.fail({
        tag: "attack-target-projection",
        message: eligibility.failure.message,
      });
    }
    if (eligibility.success.tag !== "eligible") {
      return Result.fail({
        tag: "attack-target-projection",
        message: eligibility.success.message,
      });
    }
    if (attack.targetConstraint.kind === "rangedRange") {
      if (
        !hasOneScopedEnemyProximityFact(fill.spatialFacts ?? [], {
          attackerId: attack.actorId,
          procedureRef: attack.selection.procedureRef,
        })
      ) {
        return Result.fail({
          tag: "attack-target-projection",
          message: `A ranged attack by ${String(attack.actorId)} with procedureRef ${String(attack.selection.procedureRef)} needs exactly one rangedAttackEnemyProximity spatial fact scoped to those references, with the complete Table-decided enemy list and each enemy's current distanceFeet and enemyCanSeeAttacker. Use enemies: [] only after checking none qualify.`,
        });
      }
    }
    const { relation } = eligibility.success;
    const distanceFact = {
      kind: "attackTargetDistance" as const,
      actorId: attack.actorId,
      targetId: fill.value,
      ...attack.selection,
      distanceFeet: movementFeet(Number(relation.distanceFeet)),
      ...ruledCoverField(relation.cover),
    };
    const canonicalSightFact = relation.attackerCanSeeTarget
      ? undefined
      : {
          kind: "attackAttackerCannotSeeTarget" as const,
          attackerId: attack.actorId,
          targetId: fill.value,
        };
    projectedFills.push({
      ...fill,
      spatialFacts: [
        ...(fill.spatialFacts ?? []).filter(
          (fact) =>
            fact.kind !== "attackTargetDistance" &&
            fact.kind !== "attackAttackerCannotSeeTarget" &&
            fact.kind !== "attackTargetCannotSeeAttacker",
        ),
        distanceFact,
        ...(canonicalSightFact === undefined ? [] : [canonicalSightFact]),
      ],
    });
  }
  return Result.succeed(projectedFills);
}

export function scenarioObjectAttackFills(input: {
  readonly session: ScenarioSession;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
}): Result.Result<readonly BattleFill[], ScenarioObjectAttackProjectionIssue> {
  const objectTargetFill = input.fills.find(
    (fill) =>
      fill.kind === "objectTargetChoice" &&
      (fill.spatialFacts.length === 0 ||
        fill.spatialFacts.some(({ kind }) => kind === "attackObjectTarget")),
  );
  if (objectTargetFill?.kind !== "objectTargetChoice") {
    return Result.succeed(input.fills);
  }
  const object = input.session.battlefield.objects.find(
    ({ objectId }) => objectId === objectTargetFill.value,
  );
  if (object === undefined) {
    return Result.fail({
      tag: "object-attack-projection",
      message: `Unknown scenario object ${String(objectTargetFill.value)}.`,
    });
  }
  const frontier = resolveBattleRuntimeSubject({
    session: input.session.battle,
    subject: input.subject,
    fills: [],
  });
  const targetHole =
    frontier.tag === "needsHoles" && frontier.envelope.frontier.kind === "holes"
      ? frontier.envelope.frontier.holes.find(
          (hole) =>
            hole.kind === "targetChoice" &&
            hole.holeId === objectTargetFill.holeId &&
            hole.attack?.acceptsObjectTarget === true,
        )
      : undefined;
  if (targetHole?.kind !== "targetChoice" || targetHole.attack === undefined) {
    return Result.fail({
      tag: "object-attack-projection",
      message:
        "The selected battle procedure has no ordinary-object target frontier.",
    });
  }
  const attack = targetHole.attack;
  if (attack.requiresObjectFlammability === true) {
    return Result.fail({
      tag: "object-attack-projection",
      message:
        "The selected attack starts fires, and scenario objects don't state whether they can burn.",
    });
  }
  const relation = scenarioRelationForSpatialQuestion(input.session, {
    kind: "objectTarget",
    actorId: attack.actorId,
    objectId: object.objectId,
    sourceProcedureRef: attack.selection.procedureRef,
  });
  if (relation.tag !== "relation") {
    return Result.fail({
      tag: "object-attack-projection",
      message: relation.message,
    });
  }
  const distanceFeet = Number(relation.relation.distanceFeet);
  const range = scenarioAttackRange({
    constraint: attack.targetConstraint,
    distanceFeet,
    targetLabel: "Object",
  });
  if (Result.isFailure(range)) {
    return Result.fail({
      tag: "object-attack-projection",
      message: range.failure,
    });
  }
  const canonicalFill: BattleFill = {
    ...objectTargetFill,
    spatialFacts: [
      {
        kind: "attackObjectTarget",
        actorId: attack.actorId,
        objectId: object.objectId,
        range: Match.value(range.success).pipe(
          Match.when({ kind: "meleeReach" }, () => ({
            kind: "meleeReach" as const,
          })),
          Match.when({ kind: "rangedRange" }, ({ band }) => ({
            kind: "rangedRange" as const,
            band,
            enemyWithin5FeetCanSeeAttacker:
              scenarioEnemyWithinFiveFeetCanSeeAttacker(
                input.session,
                attack.actorId,
              ),
          })),
          Match.exhaustive,
        ),
        attackerCanSeeObject: relation.relation.attackerCanSeeTarget,
        cover: relation.relation.cover,
        armorClass: object.armorClass,
        damageDisposition: object.damageDisposition,
      },
    ],
  };
  return Result.succeed(
    input.fills.map((fill) =>
      fill === objectTargetFill ? canonicalFill : fill,
    ),
  );
}

export function scenarioSessionIssueMessage(
  issue: ScenarioSessionIssue,
): string {
  return issue.issues.map(({ message }) => message).join(" ");
}

export function isScenarioSession(value: unknown): value is ScenarioSession {
  return (
    typeof value === "object" &&
    value !== null &&
    sessions.has(value) &&
    isBattleRuntimeSession(Reflect.get(value, "battle"))
  );
}

function admitScenarioBattleSuccessor(
  session: ScenarioSession,
  battle: BattleRuntimeSession,
): Result.Result<void, ScenarioSessionUpdateIssue> {
  if (session.battle.state.battleId !== battle.state.battleId) {
    return Result.fail({
      tag: "battle-lineage-conflict",
      expectedBattleId: session.battle.state.battleId,
      receivedBattleId: battle.state.battleId,
      message: `Scenario battle ${String(session.battle.state.battleId)} cannot adopt battle ${String(battle.state.battleId)}.`,
    });
  }
  if (
    battle !== session.battle &&
    !battleRuntimeSessionFollows(battle, session.battle)
  ) {
    return Result.fail(
      spatialDecisionIssue(
        "spatial-decision-lineage-conflict",
        "scenario-session",
        "ScenarioSession cannot adopt an unrelated same-battle BattleRuntime session; results must follow the current runtime session directly.",
      ),
    );
  }
  if (battle.context !== session.battle.context) {
    return Result.fail(
      spatialDecisionIssue(
        "spatial-decision-lineage-conflict",
        "scenario-session",
        "ScenarioSession cannot adopt a same-battle BattleRuntime session from a different admitted context.",
      ),
    );
  }
  return Result.succeed(undefined);
}

export function scenarioSessionWithBattleResult(
  session: ScenarioSession,
  result: BattleRuntimeResolutionResult,
): Result.Result<ScenarioSession, ScenarioSessionUpdateIssue> {
  const battle = result.session;
  const admittedBattle = admitScenarioBattleSuccessor(session, battle);
  if (Result.isFailure(admittedBattle))
    return Result.fail(admittedBattle.failure);
  const { objectDamages, movements } = Match.value(result).pipe(
    Match.when({ tag: "resolved" }, (resolved) => ({
      objectDamages: resolved.objectDamages ?? [],
      movements: resolved.movements ?? [],
    })),
    Match.when({ tag: "needsHoles" }, () => ({
      objectDamages: [],
      movements: [],
    })),
    Match.when({ tag: "invalid" }, () => ({
      objectDamages: [],
      movements: [],
    })),
    Match.exhaustive,
  );
  let objects = session.battlefield.objects;
  for (const outcome of objectDamages) {
    const index = objects.findIndex(
      ({ objectId }) => objectId === outcome.objectId,
    );
    if (index < 0) {
      return Result.fail({
        tag: "unknown-object-damage",
        objectId: outcome.objectId,
        message: `Battle damage referred to unknown scenario object ${String(outcome.objectId)}.`,
      });
    }
    if (outcome.kind === "tableResolved") continue;
    const object = objects[index]!;
    if (
      object.damageDisposition.kind === "tableResolved" ||
      object.damageDisposition.hitPoints !== outcome.priorHitPoints
    ) {
      return Result.fail({
        tag: "object-damage-state-conflict",
        objectId: outcome.objectId,
        outcomePriorHitPoints: outcome.priorHitPoints,
        message: `Battle damage for scenario object ${String(outcome.objectId)} does not continue from its current Hit Points.`,
      });
    }
    const replacement = freezeObject({
      ...object,
      damageDisposition:
        object.damageDisposition.kind === "hitPointsWithDamageThreshold"
          ? {
              kind: "hitPointsWithDamageThreshold",
              hitPoints: outcome.nextHitPoints,
              damageThreshold: object.damageDisposition.damageThreshold,
            }
          : { kind: "hitPoints", hitPoints: outcome.nextHitPoints },
    });
    objects = Object.freeze([
      ...objects.slice(0, index),
      replacement,
      ...objects.slice(index + 1),
    ]);
  }
  if (movements.length > 1) {
    return Result.fail({
      tag: "multiple-battle-movements",
      message:
        "One scenario operation cannot commit more than one tactical movement.",
    });
  }
  const [movement] = movements;
  const pendingMovement = session.movementResolution;
  if (movement !== undefined && pendingMovement.kind === "idle") {
    return Result.fail({
      tag: "unexpected-battle-movement",
      message: "Battle resolved movement without a table-owned scenario route.",
    });
  }
  if (
    movement !== undefined &&
    pendingMovement.kind === "geometryDerivedPending" &&
    (session.battlefield.spatial.kind !== "geometryDerived" ||
      session.battlefield.spatial.space.fingerprint !==
        pendingMovement.originFingerprint ||
      !sameScenarioMovement(movement, pendingMovement))
  ) {
    return Result.fail({
      tag: "movement-outcome-conflict",
      message:
        "Battle resolved movement that does not match the pending scenario route.",
    });
  }
  if (
    movement !== undefined &&
    pendingMovement.kind === "tableAuthoredPending" &&
    !sameScenarioMovement(movement, pendingMovement)
  ) {
    return Result.fail({
      tag: "movement-outcome-conflict",
      message:
        "Battle resolved movement that does not match the Table-authored route consequence.",
    });
  }
  const movementResolution =
    movement === undefined
      ? session.movementResolution
      : ({ kind: "idle" } as const);
  if (
    movement !== undefined &&
    pendingMovement.kind === "geometryDerivedPending"
  ) {
    if (session.battlefield.spatial.kind !== "geometryDerived") {
      return Result.fail({
        tag: "movement-outcome-conflict",
        message:
          "Geometry-derived movement cannot commit against a Table-authored spatial boundary.",
      });
    }
    const battlefield: ScenarioBattlefield = Object.freeze({
      ...session.battlefield,
      objects,
      spatial: Object.freeze({
        ...session.battlefield.spatial,
        space: pendingMovement.plannedSpace,
      }),
    });
    return Result.succeed(
      makeScenarioSession(
        battle,
        battlefield,
        movementResolution,
        session.lineage.scenarioSessionLineageId,
        session.tableD20TestCircumstances,
      ),
    );
  }
  const nextSpatialBoundary =
    movement !== undefined && pendingMovement.kind === "tableAuthoredPending"
      ? pendingMovement.postMoveSpatial
      : session.battlefield.spatial;
  const spatial =
    nextSpatialBoundary.kind === "tableAuthored"
      ? rebindTableSpatialBoundary(
          nextSpatialBoundary,
          battle,
          session.lineage.scenarioSessionLineageId,
        )
      : nextSpatialBoundary;
  const battlefield: ScenarioBattlefield = Object.freeze({
    ...session.battlefield,
    objects,
    spatial,
  });
  return Result.succeed(
    makeScenarioSession(
      battle,
      battlefield,
      movementResolution,
      session.lineage.scenarioSessionLineageId,
      session.tableD20TestCircumstances,
    ),
  );
}

export function scenarioSessionAfterRejectedMovement(
  session: ScenarioSession,
  result: Extract<BattleRuntimeResolutionResult, { readonly tag: "invalid" }>,
): Result.Result<ScenarioSession, ScenarioSessionUpdateIssue> {
  const battle = result.session;
  const admittedBattle = admitScenarioBattleSuccessor(session, battle);
  if (Result.isFailure(admittedBattle))
    return Result.fail(admittedBattle.failure);
  return Result.succeed(
    makeScenarioSession(
      battle,
      session.battlefield,
      { kind: "idle" },
      session.lineage.scenarioSessionLineageId,
      session.tableD20TestCircumstances,
    ),
  );
}

function rebindTableSpatialBoundary(
  boundary: Extract<
    ScenarioSpatialBoundary,
    { readonly kind: "tableAuthored" }
  >,
  battle: BattleRuntimeSession,
  sessionLineageId: ScenarioSessionLineageId,
): ScenarioSpatialBoundary {
  const battleRuntimeSessionIdentity = runtimeValueIdentity(battle);
  return Object.freeze({
    kind: "tableAuthored" as const,
    spatialFingerprint: boundary.spatialFingerprint,
    tableAuthoredDecisions: Object.freeze(
      boundary.tableAuthoredDecisions.map((candidate) =>
        Object.freeze({
          ...candidate,
          lineage: Object.freeze({
            ...candidate.lineage,
            battleId: battle.state.battleId,
            scenarioSessionLineageId: sessionLineageId,
            battleRuntimeSessionIdentity,
          }),
        }),
      ),
    ),
  });
}

function restoreSpatialState(
  boundary: Extract<
    ScenarioSpatialBoundary,
    { readonly kind: "geometryDerived" }
  >,
): SpatialState | undefined {
  const restored = restoreState(boundary.arena, boundary.space);
  return restored.tag === "error" ? undefined : restored.value;
}

/**
 * The Movement a scenario route's fill spends, priced from its path by the
 * same algorithm Battle uses, so a resolved movement can be matched to it.
 */
function scenarioMovementCostFeet(
  state: BattleRuntimeSession["state"],
  moverId: CombatantId,
  value: Extract<BattleFill, { readonly kind: "movement" }>["value"],
): Result.Result<
  MovementFeet,
  { readonly tag: "scenario-movement-rejected"; readonly message: string }
> {
  const mover = state.combatants.get(moverId);
  const priced =
    mover === undefined
      ? ({
          tag: "invalid",
          message: "The scenario mover is not in the battle.",
        } as const)
      : priceBattleMovementPath(state, mover, value);
  return priced.tag === "invalid"
    ? Result.fail({
        tag: "scenario-movement-rejected",
        message: priced.message,
      })
    : Result.succeed(battleMovementPathCostFeet(priced));
}

function sameScenarioMovement(
  movement: BattleResolvedMovement,
  pending: Extract<
    ScenarioMovementResolution,
    { readonly kind: "geometryDerivedPending" | "tableAuthoredPending" }
  >,
): boolean {
  const value = pending.fill.value;
  return (
    movement.moverId === pending.subject.actorId &&
    movement.speedKind === value.speedKind &&
    movement.movementCostFeet === pending.pricedMovementCostFeet &&
    sameOpportunityAttackThreats(
      movement.provokedOpportunityAttacks,
      value.provokedOpportunityAttacks,
    ) &&
    movement.spendsTurnMovement === true &&
    movement.acrobaticMovement === undefined &&
    movement.areaDifficultTerrain === undefined &&
    sameCreatureSpaceTraversal(
      movement.creatureSpaceTraversal,
      value.creatureSpaceTraversal,
    ) &&
    movement.fixedCostMovementReplacement === undefined &&
    movement.controlledVerticalSuspensionMovement === undefined
  );
}

function sameCreatureSpaceTraversal(
  first: BattleResolvedMovement["creatureSpaceTraversal"],
  second: BattleResolvedMovement["creatureSpaceTraversal"],
): boolean {
  if (first === undefined || second === undefined) return first === second;
  const sameDestination =
    first.destination.kind === second.destination.kind &&
    first.destination.positionId === second.destination.positionId &&
    (first.destination.kind === "unoccupiedSpace" ||
      (second.destination.kind === "occupiedCreatureSpace" &&
        first.destination.occupantId === second.destination.occupantId));
  return (
    sameDestination &&
    first.occupiedSpaces.length === second.occupiedSpaces.length &&
    first.occupiedSpaces.every((space, index) => {
      const counterpart = second.occupiedSpaces[index];
      return (
        counterpart !== undefined &&
        space.occupantId === counterpart.occupantId &&
        space.positionId === counterpart.positionId
      );
    })
  );
}

function scenarioPositionId(
  coordinate: CoordinateInput,
): BattleTablePositionId {
  return battleTablePositionId(`scenario-cell:${coordinate.x},${coordinate.y}`);
}

function sameOpportunityAttackThreats(
  first: readonly BattleOpportunityAttackThreat[],
  second: readonly BattleOpportunityAttackThreatReport[],
): boolean {
  return (
    first.length === second.length &&
    first.every((threat, index) => {
      const counterpart = second[index];
      return (
        counterpart !== undefined &&
        opportunityAttackThreatEqual(threat, counterpart)
      );
    })
  );
}

function sameUndirectedEdge(
  first: readonly [CoordinateInput, CoordinateInput],
  second: readonly [CoordinateInput, CoordinateInput],
): boolean {
  const sameCoordinate = (a: CoordinateInput, b: CoordinateInput): boolean =>
    a.x === b.x && a.y === b.y;
  return (
    (sameCoordinate(first[0], second[0]) &&
      sameCoordinate(first[1], second[1])) ||
    (sameCoordinate(first[0], second[1]) && sameCoordinate(first[1], second[0]))
  );
}

function scenarioObjectsBetween(
  session: ScenarioSession,
  space: SpatialState,
  source: TokenId,
  target: TokenId,
): readonly ScenarioBattleObject[] {
  const result = interveningTokens(space, source, target);
  if (result.tag === "error") return [];
  const tokenIds = new Set(result.value.tokens.map(String));
  return session.battlefield.objects.filter(({ objectId }) =>
    tokenIds.has(String(objectId)),
  );
}

function moreProtectiveCover(
  first: CoverDegree,
  second: CoverDegree,
): CoverDegree {
  const rank: Readonly<Record<CoverDegree, number>> = {
    none: 0,
    half: 1,
    "three-quarters": 2,
    total: 3,
  };
  return rank[first] >= rank[second] ? first : second;
}

function battleCover(cover: CoverDegree): CoverType {
  return Match.value(cover).pipe(
    Match.when("none", () => "none" as const),
    Match.when("half", () => "half" as const),
    Match.when("three-quarters", () => "threeQuarters" as const),
    Match.when("total", () => "total" as const),
    Match.exhaustive,
  );
}

export function scenarioEnemyWithinFiveFeetCanSeeAttacker(
  session: ScenarioSession,
  attackerId: CombatantId,
): boolean {
  const enemyIds = session.battlefield.initialRangedAttackEnemyRelationships
    .filter((relationship) => relationship.attackerId === attackerId)
    .map((relationship) => relationship.enemyId);
  return enemyIds.some((enemyId) => {
    const enemy = session.battle.state.combatants.get(enemyId);
    if (
      enemy === undefined ||
      isIncapacitated(combatantConditions(session.battle.state, enemy))
    )
      return false;
    const relation = scenarioRelation({
      session,
      sourceId: enemyId,
      targetId: attackerId,
    });
    return (
      relation.tag === "relation" &&
      scenarioRangedAttackEnemyWithinProximity(
        relation.relation.distanceFeet,
      ) &&
      relation.relation.attackerCanSeeTarget
    );
  });
}

export function scenarioRangedAttackEnemyWithinProximity(
  distanceFeet: MovementFeet | DistanceFeet,
): boolean {
  return Number(distanceFeet) <= Number(RANGED_ATTACK_ENEMY_PROXIMITY_FEET);
}
