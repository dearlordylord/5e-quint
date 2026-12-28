// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.TABLE_CIRCUMSTANCE_DECISION
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.PRONE_TARGET_ROLL_MODE
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.PRONE_ATTACKER_ROLL_MODE
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.CONDITION_ROLL_MODE
import type { CombatantId } from "./identity.ts";
import type {
  BattleAbilityCheckHole,
  BattleAttackRollResult,
  BattleD20TestOutcome,
  BattleFill,
  BattleHole,
  BattleOrdinaryHole,
  BattleSavingThrowChoice,
} from "./battle-state-execution.ts";
import { Boolean, Brand, Result, Struct } from "effect";
import { map as mapNonEmpty } from "effect/Array";
import { optionalProperty } from "./optional-property.ts";
import { PRONE_ATTACK_ADVANTAGE_DISTANCE_FEET } from "./battle-reducer/domain-constants.ts";
import {
  EMPTY_CONDITION_STATE,
  hasCondition,
  type ConditionState,
} from "@dnd/shared-algebras/conditions-algebra";
import type {
  Condition,
  MovementFeet,
  ReadonlyNonEmptyArray,
} from "@dnd/shared/types";

export const D20_TEST_KINDS = [
  "abilityCheck",
  "savingThrow",
  "attackRoll",
] as const;
export type D20TestKind = (typeof D20_TEST_KINDS)[number];

export const D20_TEST_ROLL_MODES = [
  "normal",
  "advantage",
  "disadvantage",
] as const;
export type D20TestRollMode = (typeof D20_TEST_ROLL_MODES)[number];

export type D20TestRollModeSources = Readonly<{
  readonly advantage: boolean;
  readonly disadvantage: boolean;
}>;

export const D20TestRollModeSourcesMonoid =
  Struct.makeReducer<D20TestRollModeSources>({
    advantage: Boolean.ReducerOr,
    disadvantage: Boolean.ReducerOr,
  });

export function proneAttackRollModeSources(
  distanceFeet: MovementFeet,
): D20TestRollModeSources {
  return {
    advantage:
      Number(distanceFeet) <= Number(PRONE_ATTACK_ADVANTAGE_DISTANCE_FEET),
    disadvantage:
      Number(distanceFeet) > Number(PRONE_ATTACK_ADVANTAGE_DISTANCE_FEET),
  };
}

/**
 * Conditions that give the creature Disadvantage on its own attack rolls at
 * any distance and against any target (rules-glossary.md): Blinded, Poisoned,
 * Prone and Restrained. Blinded's "Attacks Affected" rule is independent of
 * whether a special sense lets the attacker see the target.
 */
export const ATTACKER_DISADVANTAGE_CONDITIONS = [
  "blinded",
  "poisoned",
  "prone",
  "restrained",
] as const satisfies readonly Condition[];

/**
 * The attack-roll sources an attacker's own conditions supply on their own.
 * An absent attacker supplies none.
 */
export function attackerConditionAttackRollModeSources(
  attackerConditions: ConditionState | undefined,
): D20TestRollModeSources {
  const conditions = attackerConditions ?? EMPTY_CONDITION_STATE;
  return {
    advantage: false,
    disadvantage: ATTACKER_DISADVANTAGE_CONDITIONS.some((condition) =>
      hasCondition(conditions, condition),
    ),
  };
}

/**
 * Conditions that give attack rolls against the creature Advantage at any
 * distance (rules-glossary.md, each "Attacks Affected." entry: "Attack rolls
 * against you have Advantage"): Blinded, Paralyzed, Petrified, Restrained and
 * Stunned. Unconscious supplies a separate source in the attack collector.
 */
export const TARGET_ADVANTAGE_CONDITIONS = [
  "blinded",
  "paralyzed",
  "petrified",
  "restrained",
  "stunned",
] as const satisfies readonly Condition[];

/**
 * The distance-independent attack-roll sources a target creature's own
 * conditions supply.
 */
