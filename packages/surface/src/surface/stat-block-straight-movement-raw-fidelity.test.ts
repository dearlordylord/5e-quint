import { Schema } from "effect";
import { describe, expect, test } from "vitest";

import { SrdStatBlockRecordSchema } from "./schema.ts";
import {
  authoredProcedureProjection as authoredProcedure,
  loadRawStatBlockSourceFixture,
  rawProcedureProjection as rawProcedure,
} from "./stat-block-raw-fidelity-fixture.test-support.ts";

const ANIMALS = loadRawStatBlockSourceFixture(
  ".references/srd-5.2.1/animals.md",
);
const MONSTERS = loadRawStatBlockSourceFixture(
  ".references/srd-5.2.1/monsters-A-Z.md",
);

const rolled = (
  damageType: string,
  dice: number,
  dieSize: number,
  average: number,
  flat?: number,
) => ({
  damageType,
  amount: {
    kind: "dice_expression",
    static: average,
    expr: { dice, dieSize, ...(flat === undefined ? {} : { flat }) },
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

  test("the Allosaurus's Claws also let it make its Bite attack against the target", () => {
    const raw = rawProcedure(ANIMALS, "Allosaurus", "Claws");

    expect(raw?.kind === "attack_roll" ? raw.onHit : raw).toEqual([
      { kind: "damage", ...rolled("slashing", 1, 8, 8, 4) },
      {
        kind: "straight_movement_rider",
        minimumMovementFeet: 30,
        maxCreatureSize: "large",
        condition: "prone",
        grantedAttackName: "Bite",
      },
    ]);
    expect(authoredProcedure(ANIMALS, "Allosaurus", "Claws")).toEqual(raw);
  });

  test.each([
    ["two Bite attacks", "one Bite attack against it", "two Bite attacks"],
    ["a sentence after it", "one Bite attack against it.", "$& It roars."],
  ])(
    "a granted attack printed with %s stays text-only",
    (_case, printed, changed) => {
      const source = ANIMALS.source.replace(printed, changed);

      expect(source).not.toBe(ANIMALS.source);
      expect(
        rawProcedure(ANIMALS, "Allosaurus", "Claws", source),
      ).toMatchObject({ kind: "textOnly" });
    },
  );

  test("the attack a hit grants must be another attack of the section", () => {
    const allosaurus = ANIMALS.records.find(
      ({ name }) => name === "Allosaurus",
    );
    if (allosaurus === undefined) throw new Error("requires the Allosaurus");
    const decodeGranting = (grantedAttackProcedureOrdinal: number) =>
      Schema.decodeUnknownSync(SrdStatBlockRecordSchema)({
        ...allosaurus,
        statBlock: {
          ...allosaurus.statBlock,
          actions: allosaurus.statBlock.actions?.map((entry) =>
            entry.kind === "executable" &&
            entry.procedure.kind === "attack_roll"
              ? {
                  ...entry,
                  procedure: {
                    ...entry.procedure,
                    onHit: entry.procedure.onHit.map((effect) =>
                      effect.kind === "straight_movement_rider"
                        ? { ...effect, grantedAttackProcedureOrdinal }
                        : effect,
                    ),
                  },
                }
              : entry,
          ),
        },
      });

    expect(() => decodeGranting(1)).not.toThrow();
    // The Claws themselves, and no procedure at all.
    for (const ordinal of [2, 9]) {
      expect(() => decodeGranting(ordinal)).toThrow(
        /must be another executable attack in the same section/,
      );
    }
  });
});
