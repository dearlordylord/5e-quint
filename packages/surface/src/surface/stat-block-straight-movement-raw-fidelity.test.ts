import { describe, expect, test } from "vitest";

import {
  projectAuthoredStatBlocks,
  projectRawStatBlocks,
} from "./stat-block-raw-projection.test-support.ts";
import { loadRawStatBlockSourceFixture } from "./stat-block-raw-fidelity-fixture.test-support.ts";

const ANIMALS = loadRawStatBlockSourceFixture(
  ".references/srd-5.2.1/animals.md",
);
const MONSTERS = loadRawStatBlockSourceFixture(
  ".references/srd-5.2.1/monsters-A-Z.md",
);

type Fixture = typeof ANIMALS;

const rawProcedure = (
  fixture: Fixture,
  statBlock: string,
  procedure: string,
  source: string = fixture.source,
) => {
  const occurrence = fixture.occurrences.find(({ name }) => name === statBlock);
  if (occurrence === undefined) {
    throw new Error(`requires the RAW ${statBlock} fixture`);
  }
  return projectRawStatBlocks(
    source,
    [occurrence],
    fixture.equipmentSource,
  )[0]?.procedures.find(({ name }) => name === procedure);
};

const authoredProcedure = (
  fixture: Fixture,
  statBlock: string,
  procedure: string,
) =>
  projectAuthoredStatBlocks(fixture.records, fixture.equipmentSource)
    .find(({ name }) => name === statBlock)
    ?.procedures.find(({ name }) => name === procedure);

const rolled = (
  damageType: string,
  dice: number,
  dieSize: number,
  average: number,
) => ({
  damageType,
  amount: {
    kind: "dice_expression",
    static: average,
    expr: { dice, dieSize },
  },
});

describe("straight-movement hit rider RAW fidelity", () => {
  test.each([
    [ANIMALS, "Boar", "Gore", 20, "medium", rolled("piercing", 1, 6, 3)],
    [ANIMALS, "Elephant", "Gore", 20, "huge", undefined],
    [ANIMALS, "Elk", "Ram", 20, "large", rolled("bludgeoning", 1, 6, 3)],
    [ANIMALS, "Giant Boar", "Gore", 20, "large", rolled("piercing", 2, 6, 7)],
    [ANIMALS, "Giant Elk", "Ram", 20, "huge", rolled("bludgeoning", 2, 4, 5)],
    [ANIMALS, "Giant Goat", "Ram", 20, "large", rolled("bludgeoning", 2, 4, 5)],
    [ANIMALS, "Mammoth", "Gore", 20, "huge", undefined],
    [ANIMALS, "Rhinoceros", "Gore", 20, "large", rolled("piercing", 2, 8, 9)],
    [ANIMALS, "Triceratops", "Gore", 20, "huge", rolled("piercing", 2, 8, 9)],
    [
      ANIMALS,
      "Warhorse",
      "Hooves",
      20,
      "large",
      rolled("bludgeoning", 2, 4, 5),
    ],
    [MONSTERS, "Gorgon", "Gore", 20, "large", undefined],
    [
      MONSTERS,
      "Minotaur of Baphomet",
      "Gore",
      10,
      "large",
      rolled("piercing", 3, 6, 10),
    ],
    [
      MONSTERS,
      "Minotaur Skeleton",
      "Gore",
      20,
      "large",
      rolled("piercing", 2, 8, 9),
    ],
    [MONSTERS, "Warhorse Skeleton", "Hooves", 20, "large", undefined],
    [
      MONSTERS,
      "Wereboar",
      "Tusk (Boar or Hybrid Form Only)",
      20,
      "medium",
      rolled("piercing", 2, 6, 7),
    ],
  ] as const)(
    "%#: %s's %s runs its extra effect after a straight move",
    (
      fixture,
      statBlock,
      procedure,
      minimumMovementFeet,
      maxCreatureSize,
      extraDamage,
    ) => {
      const raw = rawProcedure(fixture, statBlock, procedure);

      expect(raw?.kind === "attack_roll" ? raw.onHit.at(-1) : raw).toEqual({
        kind: "straight_movement_rider",
        minimumMovementFeet,
        maxCreatureSize,
        condition: "prone",
        ...(extraDamage === undefined ? {} : { extraDamage }),
      });
      expect(authoredProcedure(fixture, statBlock, procedure)).toEqual(raw);
    },
  );

  test("the extra damage isn't read as part of the hit's own damage", () => {
    const raw = rawProcedure(ANIMALS, "Giant Elk", "Ram");

    expect(raw?.kind === "attack_roll" ? raw.onHit : raw).toMatchObject([
      { kind: "damage", damageType: "bludgeoning" },
      { kind: "damage", damageType: "radiant" },
      { kind: "straight_movement_rider" },
    ]);
  });

  test("a printed extra effect that doesn't fit the rider stays text-only", () => {
    // The Allosaurus also gets a Bite attack; the Goat's damage is replaced.
    expect(rawProcedure(ANIMALS, "Allosaurus", "Claws")).toMatchObject({
      kind: "textOnly",
    });
    expect(rawProcedure(ANIMALS, "Goat", "Ram")).toMatchObject({
      kind: "textOnly",
    });
  });
});