export function targetConditionAttackRollModeSources(
  conditions: ConditionState,
): D20TestRollModeSources {
  return {
    advantage: TARGET_ADVANTAGE_CONDITIONS.some((condition) =>
      hasCondition(conditions, condition),
    ),
    disadvantage: false,
  };
}

export const TABLE_D20_TEST_CIRCUMSTANCE_SOURCES = [
  "advantage",
  "disadvantage",
] as const;
export type TableD20TestCircumstanceSource =
  (typeof TABLE_D20_TEST_CIRCUMSTANCE_SOURCES)[number];

export type D20TestResolutionId = string & Brand.Brand<"D20TestResolutionId">;
const D20TestResolutionId = Brand.nominal<D20TestResolutionId>();
export const d20TestResolutionId: (value: string) => D20TestResolutionId =
  D20TestResolutionId;

export type BattleD20TestRequestRef = string &
  Brand.Brand<"BattleD20TestRequestRef">;
const BattleD20TestRequestRef = Brand.nominal<BattleD20TestRequestRef>();

export type D20TestOrdinal = number & Brand.Brand<"D20TestOrdinal">;
const D20TestOrdinal = Brand.nominal<D20TestOrdinal>();

type BattleD20TestCircumstanceRequestIdentity = Readonly<{
  readonly requestRef: BattleD20TestRequestRef;
  readonly testKind: D20TestKind;
  readonly testOrdinal: D20TestOrdinal;
  readonly holeInstanceKey: BattleHole["holeInstanceKey"];
  readonly targetId?: CombatantId;
}>;

/** A D20 Test whose roll mode comes from one set of mechanical sources. */
export type BattleSingleD20TestCircumstanceRequest =
  BattleD20TestCircumstanceRequestIdentity &
    Readonly<{
      readonly mechanicalSources: D20TestRollModeSources;
      readonly forfeitsAdvantage?: true;
      readonly savingThrowChoiceSources?: never;
    }>;

/** One ability a Strength-or-Dexterity save's target may choose. */
export type BattleSavingThrowChoiceSources<SaveAbility extends "str" | "dex"> =
  Readonly<{
    readonly ability: SaveAbility;
    readonly mechanicalSources: D20TestRollModeSources;
  }>;

/**
 * A Grapple or Shove save. Its target chooses a Strength or a Dexterity save,
 * and each choice has its own mechanical sources; the table's circumstance
 * combines with whichever the target chooses.
 */
export type BattleStrengthOrDexteritySaveCircumstanceRequest =
  BattleD20TestCircumstanceRequestIdentity &
    Readonly<{
      readonly testKind: "savingThrow";
      readonly targetId: CombatantId;
      readonly savingThrowChoiceSources: readonly [
        BattleSavingThrowChoiceSources<"str">,
        BattleSavingThrowChoiceSources<"dex">,
      ];
      readonly mechanicalSources?: never;
    }>;

export type BattleD20TestCircumstanceRequest =
  | BattleSingleD20TestCircumstanceRequest
  | BattleStrengthOrDexteritySaveCircumstanceRequest;

export type TableD20TestCircumstanceDecision = Readonly<{
  readonly requestRef: BattleD20TestRequestRef;
  readonly testKind: D20TestKind;
  readonly source: TableD20TestCircumstanceSource;
}>;

export type TableD20TestCircumstanceDecisionIssue = Readonly<{
  readonly tag:
    | "stale-d20-test-request"
    | "d20-test-kind-mismatch"
    | "duplicate-d20-test-decision"
    | "contradictory-d20-test-decision";
  readonly requestRef: BattleD20TestRequestRef;
  readonly message: string;
}>;

export type TableD20TestCircumstanceDecisionAdmissionIssue = Readonly<{
  readonly tag: "invalid-table-d20-test-circumstance-decisions";
  readonly issues: readonly [
    TableD20TestCircumstanceDecisionIssue,
    ...TableD20TestCircumstanceDecisionIssue[],
  ];
}>;

