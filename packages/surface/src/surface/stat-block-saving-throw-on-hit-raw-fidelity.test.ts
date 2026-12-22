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

const POISONING_SAVE = {
  kind: "target_saving_throw",
  ability: "con",
  dc: 12,
  onFail: {
    kind: "apply_condition",
    condition: "poisoned",
    expiresAt: "source_next_turn_end",
  },
  onFailByFiveOrMore: {
    kind: "apply_condition_for_duration",
    condition: "poisoned",
    duration: { unit: "minute", amount: 1 },
    whileAffected: { condition: "unconscious", endsEarlyOn: "any_damage" },
  },
};

const PETRIFYING_SAVE = {
  kind: "target_saving_throw",
  ability: "con",
  dc: 11,
  onFail: {
    kind: "apply_condition_until_repeated_save",
    condition: "restrained",
    repeatsSaveAt: "target_next_turn_end",
    onSecondFailure: {
      condition: "petrified",
      duration: { unit: "hour", amount: 24 },
    },
  },
};

describe("a hit's saving throw RAW fidelity", () => {
  test.each([
    ["Ghast", "Claw", "slashing", PARALYZING_SAVE],
    [
      "Ghoul",
      "Claw",
      "slashing",
      { ...PARALYZING_SAVE, elvesAreUnaffected: true },
    ],
    ["Homunculus", "Bite", "piercing", POISONING_SAVE],
    ["Cockatrice", "Petrifying Bite", "piercing", PETRIFYING_SAVE],
  ] as const)(
    "%s's %s calls for the saving throw its hit prints after the damage",
    (statBlock, attack, damageType, savingThrow) => {
      const raw = rawProcedureProjection(MONSTERS, statBlock, attack);

      if (raw?.kind !== "attack_roll") throw new Error("Expected an attack.");
      expect(raw.onHit).toEqual([
        expect.objectContaining({ kind: "damage", damageType }),
        savingThrow,
      ]);
      expect(authoredProcedureProjection(MONSTERS, statBlock, attack)).toEqual(
        raw,
      );
    },
  );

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

  test.each([
    [
      "Homunculus",
      "Bite",
      "a condition that depends on another one",
      "While Poisoned, the target has the Unconscious condition",
      "While Charmed, the target has the Unconscious condition",
    ],
    [
      "Homunculus",
      "Bite",
      "a condition something else ends",
      "ends early if the target takes any damage",
      "ends early if the target is shaken",
    ],
    [
      "Cockatrice",
      "Petrifying Bite",
      "a second failure that keeps the first condition",
      "condition, instead of the Restrained condition, for 24 hours",
      "condition as well for 24 hours",
    ],
    [
      "Cockatrice",
      "Petrifying Bite",
      "a repeated save about another condition",
      "of its next turn if it is still Restrained",
      "of its next turn if it is still Grappled",
    ],
  ])(
    "keeps the %s's %s text-only: %s",
    (statBlock, attack, _, printed, changed) => {
      const source = MONSTERS.source.replaceAll(printed, changed);
      expect(source).not.toBe(MONSTERS.source);

      expect(
        rawProcedureProjection(MONSTERS, statBlock, attack, source),
      ).toMatchObject({ kind: "textOnly" });
    },
  );
});
