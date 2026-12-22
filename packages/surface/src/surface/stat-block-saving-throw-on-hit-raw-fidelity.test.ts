import { describe, expect, test } from "vitest";

import {
  authoredProcedureProjection,
  loadRawStatBlockSourceFixture,
  rawProcedureProjection,
} from "./stat-block-raw-fidelity-fixture.test-support.ts";

const MONSTERS = loadRawStatBlockSourceFixture(
  ".references/srd-5.2.1/monsters-A-Z.md",
);

const PARALYZING_SAVE = {
  kind: "target_saving_throw",
  ability: "con",
  dc: 10,
  unaffectedCreatureTypes: ["undead"],
  onFail: {
    kind: "apply_condition",
    condition: "paralyzed",
    expiresAt: "target_next_turn_end",
  },
};

describe("a hit's saving throw RAW fidelity", () => {
  test.each([
    ["Ghast", PARALYZING_SAVE],
    ["Ghoul", { ...PARALYZING_SAVE, elvesAreUnaffected: true }],
  ] as const)(
    "%s's Claw calls for the saving throw its hit prints after the damage",
    (statBlock, savingThrow) => {
      const raw = rawProcedureProjection(MONSTERS, statBlock, "Claw");

      expect(raw).toMatchObject({
        kind: "attack_roll",
        onHit: [{ kind: "damage", damageType: "slashing" }, savingThrow],
      });
      expect(authoredProcedureProjection(MONSTERS, statBlock, "Claw")).toEqual(
        raw,
      );
    },
  );

  test("only the Ghoul's Claw spares elves", () => {
    expect(
      JSON.stringify(rawProcedureProjection(MONSTERS, "Ghast", "Claw")),
    ).not.toContain("elvesAreUnaffected");
  });

  test.each([
    [
      "a creature nothing in the rules names",
      "isn't an Undead or elf",
      "isn't an Undead or asleep",
    ],
    [
      "a second consequence of the failure",
      "_Failure:_ The target has the Paralyzed condition",
      "_Failure:_ The target drops what it is holding and has the Paralyzed condition",
    ],
    [
      "a condition that lasts until something else",
      "Paralyzed condition until the end of its next turn",
      "Paralyzed condition until it takes damage",
    ],
  ])("%s keeps the Ghoul's Claw text-only", (_, printed, changed) => {
    const source = MONSTERS.source.replaceAll(printed, changed);
    expect(source).not.toBe(MONSTERS.source);

    expect(
      rawProcedureProjection(MONSTERS, "Ghoul", "Claw", source),
    ).toMatchObject({ kind: "textOnly" });
  });
});
