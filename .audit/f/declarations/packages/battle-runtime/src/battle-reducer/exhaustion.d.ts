import { EXHAUSTION_LEVELS } from "@dnd/shared/types";
type ExhaustionLevelValue = (typeof EXHAUSTION_LEVELS)[number];
/** The level at which a creature dies of Exhaustion. */
export declare const LETHAL_EXHAUSTION_LEVEL: 6;
/** The Exhaustion levels a living creature in a battle can have; 0 is none. */
export type BattleExhaustionLevel = Exclude<
  ExhaustionLevelValue,
  typeof LETHAL_EXHAUSTION_LEVEL
>;
export declare const BATTLE_EXHAUSTION_LEVELS: readonly BattleExhaustionLevel[];
/** The level of a creature without Exhaustion. */
export declare const NO_EXHAUSTION_LEVEL: 0;
/** The Exhaustion levels that are a condition: every level but 0. */
export type BattleExhaustionConditionLevel = Exclude<
  BattleExhaustionLevel,
  typeof NO_EXHAUSTION_LEVEL
>;
/**
 * How much a D20 Test's roll is reduced at each Exhaustion level: 2 times the
 * level.
 */
export declare const EXHAUSTION_D20_TEST_PENALTY_BY_LEVEL: {
  readonly 1: 2;
  readonly 2: 4;
  readonly 3: 6;
  readonly 4: 8;
  readonly 5: 10;
};
export type ExhaustionD20TestPenalty =
  (typeof EXHAUSTION_D20_TEST_PENALTY_BY_LEVEL)[BattleExhaustionConditionLevel];
/** Every penalty a level gives, for codecs. */
export declare const EXHAUSTION_D20_TEST_PENALTIES: readonly ExhaustionD20TestPenalty[];
/** How many feet each Exhaustion level reduces Speed by. */
export declare const EXHAUSTION_SPEED_REDUCTION_FEET_PER_LEVEL = 5;
/** The level a creature starts a battle with: none unless its init gives one. */
export declare function startingExhaustionLevel(
  level: BattleExhaustionConditionLevel | undefined,
): BattleExhaustionLevel;
/** The amount a D20 Test's roll is reduced by, when the creature has Exhaustion. */
export declare function exhaustionD20TestPenalty(
  level: BattleExhaustionLevel,
): ExhaustionD20TestPenalty | undefined;
/** The feet Speed is reduced by at this level. */
export declare function exhaustionSpeedReductionFeet(
  level: BattleExhaustionLevel,
): number;
export {};