function requestRef(input: {
  readonly resolutionId: D20TestResolutionId;
  readonly hole: BattleHole;
  readonly testKind: D20TestKind;
  readonly testOrdinal: D20TestOrdinal;
  readonly targetId?: CombatantId;
}): BattleD20TestRequestRef {
  return BattleD20TestRequestRef(
    JSON.stringify([
      "battle-d20-test",
      input.resolutionId,
      input.hole.holeInstanceKey,
      input.testKind,
      input.testOrdinal,
      input.targetId ?? null,
    ]),
  );
}

export function combineD20TestRollMode(
  mechanicalSources: D20TestRollModeSources,
  tableSource?: TableD20TestCircumstanceSource,
): D20TestRollMode {
  const advantage = mechanicalSources.advantage || tableSource === "advantage";
  const disadvantage =
    mechanicalSources.disadvantage || tableSource === "disadvantage";
  return advantage === disadvantage
    ? "normal"
    : advantage
      ? "advantage"
      : "disadvantage";
}

export function mechanicalD20TestRollMode(
  sources: D20TestRollModeSources,
): D20TestRollMode | undefined {
  return !sources.advantage && !sources.disadvantage
    ? undefined
    : combineD20TestRollMode(sources);
}

export function mechanicalD20TestRollModeSources(
  rollMode: D20TestRollMode | undefined,
): D20TestRollModeSources {
  return {
    advantage: rollMode === "advantage" || rollMode === "normal",
    disadvantage: rollMode === "disadvantage" || rollMode === "normal",
  };
}

function savingThrowHoleTargetsA(
  hole: Extract<BattleHole, { kind: "savingThrowOutcome" }>,
): readonly CombatantId[] {
  return [
    ...("targetIds" in hole ? hole.targetIds : []),
    ...("areaChoices" in hole
      ? hole.areaChoices.flatMap(({ affectedTargetIds }) => affectedTargetIds)
      : []),
    ...("objectContactSave" in hole ? hole.objectContactSave.targetIds : []),
    ...("spellTurnStartSave" in hole ? [hole.spellTurnStartSave.targetId] : []),
    ...("stagedConditionRepeatSave" in hole
      ? [hole.stagedConditionRepeatSave.targetId]
      : []),
    ...("saveGatedConditionRepeatSave" in hole
      ? [hole.saveGatedConditionRepeatSave.targetId]
      : []),
  ];
}

function savingThrowHoleTargetsB(
  hole: Extract<BattleHole, { kind: "savingThrowOutcome" }>,
): readonly CombatantId[] {
  return [
    ...("conditionCountedEndTurnSave" in hole
      ? [hole.conditionCountedEndTurnSave.targetId]
      : []),
    ...("persistentAreaSaveCondition" in hole
      ? [hole.persistentAreaSaveCondition.targetId]
      : []),
    ...("persistentAreaSaveConditionEscape" in hole
      ? [hole.persistentAreaSaveConditionEscape.targetId]
      : []),
    ...("persistentAreaSaveComposite" in hole
      ? [hole.persistentAreaSaveComposite.targetId]
      : []),
    ...("persistentAreaSaveDamage" in hole
      ? [hole.persistentAreaSaveDamage.targetId]
      : []),
    ...("directionalPersistentArea" in hole
      ? [hole.directionalPersistentArea.targetId]
      : []),
  ];
}

function savingThrowHoleTargetsC(
  hole: Extract<BattleHole, { kind: "savingThrowOutcome" }>,
): readonly CombatantId[] {
  return [
    ...("conditionDirectedMoveSave" in hole
      ? [hole.conditionDirectedMoveSave.targetId]
      : []),
    ...("conditionEndTurnSave" in hole
      ? [hole.conditionEndTurnSave.targetId]
      : []),
    ...("turnConstraintEndTurnSave" in hole
      ? [hole.turnConstraintEndTurnSave.targetId]
      : []),
    ...("abilityD20TestRollModeEndTurnSave" in hole
      ? [hole.abilityD20TestRollModeEndTurnSave.targetId]
      : []),
    ...("movableZone" in hole ? [hole.movableZone.targetId] : []),
    ...("creatureTypeWardedAreaCrossing" in hole
      ? [hole.creatureTypeWardedAreaCrossing.targetId]
      : []),
    ...("protectionRelevantEffectSave" in hole
      ? [hole.protectionRelevantEffectSave.targetId]
      : []),
  ];
}

