// KERNEL-COVERAGE: parity-witness CREATION.MULTICLASS.SPELL_SLOTS
import { CLASS_NAMES } from "@dnd/shared/game-facts";
import { describe, expect, it } from "vitest";

import {
  multiclassSpellcasterLevel,
  multiclassSpellSlots,
} from "@dnd/shared-algebras/multiclass-spell-slots-algebra";

// SRD 5.2.1 character-creation.md, "Multiclass Spellcaster: Spell Slots per
// Spell Level".
const SRD_TABLE = `
1 2 - - - - - - - -
2 3 - - - - - - - -
3 4 2 - - - - - - -
4 4 3 - - - - - - -
5 4 3 2 - - - - - -
6 4 3 3 - - - - - -
7 4 3 3 1 - - - - -
8 4 3 3 2 - - - - -
9 4 3 3 3 1 - - - -
10 4 3 3 3 2 - - - -
11 4 3 3 3 2 1 - - -
12 4 3 3 3 2 1 - - -
13 4 3 3 3 2 1 1 - -
14 4 3 3 3 2 1 1 - -
15 4 3 3 3 2 1 1 1 -
16 4 3 3 3 2 1 1 1 -
17 4 3 3 3 2 1 1 1 1
18 4 3 3 3 3 1 1 1 1
19 4 3 3 3 3 2 1 1 1
20 4 3 3 3 3 2 2 1 1
`
  .trim()
  .split("\n")
  .map((row) => {
    const [level, ...cells] = row.split(" ");
    return {
      level: Number(level),
      slots: cells.flatMap((cell, index) =>
        cell === "-" ? [] : [{ spellLevel: index + 1, count: Number(cell) }],
      ),
    };
  });

describe("multiclass-spell-slots-algebra", () => {
  it.each(SRD_TABLE)(
    "gives the table's slots at level $level",
    ({ level, slots }) => {
      expect(
        multiclassSpellSlots([{ className: "wizard", classLevel: level }]),
      ).toEqual(slots);
    },
  );

  it("counts each class's levels as the SRD lists them", () => {
    expect(
      Object.fromEntries(
        CLASS_NAMES.map((className) => [
          className,
          multiclassSpellcasterLevel([{ className, classLevel: 5 }]),
        ]),
      ),
    ).toEqual({
      barbarian: 0,
      bard: 5,
      cleric: 5,
      druid: 5,
      fighter: 0,
      monk: 0,
      paladin: 3,
      ranger: 3,
      rogue: 0,
      sorcerer: 5,
      warlock: 0,
      wizard: 5,
    });
  });

  it("gives the SRD's Ranger 4 / Sorcerer 3 the slots of level 5", () => {
    const classLevels = [
      { className: "ranger", classLevel: 4 },
      { className: "sorcerer", classLevel: 3 },
    ] as const;

    expect(multiclassSpellcasterLevel(classLevels)).toBe(5);
    expect(multiclassSpellSlots(classLevels)).toEqual([
      { spellLevel: 1, count: 4 },
      { spellLevel: 2, count: 3 },
      { spellLevel: 3, count: 2 },
    ]);
  });

  it("rounds Paladin and Ranger levels up separately", () => {
    expect(
      multiclassSpellcasterLevel([
        { className: "paladin", classLevel: 1 },
        { className: "ranger", classLevel: 1 },
      ]),
    ).toBe(2);
  });

  it("gives no slots to classes without Spellcasting", () => {
    expect(
      multiclassSpellSlots([
        { className: "fighter", classLevel: 5 },
        { className: "warlock", classLevel: 5 },
      ]),
    ).toEqual([]);
  });
});
