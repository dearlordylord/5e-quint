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

const LASTING_POISON_SAVE = {
  kind: "target_saving_throw",
  ability: "con",
  dc: 21,
  onFail: {
    kind: "apply_condition_until_end_turn_save",
    condition: "poisoned",
    repeatsSaveAt: "target_each_turn_end",
    duration: { unit: "minute", amount: 1 },
    whileAffected: {
      preventsHitPointRegain: true,
      turnStartDamage: {
        damageType: "poison",
        amount: {
          kind: "dice_expression",
          static: 21,
          expr: { dice: 6, dieSize: 6 },
        },
      },
    },
  },
};

const WOUNDING_SAVE = {
  kind: "target_saving_throw",
  ability: "con",
  dc: 12,
  onFail: {
    kind: "receive_wound",
    wound: "infernal",
    onePerCreature: true,
    duration: { unit: "minute", amount: 1 },
    turnStartHitPointLoss: {
      kind: "dice_expression",
      static: 5,
      expr: { dice: 1, dieSize: 10 },
    },
    closesOnSpellHealing: true,
    stanch: {
      cost: "action",
      actor: "target_or_creature_within_5_feet",
      ability: "wis",
      skill: "medicine",
      dc: 12,
    },
  },
};

const DAILY_SAVE = {
  kind: "target_saving_throw",
  ability: "con",
  dc: 12,
  onFail: {
    kind: "apply_condition_until_timed_save",
    condition: "poisoned",
    repeatsSaveEvery: { unit: "hour", amount: 24 },
    whileAffected: { longRestKeepsHitPointMaximumReduced: true },
    onSubsequentFailure: {
      hitPointMaximumDecrease: {
        kind: "dice_expression",
        static: 5,
        expr: { dice: 1, dieSize: 10 },
      },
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
    ["Pit Fiend", "Bite", "piercing", LASTING_POISON_SAVE],
    ["Bearded Devil", "Infernal Glaive", "slashing", WOUNDING_SAVE],
    ["Death Dog", "Bite", "piercing", DAILY_SAVE],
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
    [
      "Pit Fiend",
      "Bite",
      "a clause about another condition",
      "While Poisoned, the target can't regain Hit Points",
      "While Charmed, the target can't regain Hit Points",
    ],
    [
      "Pit Fiend",
      "Bite",
      "damage at another time",
      "Poison damage at the start of each of its turns",
      "Poison damage at the end of each of its turns",
    ],
    [
      "Bearded Devil",
      "Infernal Glaive",
      "a wound that another can join",
      "is a creature and doesn't already have an infernal wound, it",
      "is a creature, it",
    ],
    [
      "Bearded Devil",
      "Infernal Glaive",
      "Hit Points lost at another time",
      "Hit Points at the start of each of its turns. The wound",
      "Hit Points at the end of each of its turns. The wound",
    ],
    [
      "Bearded Devil",
      "Infernal Glaive",
      "a wound any healing closes",
      "after a spell restores Hit Points to the target",
      "after the target regains Hit Points",
    ],
    [
      "Bearded Devil",
      "Infernal Glaive",
      "a wound another check stanches",
      "succeeding on a DC 12 Wisdom (Medicine) check",
      "succeeding on a DC 12 Dexterity (Sleight of Hand) check",
    ],
    [
      "Death Dog",
      "Bite",
      "a Hit Point maximum that a Long Rest restores",
      "maximum doesn't return to normal when finishing a Long Rest",
      "maximum returns to normal when finishing a Long Rest",
    ],
    [
      "Death Dog",
      "Bite",
      "a later failure of a target with another condition",
      "The Poisoned target's Hit Point maximum decreases",
      "The Charmed target's Hit Point maximum decreases",
    ],
    [
      "Death Dog",
      "Bite",
      "a second consequence of a later failure",
      "Hit Point maximum decreases by 5 (1d10).\n",
      "Hit Point maximum decreases by 5 (1d10), and it falls asleep.\n",
    ],
    [
      "Pit Fiend",
      "Bite",
      "an effect without an end",
      " After 1 minute, it succeeds automatically.",
      "",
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

  test.each([
    [
      "Pit Fiend",
      [
        { procedureName: "Bite", count: 1 },
        { procedureName: "Devilish Claw", count: 2 },
        { procedureName: "Fiery Mace", count: 1 },
      ],
    ],
    [
      "Bearded Devil",
      [
        { procedureName: "Beard", count: 1 },
        { procedureName: "Infernal Glaive", count: 1 },
      ],
    ],
    ["Death Dog", [{ procedureName: "Bite", count: 2 }]],
    [
      "Otyugh",
      [
        { procedureName: "Bite", count: 1 },
        { procedureName: "Tentacle", count: 2 },
      ],
    ],
  ])(
    "the %s's Multiattack runs, because each of its attacks does",
    (statBlock, dispatches) => {
      const raw = rawProcedureProjection(MONSTERS, statBlock, "Multiattack");

      expect(raw).toMatchObject({ kind: "multiattack", dispatches });
      expect(
        authoredProcedureProjection(MONSTERS, statBlock, "Multiattack"),
      ).toEqual(raw);
    },
  );

  test("a Multiattack that lists something else than attacks stays text-only", () => {
    const source = MONSTERS.source.replaceAll(
      "two Devilish Claw attacks, and one Fiery Mace attack",
      "two Devilish Claw attacks, and uses Fiery Mace",
    );
    expect(source).not.toBe(MONSTERS.source);

    expect(
      rawProcedureProjection(MONSTERS, "Pit Fiend", "Multiattack", source),
    ).toMatchObject({ kind: "textOnly" });
  });

  test.each(["Barbed Devil", "Medusa", "Roper"])(
    "%s's Multiattack stays text-only, not cut down to its last attacks",
    (statBlock) => {
      const raw = rawProcedureProjection(MONSTERS, statBlock, "Multiattack");

      expect(raw).toMatchObject({ kind: "textOnly" });
      expect(
        authoredProcedureProjection(MONSTERS, statBlock, "Multiattack"),
      ).toEqual(raw);
    },
  );
});