function savingThrowHoleTargets(
  hole: Extract<BattleHole, { kind: "savingThrowOutcome" }>,
): readonly CombatantId[] {
  return [
    ...savingThrowHoleTargetsA(hole),
    ...savingThrowHoleTargetsB(hole),
    ...savingThrowHoleTargetsC(hole),
  ];
}

/** The creatures a hole says succeed without rolling. */
function automaticallySucceedingTargets(
  hole: Extract<BattleHole, { kind: "savingThrowOutcome" }>,
): ReadonlySet<CombatantId> {
  return new Set(
    "targetAutomaticSuccesses" in hole
      ? hole.targetAutomaticSuccesses
      : undefined,
  );
}

/** The creatures the latest choice names, passing over a list of only protected ones. */
function savingThrowTargetsFromPriorFills(
  fills: readonly BattleFill[],
  succeedingTargets: ReadonlySet<CombatantId>,
): readonly CombatantId[] {
  const precedingFills = [...fills].reverse();
  for (const fill of precedingFills) {
    if (fill.kind === "savingThrowOutcome") {
      return fill.value.outcomes
        .filter((outcome) => outcome.withoutRoll !== true)
        .map(({ targetId }) => targetId);
    }
    if (fill.kind === "spellTargetList") {
      if (fill.value.targetIds.some((id) => !succeedingTargets.has(id))) {
        return fill.value.targetIds;
      }
      continue;
    }
    if (fill.kind === "spellTargetAllocation") {
      return fill.value.allocations.map(({ targetId }) => targetId);
    }
    if (fill.kind === "objectContactTargets") return fill.value.targetIds;
    if (fill.kind === "targetChoice") return [fill.value];
  }
  return [];
}

function savingThrowTargets(
  hole: Extract<BattleHole, { kind: "savingThrowOutcome" }>,
  fills: readonly BattleFill[],
): readonly CombatantId[] {
  const holeTargets = savingThrowHoleTargets(hole);
  const succeedingTargets = automaticallySucceedingTargets(hole);
  const targets =
    holeTargets.length > 0
      ? [...new Set(holeTargets)]
      : savingThrowTargetsFromPriorFills(fills, succeedingTargets);
  return targets.filter((targetId) => !succeedingTargets.has(targetId));
}

type D20TestRequestProjectionInput = Readonly<{
  resolutionId: D20TestResolutionId;
  hole: BattleHole;
  resolvedFills: readonly BattleFill[];
}>;

function testOrdinalForHole(
  hole: BattleHole,
  resolvedFills: readonly BattleFill[],
): D20TestOrdinal {
  return D20TestOrdinal(
    resolvedFills.filter((fill) => fill.holeId === hole.holeId).length,
  );
}

function attackRollTargetId(
  hole: Extract<BattleHole, { kind: "attackRoll" }>,
  resolvedFills: readonly BattleFill[],
): CombatantId | undefined {
  return (
    ("relationshipFactRequest" in hole
      ? hole.relationshipFactRequest?.targetId
      : undefined) ??
    [...resolvedFills].reverse().find((fill) => fill.kind === "targetChoice")
      ?.value
  );
}

function attackRollRequests(
  input: D20TestRequestProjectionInput,
): readonly BattleD20TestCircumstanceRequest[] {
  if (input.hole.kind !== "attackRoll") return [];
  const testKind = "attackRoll" as const;
  const testOrdinal = testOrdinalForHole(input.hole, input.resolvedFills);
  const targetId = attackRollTargetId(input.hole, input.resolvedFills);
  const forfeitsAdvantage =
    "attack" in input.hole ? input.hole.forfeitsAdvantage : undefined;
  return [
    {
      requestRef: requestRef({
        resolutionId: input.resolutionId,
        hole: input.hole,
        testKind,
        testOrdinal,
        ...(targetId === undefined ? {} : { targetId }),
      }),
      testKind,
      testOrdinal,
      holeInstanceKey: input.hole.holeInstanceKey,
      ...(targetId === undefined ? {} : { targetId }),
      mechanicalSources: mechanicalD20TestRollModeSources(input.hole.rollMode),
      ...(forfeitsAdvantage === true ? { forfeitsAdvantage } : {}),
    },
  ];
}

