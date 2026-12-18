import { Option, Result } from "effect";
import {
  type Ability,
  type ReadonlyNonEmptyArray,
  type AbilityScore as AbilityScoreValue,
} from "@dnd/shared/types";
export declare const SUPPORTED_ABILITY_SCORE_METHODS: readonly [
  "standardArray",
  "pointBuy",
  "randomGeneration",
];
export type SupportedAbilityScoreMethod =
  (typeof SUPPORTED_ABILITY_SCORE_METHODS)[number];
export type AbilityScoreAssignment = Readonly<Record<Ability, number>>;
export type ParsedAbilityScoreAssignment = Readonly<
  Record<Ability, AbilityScoreValue>
>;
export type AbilityScoreAssignmentIssue =
  | {
      readonly tag: "abilityScoreAssignmentNotObject";
    }
  | {
      readonly tag: "missingNumericAbilityScore";
      readonly ability: Ability;
    }
  | {
      readonly tag: "invalidAbilityScore";
      readonly ability: Ability;
      readonly value: number;
    };
export declare const STANDARD_ARRAY_SCORES: readonly [15, 14, 13, 12, 10, 8];
/** The total of the highest three of four d6s. */
export declare const RANDOM_GENERATION_MIN_SCORE = 3;
export declare const RANDOM_GENERATION_MAX_SCORE = 18;
export declare const POINT_BUY_BUDGET = 27;
export declare const POINT_BUY_MIN_SCORE = 8;
export declare const POINT_BUY_MAX_SCORE = 15;
export declare function abilityScoreAssignment(
  scores: unknown,
): Result.Result<
  ParsedAbilityScoreAssignment,
  ReadonlyNonEmptyArray<AbilityScoreAssignmentIssue>
>;
export declare function abilityScoreToMod(score: number): number;
/** The modifier of the lowest ability score. */
export declare const LOWEST_ABILITY_MODIFIER: number;
export declare function pointBuyCost(score: number): Option.Option<number>;
export declare function abilityScoreValues(
  scores: AbilityScoreAssignment,
): readonly number[];
export declare function totalPointBuyCost(
  scores: AbilityScoreAssignment,
): Option.Option<number>;
export declare function isStandardArrayAssignment(
  scores: AbilityScoreAssignment,
): boolean;
export declare function isRandomGenerationAssignment(
  scores: AbilityScoreAssignment,
): boolean;
export declare function isPointBuyAssignment(
  scores: AbilityScoreAssignment,
): boolean;
export declare function isValidAbilityScoreAssignment(
  method: SupportedAbilityScoreMethod,
  scores: AbilityScoreAssignment,
): boolean;
