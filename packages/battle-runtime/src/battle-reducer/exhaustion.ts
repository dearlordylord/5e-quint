// A creature's Exhaustion level in a battle, and what it costs on D20 Tests
// and Speed.
//
// RAW: .references/srd-5.2.1/rules-glossary.md, "Exhaustion [Condition]":
// "You die if your Exhaustion level is 6." "When you make a D20 Test, the
// roll is reduced by 2 times your Exhaustion level." "Your Speed is reduced
// by a number of feet equal to 5 times your Exhaustion level."
//
// Battle initialization supports levels 0 to 5. In a battle only suffocation
// under an attached monster (suffocation.ts), returning to life and an item
// change the level.
import { EXHAUSTION_LEVELS, type PositiveInteger } from "@dnd/shared/types";

type ExhaustionLevelValue = (typeof EXHAUSTION_LEVELS)[number];

/** The level at which a creature dies of Exhaustion. */
export const LETHAL_EXHAUSTION_LEVEL =
  6 as const satisfies ExhaustionLevelValue;

/** The Exhaustion levels a living creature in a battle can have; 0 is none. */
export type BattleExhaustionLevel = Exclude<
  ExhaustionLevelValue,
  typeof LETHAL_EXHAUSTION_LEVEL
>;
export const BATTLE_EXHAUSTION_LEVELS: readonly BattleExhaustionLevel[] =
  EXHAUSTION_LEVELS.filter(
    (level): level is BattleExhaustionLevel =>
      level !== LETHAL_EXHAUSTION_LEVEL,
  );

/** The level of a creature without Exhaustion. */
export const NO_EXHAUSTION_LEVEL = 0 as const satisfies BattleExhaustionLevel;

/** The level after one more, or `undefined` once that level kills. */
export function exhaustionLevelAfterOneMore(
  level: BattleExhaustionLevel,
): BattleExhaustionLevel | undefined {
  return BATTLE_EXHAUSTION_LEVELS[BATTLE_EXHAUSTION_LEVELS.indexOf(level) + 1];
}

/** The level once a creature has lost this many. */
export function exhaustionLevelAfterLosing(
  level: BattleExhaustionLevel,
  lost: number,
): BattleExhaustionLevel {
  return (
    BATTLE_EXHAUSTION_LEVELS.find((candidate) => candidate === level - lost) ??
    NO_EXHAUSTION_LEVEL
  );
}

/** The Exhaustion levels that are a condition: every level but 0. */
export type BattleExhaustionConditionLevel = Exclude<
  BattleExhaustionLevel,
  typeof NO_EXHAUSTION_LEVEL
>;
const BATTLE_EXHAUSTION_CONDITION_LEVELS: readonly BattleExhaustionConditionLevel[] =
  BATTLE_EXHAUSTION_LEVELS.filter(
    (level): level is BattleExhaustionConditionLevel =>
      level !== NO_EXHAUSTION_LEVEL,
  );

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
export const EXHAUSTION_D20_TEST_PENALTIES: readonly ExhaustionD20TestPenalty[] =
  BATTLE_EXHAUSTION_CONDITION_LEVELS.map(
    (level) => EXHAUSTION_D20_TEST_PENALTY_BY_LEVEL[level],
  );

/** How many feet each Exhaustion level reduces Speed by. */
export const EXHAUSTION_SPEED_REDUCTION_FEET_PER_LEVEL = 5;

/** The level a creature starts a battle with: none unless its init gives one. */
export function startingExhaustionLevel(
  level: BattleExhaustionConditionLevel | undefined,
): BattleExhaustionLevel {
  return level ?? NO_EXHAUSTION_LEVEL;
}

/** The level left after losing this many levels, never below none. */
export function reducedExhaustionLevel(
  level: BattleExhaustionLevel,
  reduction: PositiveInteger,
): BattleExhaustionLevel {
  return (
    BATTLE_EXHAUSTION_LEVELS[Number(level) - Number(reduction)] ??
    NO_EXHAUSTION_LEVEL
  );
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