function savingThrowOutcomeRequests(
  input: D20TestRequestProjectionInput,
): readonly BattleD20TestCircumstanceRequest[] {
  if (input.hole.kind !== "savingThrowOutcome") return [];
  const hole = input.hole;
  const testKind = "savingThrow" as const;
  const testOrdinal = testOrdinalForHole(hole, input.resolvedFills);
  return savingThrowTargets(hole, input.resolvedFills).map((targetId) => ({
    requestRef: requestRef({
      resolutionId: input.resolutionId,
      hole,
      testKind,
      testOrdinal,
      targetId,
    }),
    testKind,
    testOrdinal,
    holeInstanceKey: hole.holeInstanceKey,
    targetId,
    mechanicalSources: mechanicalD20TestRollModeSources(
      hole.targetRollModes.find(
        (projection) => projection.targetId === targetId,
      )?.rollMode,
    ),
  }));
}

function abilityCheckRequests(
  input: D20TestRequestProjectionInput,
): readonly BattleD20TestCircumstanceRequest[] {
  if (
    input.hole.kind !== "abilityCheck" &&
    input.hole.kind !== "spellcastingAbilityCheck"
  ) {
    return [];
  }
  const testKind = "abilityCheck" as const;
  const testOrdinal = testOrdinalForHole(input.hole, input.resolvedFills);
  const rollMode = "rollMode" in input.hole ? input.hole.rollMode : undefined;
  return [
    {
      requestRef: requestRef({
        resolutionId: input.resolutionId,
        hole: input.hole,
        testKind,
        testOrdinal,
      }),
      testKind,
      testOrdinal,
      holeInstanceKey: input.hole.holeInstanceKey,
      mechanicalSources: mechanicalD20TestRollModeSources(rollMode),
    },
  ];
}

function grappleEscapeCheckRequests(
  input: D20TestRequestProjectionInput,
): readonly BattleD20TestCircumstanceRequest[] {
  if (
    input.hole.kind !== "grappleOutcome" ||
    input.hole.mode !== "escapeCheck"
  ) {
    return [];
  }
  const testKind = "abilityCheck" as const;
  const testOrdinal = testOrdinalForHole(input.hole, input.resolvedFills);
  return [
    {
      requestRef: requestRef({
        resolutionId: input.resolutionId,
        hole: input.hole,
        testKind,
        testOrdinal,
        targetId: input.hole.targetId,
      }),
      testKind,
      testOrdinal,
      holeInstanceKey: input.hole.holeInstanceKey,
      targetId: input.hole.targetId,
      mechanicalSources: mechanicalD20TestRollModeSources(input.hole.rollMode),
    },
  ];
}

/** The hole of a saving throw its target makes with Strength or Dexterity. */
export type StrengthOrDexteritySaveHole =
  | Extract<
      BattleHole,
      { readonly kind: "grappleOutcome"; readonly mode: "grappleSave" }
    >
  | Extract<BattleHole, { readonly kind: "shoveOutcome" }>;

/** Whether the hole asks for a saving throw its target makes with Strength or Dexterity. */
export function isStrengthOrDexteritySaveHole(
  hole: BattleHole,
): hole is StrengthOrDexteritySaveHole {
  return (
    (hole.kind === "grappleOutcome" && hole.mode === "grappleSave") ||
    hole.kind === "shoveOutcome"
  );
}

