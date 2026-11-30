// A creature's Exhaustion level in a battle, and what it costs on D20 Tests
// and Speed.
//
// RAW: .references/srd-5.2.1/rules-glossary.md, "Exhaustion [Condition]":
// "You die if your Exhaustion level is 6." "When you make a D20 Test, the
// roll is reduced by 2 times your Exhaustion level." "Your Speed is reduced
// by a number of feet equal to 5 times your Exhaustion level."
//
// No battle procedure gives or removes Exhaustion, so a creature keeps the
// level it starts the battle with. A level of 6 is death, so a living
// creature in a battle holds 0 to 5.

/** The Exhaustion levels a living creature in a battle can have; 0 is none. */
export const BATTLE_EXHAUSTION_LEVELS = [0, 1, 2, 3, 4, 5] as const;
export type BattleExhaustionLevel = (typeof BATTLE_EXHAUSTION_LEVELS)[number];

/** The level of a creature without Exhaustion. */
export const NO_EXHAUSTION_LEVEL = 0 as const satisfies BattleExhaustionLevel;

/** The level at which a creature dies of Exhaustion. */
export const LETHAL_EXHAUSTION_LEVEL = 6;

/** The Exhaustion levels that are a condition: every level but 0. */
export type BattleExhaustionConditionLevel = Exclude<BattleExhaustionLevel, 0>;

/**
 * How much a D20 Test's roll is reduced at each Exhaustion level: 2 times the
 * level.
 */
export const EXHAUSTION_D20_TEST_PENALTY_BY_LEVEL = {
  1: 2,
  2: 4,
  3: 6,
  4: 8,
  5: 10,
} as const satisfies Record<BattleExhaustionConditionLevel, number>;
export type ExhaustionD20TestPenalty =
  (typeof EXHAUSTION_D20_TEST_PENALTY_BY_LEVEL)[BattleExhaustionConditionLevel];
/** Every penalty a level gives, for codecs. */
export const EXHAUSTION_D20_TEST_PENALTIES = [
  2, 4, 6, 8, 10,
] as const satisfies readonly ExhaustionD20TestPenalty[];

/** How many feet each Exhaustion level reduces Speed by. */
export const EXHAUSTION_SPEED_REDUCTION_FEET_PER_LEVEL = 5;

/** The level a creature starts a battle with: none unless its init gives one. */
export function startingExhaustionLevel(
  level: BattleExhaustionConditionLevel | undefined,
): BattleExhaustionLevel {
  return level ?? NO_EXHAUSTION_LEVEL;
}

/** The amount a D20 Test's roll is reduced by, when the creature has Exhaustion. */
export function exhaustionD20TestPenalty(
  level: BattleExhaustionLevel,
): ExhaustionD20TestPenalty | undefined {
  return level === 0 ? undefined : EXHAUSTION_D20_TEST_PENALTY_BY_LEVEL[level];
}

/** The feet Speed is reduced by at this level. */
export function exhaustionSpeedReductionFeet(
  level: BattleExhaustionLevel,
): number {
  return EXHAUSTION_SPEED_REDUCTION_FEET_PER_LEVEL * level;
}
