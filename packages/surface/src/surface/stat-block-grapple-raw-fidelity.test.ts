import { Schema } from "effect";
import { describe, expect, test } from "vitest";

import { SrdStatBlockRecordSchema } from "./schema.ts";
import {
  authoredProcedureProjection,
  loadRawStatBlockSourceFixture,
  rawProcedureProjection,
} from "./stat-block-raw-fidelity-fixture.test-support.ts";

const ANIMALS = loadRawStatBlockSourceFixture(
  ".references/srd-5.2.1/animals.md",
);
const MONSTERS = loadRawStatBlockSourceFixture(
  ".references/srd-5.2.1/monsters-A-Z.md",
);

const RESTRAINED = { conditionWhileGrappled: "restrained" } as const;
const NOT_BY_TAIL = { ...RESTRAINED, barredAttackName: "Tail" } as const;

describe("grapple-on-hit RAW fidelity", () => {
  test.each([
    [ANIMALS, "Crocodile", "Bite", 12, "medium", 1, RESTRAINED],
    [ANIMALS, "Giant Crab", "Claw", 11, "medium", 2, {}],
    [ANIMALS, "Giant Crocodile", "Bite", 15, "large", 1, NOT_BY_TAIL],
    [ANIMALS, "Giant Frog", "Bite", 11, "medium", 1, {}],
    [ANIMALS, "Giant Octopus", "Tentacles", 13, "medium", 1, RESTRAINED],
    [ANIMALS, "Giant Scorpion", "Claw", 13, "large", 2, {}],
    [ANIMALS, "Giant Toad", "Bite", 12, "medium", 1, {}],
    [ANIMALS, "Tyrannosaurus Rex", "Bite", 17, "large", 1, NOT_BY_TAIL],
    [MONSTERS, "Aboleth", "Tentacle", 14, "large", 4, {}],
    [MONSTERS, "Barbed Devil", "Claws", 13, "large", 1, {}],
    [MONSTERS, "Bugbear Warrior", "Grab", 12, "medium", 1, {}],
    [MONSTERS, "Chain Devil", "Chain", 14, "large", 2, RESTRAINED],
    [MONSTERS, "Chuul", "Pincer", 14, "large", 2, {}],
    [MONSTERS, "Glabrezu", "Pincer", 15, "medium", 2, {}],
    [MONSTERS, "Grick", "Tentacles", 12, "medium", 1, {}],
    [MONSTERS, "Griffon", "Rend", 14, "medium", 1, {}],
    [MONSTERS, "Kraken", "Tentacle", 20, undefined, 10, RESTRAINED],
    [
      MONSTERS,
      "Mimic",
      "Pseudopod",
      13,
      "large",
      1,
      { escapeCheckRollMode: "disadvantage" },
    ],
    [MONSTERS, "Otyugh", "Tentacle", 13, "medium", 2, {}],
    [MONSTERS, "Purple Worm", "Bite", 19, "large", 1, RESTRAINED],
    [MONSTERS, "Remorhaz", "Bite", 17, "large", 1, RESTRAINED],
    [MONSTERS, "Roc", "Talons", 19, "huge", 1, RESTRAINED],
    [
      MONSTERS,
      "Vampire",
      "Grave Strike (Vampire Form Only)",
      14,
      "large",
      2,
      {},
    ],
    [MONSTERS, "Vampire Spawn", "Claw", 13, "medium", 2, {}],
  ] as const)(
    "%#: %s's %s grapples as printed",
    (
      fixture,
      statBlock,
      procedure,
      escapeDc,
      maxCreatureSize,
      creatureLimit,
      whileHeld,
    ) => {
      const raw = rawProcedureProjection(fixture, statBlock, procedure);

      expect(raw?.kind === "attack_roll" ? raw.onHit.at(-1) : raw).toEqual({
        kind: "grapple_target",
        escapeDc,
        ...(maxCreatureSize === undefined ? {} : { maxCreatureSize }),
        creatureLimit,
        ...whileHeld,
      });
      expect(
        authoredProcedureProjection(fixture, statBlock, procedure),
      ).toEqual(raw);
    },
  );

  test.each([
    // Smother replaces its damage, and holds the target's head.
    ["Animated Rug of Smothering", "Smother"],
    // Tentacle deals no damage and is itself a target.
    ["Roper", "Tentacle"],
    // The held creature can't teleport.
    ["Tarrasque", "Bite"],
    // The attack roll has Advantage against a creature it holds.
    ["Ankheg", "Bite"],
  ])(
    "the %s's %s does more than the grapple, so it stays text-only",
    (...at) => {
      expect(rawProcedureProjection(MONSTERS, ...at)).toMatchObject({
        kind: "textOnly",
      });
      expect(authoredProcedureProjection(MONSTERS, ...at)).toMatchObject({
        kind: "textOnly",
      });
    },
  );

  test("an unread sentence after the grapple keeps the attack text-only", () => {
    const printed = "from one of two pincers.";
    const source = MONSTERS.source.replaceAll(
      printed,
      `${printed} The target glows.`,
    );

    expect(
      rawProcedureProjection(MONSTERS, "Chuul", "Pincer", source),
    ).toMatchObject({ kind: "textOnly" });
  });
});

describe("grapple-on-hit authored attacks", () => {
  const crocodile = ANIMALS.records.find(
    ({ name }) => name === "Giant Crocodile",
  );
  if (crocodile === undefined) throw new Error("requires the Giant Crocodile");
  const withBarredOrdinal = (barredProcedureOrdinal: number) => ({
    ...crocodile,
    statBlock: {
      ...crocodile.statBlock,
      actions: crocodile.statBlock.actions?.map((entry) =>
        entry.kind === "executable" && entry.procedure.kind === "attack_roll"
          ? {
              ...entry,
              procedure: {
                ...entry.procedure,
                onHit: entry.procedure.onHit.map((effect) =>
                  effect.kind === "grapple_target"
                    ? { ...effect, barredProcedureOrdinal }
                    : effect,
                ),
              },
            }
          : entry,
      ),
    },
  });
  const decode = Schema.decodeUnknownSync(SrdStatBlockRecordSchema);

  test("a text-only entry can't be the attack a grapple keeps off its target", () => {
    const barring = withBarredOrdinal(3);
    const withTextOnlyTail = {
      ...barring,
      statBlock: {
        ...barring.statBlock,
        actions: barring.statBlock.actions
          ?.filter(({ procedureOrdinal }) => procedureOrdinal !== 1)
          .map((entry) =>
            entry.procedureOrdinal === 3
              ? {
                  kind: "textOnly",
                  procedureOrdinal: 3,
                  name: "Tail",
                  description: "A tail.",
                  reason: "unparsed_prose",
                  resourceRefs: { kind: "none" },
                }
              : entry,
          ),
      },
    };

    expect(() => decode(withTextOnlyTail)).toThrow(
      /must be another executable attack in the same section/,
    );
  });

  test("the attack a grapple keeps off its target must be another attack of the section", () => {
    expect(() => decode(withBarredOrdinal(3))).not.toThrow();
    // The Multiattack, the Bite itself, and no procedure at all.
    for (const ordinal of [1, 2, 9]) {
      expect(() => decode(withBarredOrdinal(ordinal))).toThrow(
        /must be another executable attack in the same section/,
      );
    }
  });
});