function savingThrowChoiceSources<SaveAbility extends "str" | "dex">(
  choice: BattleSavingThrowChoice<SaveAbility>,
  targetId: CombatantId,
): BattleSavingThrowChoiceSources<SaveAbility> {
  return {
    ability: choice.ability,
    mechanicalSources: mechanicalD20TestRollModeSources(
      choice.targetRollModes.find(
        (projection) => projection.targetId === targetId,
      )?.rollMode,
    ),
  };
}

function strengthOrDexteritySaveRequests(
  input: D20TestRequestProjectionInput,
): readonly BattleD20TestCircumstanceRequest[] {
  const hole = input.hole;
  if (!isStrengthOrDexteritySaveHole(hole)) return [];
  const testKind = "savingThrow" as const;
  const testOrdinal = testOrdinalForHole(hole, input.resolvedFills);
  const [strength, dexterity] = hole.targetSavingThrowChoices;
  return [
    {
      requestRef: requestRef({
        resolutionId: input.resolutionId,
        hole,
        testKind,
        testOrdinal,
        targetId: hole.targetId,
      }),
      testKind,
      testOrdinal,
      holeInstanceKey: hole.holeInstanceKey,
      targetId: hole.targetId,
      savingThrowChoiceSources: [
        savingThrowChoiceSources(strength, hole.targetId),
        savingThrowChoiceSources(dexterity, hole.targetId),
      ],
    },
  ];
}

function singleSavingThrowRequests(
  input: D20TestRequestProjectionInput,
): readonly BattleD20TestCircumstanceRequest[] {
  if (
    input.hole.kind !== "deathSavingThrow" &&
    input.hole.kind !== "concentrationSavingThrow" &&
    input.hole.kind !== "targetingSaveInterdictionOutcome"
  ) {
    return [];
  }
  const testKind = "savingThrow" as const;
  const testOrdinal = testOrdinalForHole(input.hole, input.resolvedFills);
  const rollMode = "rollMode" in input.hole ? input.hole.rollMode : undefined;
  const targetId =
    input.hole.kind === "targetingSaveInterdictionOutcome"
      ? input.hole.triggeringCombatantId
      : input.hole.combatantId;
  return [
    {
      requestRef: requestRef({
        resolutionId: input.resolutionId,
        hole: input.hole,
        testKind,
        testOrdinal,
        targetId,
      }),
      testKind,
      testOrdinal,
      holeInstanceKey: input.hole.holeInstanceKey,
      targetId,
      mechanicalSources: mechanicalD20TestRollModeSources(rollMode),
    },
  ];
}

function d20TestRequestsForHole(
  input: D20TestRequestProjectionInput,
): readonly BattleD20TestCircumstanceRequest[] {
  return [
    ...attackRollRequests(input),
    ...savingThrowOutcomeRequests(input),
    ...abilityCheckRequests(input),
    ...grappleEscapeCheckRequests(input),
    ...strengthOrDexteritySaveRequests(input),
    ...singleSavingThrowRequests(input),
  ];
}

export function battleD20TestCircumstanceRequests(input: {
  readonly resolutionId: D20TestResolutionId;
  readonly holes: readonly BattleHole[];
  readonly resolvedFills: readonly BattleFill[];
}): readonly BattleD20TestCircumstanceRequest[] {
  return input.holes.flatMap((hole) =>
    d20TestRequestsForHole({
      resolutionId: input.resolutionId,
      hole,
      resolvedFills: input.resolvedFills,
    }),
  );
}

export function admitTableD20TestCircumstanceDecisions(input: {
  readonly requests: readonly BattleD20TestCircumstanceRequest[];
  readonly decisions: readonly TableD20TestCircumstanceDecision[];
}): Result.Result<
  ReadonlyMap<BattleD20TestRequestRef, TableD20TestCircumstanceDecision>,
  TableD20TestCircumstanceDecisionAdmissionIssue
