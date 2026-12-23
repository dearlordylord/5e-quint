import { describe, expect, test } from "vitest";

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

const SOURCE_BLOODIED = { kind: "source_is_bloodied" };
const TARGET_BLOODIED = { kind: "target_is_bloodied" };
const TARGET_GRAPPLED = { kind: "target_is_grappled_by_source" };
const MOVED_20_FEET = {
  kind: "source_moved_straight_toward_target",
  minimumMovementFeet: 20,
};

const rolled = (
  average: number,
  dice: number,
  dieSize: number,
  flat?: number,
) => ({
  kind: "dice_expression",
  static: average,
  expr: { dice, dieSize, ...(flat === undefined ? {} : { flat }) },
});

const effectsOf = (
  projection: ReturnType<typeof rawProcedureProjection>,
): readonly unknown[] | undefined =>
  projection?.kind === "attack_roll" ? projection.onHit : undefined;

describe("alternative damage RAW fidelity", () => {
  test.each([
    [
      ANIMALS,
      "Blood Hawk",
      "Beak",
      "piercing",
      rolled(4, 1, 4, 2),
      rolled(6, 1, 8, 2),
      TARGET_BLOODIED,
    ],
    [
      ANIMALS,
      "Giant Seahorse",
      "Ram",
      "bludgeoning",
      rolled(9, 2, 6, 2),
      rolled(11, 2, 8, 2),
      MOVED_20_FEET,
    ],
    [
      ANIMALS,
      "Goat",
      "Ram",
      "bludgeoning",
      { kind: "static", static: 1 },
      rolled(2, 1, 4),
      MOVED_20_FEET,
    ],
    [
      ANIMALS,
      "Swarm of Bats",
      "Bites",
      "piercing",
      rolled(5, 2, 4),
      rolled(2, 1, 4),
      SOURCE_BLOODIED,
    ],
    [
      ANIMALS,
      "Swarm of Insects",
      "Bites",
      "poison",
      rolled(6, 2, 4, 1),
      rolled(3, 1, 4, 1),
      SOURCE_BLOODIED,
    ],
    [
      ANIMALS,
      "Swarm of Rats",
      "Bites",
      "piercing",
      rolled(5, 2, 4),
      rolled(2, 1, 4),
      SOURCE_BLOODIED,
    ],
    [
      ANIMALS,
      "Swarm of Ravens",
      "Beaks",
      "piercing",
      rolled(5, 1, 6, 2),
      rolled(2, 1, 4),
      SOURCE_BLOODIED,
    ],
    [
      ANIMALS,
      "Swarm of Venomous Snakes",
      "Bites",
      "piercing",
      rolled(8, 1, 8, 4),
      rolled(6, 1, 4, 4),
      SOURCE_BLOODIED,
    ],
    [
      ANIMALS,
      "Swarm of Piranhas",
      "Bites",
      "piercing",
      rolled(8, 2, 4, 3),
      rolled(5, 1, 4, 3),
      SOURCE_BLOODIED,
    ],
    [
      MONSTERS,
      "Mimic",
      "Bite",
      "piercing",
      rolled(7, 1, 8, 3),
      rolled(12, 2, 8, 3),
      TARGET_GRAPPLED,
    ],
    [
      MONSTERS,
      "Swarm of Crawling Claws",
      "Swarm of Grasping Hands",
      "necrotic",
      rolled(20, 4, 8, 2),
      rolled(11, 2, 8, 2),
      SOURCE_BLOODIED,
    ],
  ] as const)(
    "%#: %s's %s deals one of its two printed amounts",
    (fixture, statBlock, procedure, damageType, amount, alternative, when) => {
      const raw = rawProcedureProjection(fixture, statBlock, procedure);

      expect(effectsOf(raw)?.[0]).toEqual({
        kind: "damage_with_alternative",
        damageType,
        amount,
        alternative: { when, amount: alternative },
      });
      expect(
        authoredProcedureProjection(fixture, statBlock, procedure),
      ).toEqual(raw);
    },
  );

  test("what else the hit does follows either amount", () => {
    expect(
      effectsOf(
        rawProcedureProjection(ANIMALS, "Swarm of Venomous Snakes", "Bites"),
      )?.slice(1),
    ).toEqual([
      { kind: "damage", damageType: "poison", amount: rolled(10, 3, 6) },
    ]);
    expect(
      effectsOf(rawProcedureProjection(MONSTERS, "Mimic", "Bite"))?.slice(1),
    ).toEqual([
      { kind: "damage", damageType: "acid", amount: rolled(4, 1, 8) },
    ]);
    expect(
      effectsOf(
        rawProcedureProjection(
          MONSTERS,
          "Swarm of Crawling Claws",
          "Swarm of Grasping Hands",
        ),
      )?.slice(1),
    ).toEqual([
      {
        kind: "apply_condition_if_target_size_at_most",
        condition: "prone",
        maxCreatureSize: "medium",
      },
    ]);
  });

  test.each([
    [
      "an alternative of another damage type",
      "or 6 (1d8 + 2) Piercing damage if the target is Bloodied",
      "or 6 (1d8 + 2) Fire damage if the target is Bloodied",
    ],
    [
      "a circumstance no printed attack uses",
      "if the target is Bloodied",
      "if the target is Prone",
    ],
  ])("%s keeps the attack text-only", (_, printed, changed) => {
    const source = ANIMALS.source.replaceAll(printed, changed);
    expect(source).not.toBe(ANIMALS.source);

    expect(
      rawProcedureProjection(ANIMALS, "Blood Hawk", "Beak", source),
    ).toMatchObject({ kind: "textOnly" });
  });
});
