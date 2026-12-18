import type { CombatantId } from "./identity.ts";
import type {
  BattleAttackRollResult,
  BattleFill,
  BattleHole,
  BattleOrdinaryHole,
} from "./battle-state-execution.ts";
import { Brand, Result } from "effect";
import { type ConditionState } from "@dnd/shared-algebras/conditions-algebra";
import type { MovementFeet, ReadonlyNonEmptyArray } from "@dnd/shared/types";
export declare const D20_TEST_KINDS: readonly [
  "abilityCheck",
  "savingThrow",
  "attackRoll",
];
export type D20TestKind = (typeof D20_TEST_KINDS)[number];
export declare const D20_TEST_ROLL_MODES: readonly [
  "normal",
  "advantage",
  "disadvantage",
];
export type D20TestRollMode = (typeof D20_TEST_ROLL_MODES)[number];
export type D20TestRollModeSources = Readonly<{
  readonly advantage: boolean;
  readonly disadvantage: boolean;
}>;
export declare const D20TestRollModeSourcesMonoid: import("effect/Reducer").Reducer<
  Readonly<{
    readonly advantage: boolean;
    readonly disadvantage: boolean;
  }>
>;
export declare function proneAttackRollModeSources(
  distanceFeet: MovementFeet,
): D20TestRollModeSources;
/**
 * Conditions that give the creature Disadvantage on its own attack rolls at
 * any distance and against any target (rules-glossary.md): Blinded, Poisoned,
 * Prone and Restrained. Blinded's "Attacks Affected" rule is independent of
 * whether a special sense lets the attacker see the target.
 */
export declare const ATTACKER_DISADVANTAGE_CONDITIONS: readonly [
  "blinded",
  "poisoned",
  "prone",
  "restrained",
];
/**
 * The attack-roll sources an attacker's own conditions supply on their own.
 * An absent attacker supplies none.
 */
export declare function attackerConditionAttackRollModeSources(
  attackerConditions: ConditionState | undefined,
): D20TestRollModeSources;
/**
 * Conditions that give attack rolls against the creature Advantage at any
 * distance (rules-glossary.md, each "Attacks Affected." entry: "Attack rolls
 * against you have Advantage"): Blinded, Paralyzed, Petrified, Restrained and
 * Stunned. Unconscious supplies a separate source in the attack collector.
 */
export declare const TARGET_ADVANTAGE_CONDITIONS: readonly [
  "blinded",
  "paralyzed",
  "petrified",
  "restrained",
  "stunned",
];
/**
 * The distance-independent attack-roll sources a target creature's own
 * conditions supply.
 */
export declare function targetConditionAttackRollModeSources(
  conditions: ConditionState,
): D20TestRollModeSources;
export declare const TABLE_D20_TEST_CIRCUMSTANCE_SOURCES: readonly [
  "advantage",
  "disadvantage",
];
export type TableD20TestCircumstanceSource =
  (typeof TABLE_D20_TEST_CIRCUMSTANCE_SOURCES)[number];
export type D20TestResolutionId = string & Brand.Brand<"D20TestResolutionId">;
export declare const d20TestResolutionId: (
  value: string,
) => D20TestResolutionId;
export type BattleD20TestRequestRef = string &
  Brand.Brand<"BattleD20TestRequestRef">;
export type D20TestOrdinal = number & Brand.Brand<"D20TestOrdinal">;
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
export declare function combineD20TestRollMode(
  mechanicalSources: D20TestRollModeSources,
  tableSource?: TableD20TestCircumstanceSource,
): D20TestRollMode;
export declare function mechanicalD20TestRollMode(
  sources: D20TestRollModeSources,
): D20TestRollMode | undefined;
export declare function mechanicalD20TestRollModeSources(
  rollMode: D20TestRollMode | undefined,
): D20TestRollModeSources;
export declare function battleD20TestCircumstanceRequests(input: {
  readonly resolutionId: D20TestResolutionId;
  readonly holes: readonly BattleHole[];
  readonly resolvedFills: readonly BattleFill[];
}): readonly BattleD20TestCircumstanceRequest[];
export declare function admitTableD20TestCircumstanceDecisions(input: {
  readonly requests: readonly BattleD20TestCircumstanceRequest[];
  readonly decisions: readonly TableD20TestCircumstanceDecision[];
}): Result.Result<
  ReadonlyMap<BattleD20TestRequestRef, TableD20TestCircumstanceDecision>,
  TableD20TestCircumstanceDecisionAdmissionIssue
>;
export declare function effectiveD20TestRollMode(input: {
  readonly request: BattleSingleD20TestCircumstanceRequest;
  readonly admitted: ReadonlyMap<
    BattleD20TestRequestRef,
    TableD20TestCircumstanceDecision
  >;
}): D20TestRollMode;
export declare function battleHolesWithTableD20TestCircumstances(input: {
  readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
  readonly requests: readonly BattleD20TestCircumstanceRequest[];
  readonly admitted: ReadonlyMap<
    BattleD20TestRequestRef,
    TableD20TestCircumstanceDecision
  >;
}): ReadonlyNonEmptyArray<BattleOrdinaryHole>;
export declare function battleHolesWithTableD20TestCircumstances(input: {
  readonly holes: readonly BattleHole[];
  readonly requests: readonly BattleD20TestCircumstanceRequest[];
  readonly admitted: ReadonlyMap<
    BattleD20TestRequestRef,
    TableD20TestCircumstanceDecision
  >;
}): readonly BattleHole[];
export declare function retainAdmittedAttackRollTableSource(
  roll: BattleAttackRollResult,
  source: TableD20TestCircumstanceSource,
): void;
export declare function admittedAttackRollTableSource(
  roll: BattleAttackRollResult,
): TableD20TestCircumstanceSource | undefined;
export declare function retainedAttackRollTableSource(value: object):
  | {
      readonly roll: BattleAttackRollResult;
      readonly source: TableD20TestCircumstanceSource;
    }
  | undefined;
export {};