> {
  const requests = new Map(
    input.requests.map((request) => [request.requestRef, request]),
  );
  const admitted = new Map<
    BattleD20TestRequestRef,
    TableD20TestCircumstanceDecision
  >();
  const issues: TableD20TestCircumstanceDecisionIssue[] = [];
  for (const decision of input.decisions) {
    const request = requests.get(decision.requestRef);
    if (request === undefined) {
      issues.push({
        tag: "stale-d20-test-request",
        requestRef: decision.requestRef,
        message: `Table circumstance decision names a D20 Test that is not pending: ${decision.requestRef}.`,
      });
      continue;
    }
    if (request.testKind !== decision.testKind) {
      issues.push({
        tag: "d20-test-kind-mismatch",
        requestRef: decision.requestRef,
        message: `Table circumstance decision says ${decision.testKind}, but the pending test is ${request.testKind}.`,
      });
      continue;
    }
    const prior = admitted.get(decision.requestRef);
    if (prior !== undefined) {
      const contradictory = prior.source !== decision.source;
      issues.push({
        tag: contradictory
          ? "contradictory-d20-test-decision"
          : "duplicate-d20-test-decision",
        requestRef: decision.requestRef,
        message: contradictory
          ? `Table supplied both Advantage and Disadvantage for the same D20 Test request: ${decision.requestRef}.`
          : `Table supplied the same circumstance decision more than once for D20 Test request: ${decision.requestRef}.`,
      });
      continue;
    }
    admitted.set(decision.requestRef, decision);
  }
  const firstIssue = issues[0];
  if (firstIssue !== undefined) {
    return Result.fail({
      tag: "invalid-table-d20-test-circumstance-decisions",
      issues: [firstIssue, ...issues.slice(1)],
    });
  }
  return Result.succeed(admitted);
}

export function effectiveD20TestRollMode(input: {
  readonly request: BattleSingleD20TestCircumstanceRequest;
  readonly admitted: ReadonlyMap<
    BattleD20TestRequestRef,
    TableD20TestCircumstanceDecision
  >;
}): D20TestRollMode {
  if (input.request.forfeitsAdvantage === true) return "normal";
  return combineD20TestRollMode(
    input.request.mechanicalSources,
    input.admitted.get(input.request.requestRef)?.source,
  );
}

export function battleHolesWithTableD20TestCircumstances(input: {
  readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
  readonly requests: readonly BattleD20TestCircumstanceRequest[];
  readonly admitted: ReadonlyMap<
    BattleD20TestRequestRef,
    TableD20TestCircumstanceDecision
  >;
}): ReadonlyNonEmptyArray<BattleOrdinaryHole>;
export function battleHolesWithTableD20TestCircumstances(input: {
  readonly holes: readonly BattleHole[];
  readonly requests: readonly BattleD20TestCircumstanceRequest[];
  readonly admitted: ReadonlyMap<
    BattleD20TestRequestRef,
    TableD20TestCircumstanceDecision
  >;
}): readonly BattleHole[];
export function battleHolesWithTableD20TestCircumstances(input: {
  readonly holes: readonly BattleHole[];
  readonly requests: readonly BattleD20TestCircumstanceRequest[];
  readonly admitted: ReadonlyMap<
    BattleD20TestRequestRef,
    TableD20TestCircumstanceDecision
  >;
}): readonly BattleHole[] {
  return input.holes.map((hole) =>
    holeWithTableD20TestCircumstances({
      hole,
      requests: input.requests.filter(
        (request) => request.holeInstanceKey === hole.holeInstanceKey,
      ),
      admitted: input.admitted,
    }),
  );
}

