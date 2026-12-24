import { describe, expect, test } from "vitest";
import { Schema } from "effect";

import { SrdStatBlockRecordSchema } from "./schema.ts";
import {
  authoredProcedureProjection,
  loadRawStatBlockSourceFixture,
  rawProcedureProjection,
} from "./stat-block-raw-fidelity-fixture.test-support.ts";

const MONSTERS = loadRawStatBlockSourceFixture(
  ".references/srd-5.2.1/monsters-A-Z.md",
);

describe("special attack damage RAW fidelity", () => {
  test.each([
    [
      "Dragon Turtle",
      "Bite",
      [
        { kind: "damage", damageType: "piercing" },
        {
          kind: "damage",
          damageType: "fire",
          resistanceNotGrantedBy: "being_underwater",
        },
      ],
    ],
    [
      "Half-Dragon",
      "Claw",
      [
        { kind: "damage", damageType: "slashing" },
        { kind: "damage_of_chosen_resistance_type" },
      ],
    ],
    [
      "Clay Golem",
      "Slam",
      [
        { kind: "damage", damageType: "bludgeoning" },
        { kind: "damage", damageType: "acid" },
        {
          kind: "decrease_hit_point_maximum_by_damage_taken",
          damageType: "acid",
        },
      ],
    ],
  ])(
    "%s's %s deals the special damage it prints",
    (statBlock, attack, onHit) => {
      const raw = rawProcedureProjection(MONSTERS, statBlock, attack);

      expect(raw).toMatchObject({ kind: "attack_roll", onHit });
      expect(authoredProcedureProjection(MONSTERS, statBlock, attack)).toEqual(
        raw,
      );
    },
  );

  test("only the Dragon Turtle's Fire damage keeps its Resistance exception", () => {
    const raw = rawProcedureProjection(MONSTERS, "Dragon Turtle", "Bite");

    expect(raw).toMatchObject({ kind: "attack_roll" });
    expect(raw).not.toMatchObject({
      onHit: [{ resistanceNotGrantedBy: "being_underwater" }, {}],
    });
  });

  test("the Half-Dragon's Multiattack runs, because its Claw does", () => {
    const raw = rawProcedureProjection(MONSTERS, "Half-Dragon", "Multiattack");

    expect(raw).toMatchObject({ kind: "multiattack" });
    expect(
      authoredProcedureProjection(MONSTERS, "Half-Dragon", "Multiattack"),
    ).toEqual(raw);
  });

  test.each([
    [
      "an underwater exception for damage the attack doesn't deal",
      "Dragon Turtle",
      "Bite",
      "doesn't grant Resistance to this Fire damage",
      "doesn't grant Resistance to this Cold damage",
    ],
    [
      "an exception for another place",
      "Dragon Turtle",
      "Bite",
      "Being underwater doesn't grant Resistance",
      "Being underground doesn't grant Resistance",
    ],
    [
      "damage of a type chosen for something else",
      "Half-Dragon",
      "Claw",
      "damage of the type chosen for the Draconic Origin trait",
      "damage of the type chosen for the attack",
    ],
    [
      "a maximum that falls by something else",
      "Clay Golem",
      "Slam",
      "decreases by an amount equal to the Acid damage taken",
      "decreases by an amount equal to half the Acid damage taken",
    ],
  ])(
    "%s keeps the attack text-only",
    (_, statBlock, attack, printed, changed) => {
      const source = MONSTERS.source.replaceAll(printed, changed);
      expect(source).not.toBe(MONSTERS.source);

      expect(
        rawProcedureProjection(MONSTERS, statBlock, attack, source),
      ).toMatchObject({ kind: "textOnly" });
    },
  );

  test("damage of the chosen Resistance's type needs a Resistance choice", () => {
    const decode = Schema.decodeUnknownSync(SrdStatBlockRecordSchema);
    const halfDragon = MONSTERS.records.find(
      ({ name }) => name === "Half-Dragon",
    );

    expect(halfDragon?.statBlock.resistances).toMatchObject({
      kind: "choose_one_from",
    });
    expect(() =>
      decode({
        ...halfDragon,
        statBlock: {
          ...halfDragon?.statBlock,
          resistances: { kind: "fixed", damageTypes: ["fire"] },
        },
      }),
    ).toThrow(/needs a Resistance choice/);
  });
});
