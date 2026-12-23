// KERNEL-COVERAGE: runtime-owner CREATION.MULTICLASS.SPELL_SLOTS
// Spell Slots of a character with the Spellcasting feature from more than one
// class (SRD 5.2.1 Character Creation > Multiclassing > Spellcasting).

import type { ClassName } from "@dnd/shared/game-facts";

export type MulticlassSpellSlotCapacity = {
  readonly spellLevel: number;
  readonly count: number;
};

export type MulticlassClassLevel = {
  readonly className: ClassName;
  readonly classLevel: number;
};

const NO_LEVELS = () => 0;
const ALL_LEVELS = (classLevel: number) => classLevel;
const HALF_LEVELS_ROUNDED_UP = (classLevel: number) =>
  Math.ceil(classLevel / 2);

/**
 * The levels each class adds to the total that is looked up in the Multiclass
 * Spellcaster table. Warlock adds none: Pact Magic is not the Spellcasting
 * feature.
 */
const MULTICLASS_SPELLCASTER_LEVELS: Readonly<
  Record<ClassName, (classLevel: number) => number>
> = {
  barbarian: NO_LEVELS,
  bard: ALL_LEVELS,
  cleric: ALL_LEVELS,
  druid: ALL_LEVELS,
  fighter: NO_LEVELS,
  monk: NO_LEVELS,
  paladin: HALF_LEVELS_ROUNDED_UP,
  ranger: HALF_LEVELS_ROUNDED_UP,
  rogue: NO_LEVELS,
  sorcerer: ALL_LEVELS,
  warlock: NO_LEVELS,
  wizard: ALL_LEVELS,
};

/** Slots per spell level, from level 1, for each Multiclass Spellcaster level. */
const MULTICLASS_SPELLCASTER_TABLE: readonly (readonly number[])[] = [
  [2],
  [3],
  [4, 2],
  [4, 3],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

/** Paladin and Ranger levels round up class by class (ASSUMPTIONS.md A140). */
export function multiclassSpellcasterLevel(
  classLevels: readonly MulticlassClassLevel[],
): number {
  return classLevels.reduce(
    (total, { className, classLevel }) =>
      total + MULTICLASS_SPELLCASTER_LEVELS[className](classLevel),
    0,
  );
}

/**
 * The Multiclass Spellcaster table's slots for these classes. Only for a
 * character with Spellcasting from more than one class: with one, the
 * character follows that class's own table.
 */
export function multiclassSpellSlots(
  classLevels: readonly MulticlassClassLevel[],
): readonly MulticlassSpellSlotCapacity[] {
  const counts =
    MULTICLASS_SPELLCASTER_TABLE[multiclassSpellcasterLevel(classLevels) - 1] ??
    [];
  return counts.map((count, index) => ({ spellLevel: index + 1, count }));
}