function holeWithTableD20TestCircumstances(input: {
  readonly hole: BattleHole;
  readonly requests: readonly BattleD20TestCircumstanceRequest[];
  readonly admitted: ReadonlyMap<
    BattleD20TestRequestRef,
    TableD20TestCircumstanceDecision
  >;
}): BattleHole {
  const hole = input.hole;
  if (input.requests.length === 0) return hole;
  const singleRequests = input.requests.filter(
    (request): request is BattleSingleD20TestCircumstanceRequest =>
      request.savingThrowChoiceSources === undefined,
  );
  if (hole.kind === "savingThrowOutcome") {
    return {
      ...hole,
      targetRollModes: singleRequests.flatMap((request) =>
        request.targetId === undefined
          ? []
          : [
              {
                targetId: request.targetId,
                rollMode: effectiveD20TestRollMode({
                  request,
                  admitted: input.admitted,
                }),
              },
            ],
      ),
    };
  }
  if (isStrengthOrDexteritySaveHole(hole)) {
    const request = input.requests.find(
      (
        candidate,
      ): candidate is BattleStrengthOrDexteritySaveCircumstanceRequest =>
        candidate.savingThrowChoiceSources !== undefined,
    );
    return request === undefined
      ? hole
      : strengthOrDexteritySaveWithTableSource(
          hole,
          request,
          input.admitted.get(request.requestRef)?.source,
        );
  }
  const [request] = singleRequests;
  if (request === undefined) return hole;
  const withRollMode = {
    ...hole,
    ...abilitySubstitutionsWithTableSource(
      hole,
      input.admitted.get(request.requestRef)?.source,
    ),
    rollMode: effectiveD20TestRollMode({ request, admitted: input.admitted }),
  };
  return withRollMode;
}

// The table's circumstance reaches the check whichever ability its roller
// uses, so it combines with each other ability's own roll mode.
function abilitySubstitutionsWithTableSource(
  hole: BattleHole,
  tableSource: TableD20TestCircumstanceSource | undefined,
): Pick<BattleAbilityCheckHole, "abilitySubstitutions"> {
  if (!("abilitySubstitutions" in hole)) return {};
  return optionalProperty(
    "abilitySubstitutions",
    hole.abilitySubstitutions === undefined
      ? undefined
      : mapNonEmpty(hole.abilitySubstitutions, (substitution) => ({
          ...substitution,
          rollMode: combineD20TestRollMode(
            mechanicalD20TestRollModeSources(substitution.rollMode),
            tableSource,
          ),
        })),
  );
}

// The table's circumstance reaches whichever save the Grapple or Shove target
// chooses, so it combines with each choice's own mechanical sources.
function strengthOrDexteritySaveWithTableSource<
  Hole extends StrengthOrDexteritySaveHole,
>(
  hole: Hole,
  request: BattleStrengthOrDexteritySaveCircumstanceRequest,
  tableSource: TableD20TestCircumstanceSource | undefined,
): Hole {
  const withTableSource = <SaveAbility extends "str" | "dex">(
    choice: BattleSavingThrowChoice<SaveAbility>,
    sources: BattleSavingThrowChoiceSources<SaveAbility>,
  ): BattleSavingThrowChoice<SaveAbility> => ({
    ...choice,
    targetRollModes: [
      {
        targetId: request.targetId,
        rollMode: combineD20TestRollMode(
          sources.mechanicalSources,
          tableSource,
        ),
      },
    ],
  });
  const [strength, dexterity] = hole.targetSavingThrowChoices;
  const [strengthSources, dexteritySources] = request.savingThrowChoiceSources;
  return {
    ...hole,
    targetSavingThrowChoices: [
      withTableSource(strength, strengthSources),
      withTableSource(dexterity, dexteritySources),
    ],
  };
}

/** An answer whose roll mode is checked against its hole's: an attack roll, or a saving throw's outcome. */
type ModeCheckedRoll = BattleAttackRollResult | BattleD20TestOutcome;

const admittedTableSources = new WeakMap<
  object,
  {
    readonly roll: ModeCheckedRoll;
    readonly source: TableD20TestCircumstanceSource;
  }
>();

/** Keeps the table's admitted ruling with the roll it was made for. */
export function retainAdmittedTableSource(
  roll: ModeCheckedRoll,
  source: TableD20TestCircumstanceSource,
): void {
  admittedTableSources.set(roll, { roll, source });
}

export function admittedTableSource(
  roll: ModeCheckedRoll,
): TableD20TestCircumstanceSource | undefined {
  return admittedTableSources.get(roll)?.source;
}

export function retainedTableSource(value: object) {
  return admittedTableSources.get(value);
}
