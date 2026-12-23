import { describe, expect, test } from "vitest";

import {
  authoredProcedureProjection,
  loadRawStatBlockSourceFixture,
  rawProcedureProjection,
} from "./stat-block-raw-fidelity-fixture.test-support.ts";

const MONSTERS = loadRawStatBlockSourceFixture(
  ".references/srd-5.2.1/monsters-A-Z.md",
);

describe("start burning hit effect RAW fidelity", () => {
  test.each([
    ["Fire Elemental", "Burn", "any"],
    ["Magmin", "Touch", "not_worn_or_carried"],
  ] as const)(
    "%s's %s sets fire to creatures and the flammable objects it prints",
    (statBlock, procedure, flammableObjects) => {
      const raw = rawProcedureProjection(MONSTERS, statBlock, procedure);

      expect(raw).toMatchObject({
        kind: "attack_roll",
        onHit: [
          { kind: "damage", damageType: "fire" },
          { kind: "start_burning", flammableObjects },
        ],
      });
      expect(
        authoredProcedureProjection(MONSTERS, statBlock, procedure),
      ).toEqual(raw);
    },
  );

  test("the Fire Elemental's Multiattack runs, because its Burn does", () => {
    const raw = rawProcedureProjection(
      MONSTERS,
      "Fire Elemental",
      "Multiattack",
    );

    expect(raw).toMatchObject({ kind: "multiattack" });
    expect(
      authoredProcedureProjection(MONSTERS, "Fire Elemental", "Multiattack"),
    ).toEqual(raw);
  });

  test.each([
    [
      "burning only creatures",
      "Fire Elemental",
      "Burn",
      "If the target is a creature or a flammable object, it starts burning",
      "If the target is a creature, it starts burning",
    ],
    [
      "burning objects under another limit",
      "Magmin",
      "Touch",
      "flammable object that isn't being worn or carried",
      "flammable object that isn't being carried",
    ],
    [
      "burning for a time",
      "Magmin",
      "Touch",
      "carried, it starts burning",
      "carried, it starts burning for 1 minute",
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
});
