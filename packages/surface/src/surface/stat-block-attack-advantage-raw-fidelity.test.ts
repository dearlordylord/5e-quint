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

const MISSING_HIT_POINTS = "target_is_missing_hit_points";
const GRAPPLED = "target_is_grappled_by_source";

describe("printed attack roll Advantage RAW fidelity", () => {
  test.each([
    [ANIMALS, "Giant Shark", "Bite", 9, MISSING_HIT_POINTS],
    [ANIMALS, "Hunter Shark", "Bite", 6, MISSING_HIT_POINTS],
    [ANIMALS, "Piranha", "Bite", 5, MISSING_HIT_POINTS],
    [ANIMALS, "Swarm of Piranhas", "Bites", 5, MISSING_HIT_POINTS],
    [MONSTERS, "Ankheg", "Bite", 5, GRAPPLED],
    [MONSTERS, "Bugbear Stalker", "Morningstar", 5, GRAPPLED],
    [MONSTERS, "Bugbear Warrior", "Light Hammer", 4, GRAPPLED],
    [MONSTERS, "Doppelganger", "Slam", 6, "first_round_of_combat"],
    [MONSTERS, "Mimic", "Bite", 5, GRAPPLED],
  ] as const)(
    "%#: %s's %s has Advantage in the circumstance it prints",
    (fixture, statBlock, procedure, attackBonus, advantageWhen) => {
      const raw = rawProcedureProjection(fixture, statBlock, procedure);

      expect(raw).toMatchObject({
        kind: "attack_roll",
        attackBonus,
        advantageWhen,
      });
      expect(
        authoredProcedureProjection(fixture, statBlock, procedure),
      ).toEqual(raw);
    },
  );

  test.each([
    [ANIMALS, "Giant Shark"],
    [MONSTERS, "Bugbear Stalker"],
  ] as const)(
    "%#: %s's Multiattack runs, because each of its attacks does",
    (fixture, statBlock) => {
      const raw = rawProcedureProjection(fixture, statBlock, "Multiattack");

      expect(raw).toMatchObject({ kind: "multiattack" });
      expect(
        authoredProcedureProjection(fixture, statBlock, "Multiattack"),
      ).toEqual(raw);
    },
  );

  test("an attack that prints no circumstance has none", () => {
    expect(
      rawProcedureProjection(MONSTERS, "Mimic", "Pseudopod"),
    ).not.toHaveProperty("advantageWhen");
  });

  test.each([
    ["another circumstance", "is Prone)"],
    ["a second circumstance", "is Grappled by the mimic or Prone)"],
  ])("%s keeps the attack text-only", (_, changed) => {
    const source = MONSTERS.source.replaceAll(
      "is Grappled by the mimic)",
      changed,
    );
    expect(source).not.toBe(MONSTERS.source);

    expect(
      rawProcedureProjection(MONSTERS, "Mimic", "Bite", source),
    ).toMatchObject({ kind: "textOnly" });
  });

  test("Disadvantage in a circumstance keeps the attack text-only", () => {
    const source = ANIMALS.source.replaceAll(
      "(with Advantage if the target doesn't",
      "(with Disadvantage if the target doesn't",
    );
    expect(source).not.toBe(ANIMALS.source);

    expect(
      rawProcedureProjection(ANIMALS, "Piranha", "Bite", source),
    ).toMatchObject({ kind: "textOnly" });
  });
});
