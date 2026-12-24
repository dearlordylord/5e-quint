import { Schema } from "effect";
import { describe, expect, test } from "vitest";

import {
  projectAuthoredStatBlocks,
  projectRawStatBlocks,
} from "./stat-block-raw-projection.test-support.ts";
import { loadRawStatBlockSourceFixture } from "./stat-block-raw-fidelity-fixture.test-support.ts";
import { SrdStatBlockRecordSchema } from "./schema.ts";

const {
  source: SOURCE,
  equipmentSource: EQUIPMENT_SOURCE,
  occurrences: OCCURRENCES,
  records: INSTALLED,
} = loadRawStatBlockSourceFixture(".references/srd-5.2.1/monsters-A-Z.md");

const installedByName = new Map(
  INSTALLED.map((record) => [record.name, record]),
);
const decodeSrdStatBlockRecord = Schema.decodeUnknownSync(
  SrdStatBlockRecordSchema,
);
const authoredAttack = (statBlock: string, attack: string) => {
  const procedure = installedByName
    .get(statBlock)
    ?.statBlock.actions?.flatMap((entry) =>
      entry.kind === "executable" &&
      entry.procedure.kind === "attack_roll" &&
      entry.procedure.name === attack
        ? [entry.procedure]
        : [],
    )[0];
  if (procedure === undefined) {
    throw new Error(`requires the executable ${statBlock} ${attack} fixture`);
  }
  return procedure;
};
const withAttackAbilities = (
  statBlock: string,
  abilities: Readonly<Record<string, string>>,
  abilityScores: Readonly<Record<string, number>> = {},
) => {
  const record = installedByName.get(statBlock);
  if (record === undefined)
    throw new Error(`requires the ${statBlock} fixture`);
  const changed = decodeSrdStatBlockRecord({
    ...record,
    statBlock: {
      ...record.statBlock,
      abilityScores: { ...record.statBlock.abilityScores, ...abilityScores },
      actions: record.statBlock.actions?.map((entry) => {
        const ability =
          entry.kind === "executable" && entry.procedure.kind === "attack_roll"
            ? abilities[entry.procedure.name]
            : undefined;
        return ability === undefined || entry.kind !== "executable"
          ? entry
          : {
              ...entry,
              procedure: { ...entry.procedure, attackAbility: ability },
            };
      }),
    },
  });
  return INSTALLED.map((installed) =>
    installed === record ? changed : installed,
  );
};
const rawGoblinShortbow = (equipmentSource: string) => {
  const occurrence = OCCURRENCES.find(({ name }) => name === "Goblin Warrior");
  if (occurrence === undefined) {
    throw new Error("E–G ammunition probe requires the Goblin Warrior fixture");
  }
  return projectRawStatBlocks(
    SOURCE,
    [occurrence],
    equipmentSource,
  )[0]?.procedures.find(({ name }) => name === "Shortbow");
};

describe("E–G independent RAW fidelity", () => {
  test("projects ammunition from the current HTML equipment table", () => {
    expect(rawGoblinShortbow(EQUIPMENT_SOURCE)).toMatchObject({
      kind: "attack_roll",
      ammunition: "arrow",
    });
  });

  test("continues to project ammunition from a pipe-delimited equipment row", () => {
    expect(
      rawGoblinShortbow(
        "| Shortbow | 1d6 Piercing | Ammunition (Range 80/320; Arrow), Two-Handed | Vex | 2 lb. | 25 GP |",
      ),
    ).toMatchObject({
      kind: "attack_roll",
      ammunition: "arrow",
    });
  });

  test("projects tied RAW candidates and authors the ruled ability", () => {
    const rawBite = projectRawStatBlocks(SOURCE, OCCURRENCES, EQUIPMENT_SOURCE)
      .find((projection) => projection.name === "Ghast")
      ?.procedures.find((procedure) => procedure.name === "Bite");

    expect(rawBite).toMatchObject({
      kind: "attack_roll",
      attackAbilityEvidence: {
        kind: "unresolved",
        candidates: ["str", "dex"],
      },
    });
    expect(authoredAttack("Ghast", "Bite").attackAbility).toBe("str");
  });

  test.each([
    ["Harpy", "Claw", "str"],
    ["Couatl", "Bite", "dex"],
    ["Noble", "Rapier", "dex"],
    ["Hobgoblin Warrior", "Longbow", "dex"],
    ["Spirit Naga", "Necrotic Ray", "dex"],
    ["Priest", "Radiant Flame", "wis"],
    ["Djinni", "Storm Bolt", "cha"],
    ["Iron Golem", "Fiery Bolt", "con"],
    ["Stone Golem", "Force Bolt", "con"],
    ["Violet Fungus", "Rotting Touch", "con"],
  ] as const)(
    "authors %s %s with the tied-ability ruling's %s",
    (statBlock, attack, ability) => {
      expect(authoredAttack(statBlock, attack).attackAbility).toBe(ability);
    },
  );

  test("counts Constitution only when no other ability fits", () => {
    // Bite's and Claw's +5 then fits Constitution too, beside Strength and
    // Dexterity.
    const hardyGhast = (ability: string) =>
      withAttackAbilities("Ghast", { Bite: "str", Claw: ability }, { con: 16 });
    // Force Bolt's +9 then fits Wisdom too.
    const wiseGolem = (ability: string) =>
      withAttackAbilities(
        "Stone Golem",
        { "Force Bolt": ability },
        { wis: 20 },
      );

    expect(() =>
      projectAuthoredStatBlocks(hardyGhast("str"), EQUIPMENT_SOURCE),
    ).not.toThrow();
    expect(() =>
      projectAuthoredStatBlocks(hardyGhast("con"), EQUIPMENT_SOURCE),
    ).toThrow(/"evidence":"con","supported":"str"}/);
    expect(() =>
      projectAuthoredStatBlocks(wiseGolem("wis"), EQUIPMENT_SOURCE),
    ).not.toThrow();
    expect(() =>
      projectAuthoredStatBlocks(wiseGolem("con"), EQUIPMENT_SOURCE),
    ).toThrow(/"evidence":"con","supported":"wis"}/);
  });

  test("rejects a tied candidate the ruling doesn't pick", () => {
    expect(() =>
      projectAuthoredStatBlocks(
        withAttackAbilities("Ghast", { Bite: "dex" }),
        EQUIPMENT_SOURCE,
      ),
    ).toThrow(/"evidence":"dex","supported":"str"}/);
    expect(() =>
      projectAuthoredStatBlocks(
        withAttackAbilities("Ghast", { Bite: "int" }),
        EQUIPMENT_SOURCE,
      ),
    ).toThrow(/"evidence":"int","supported":"str"}/);
  });

  test("accepts any tied candidate where the ruling picks none", () => {
    // The +5 of Bite and Claw then fits only Intelligence and Wisdom: no
    // Strength or Dexterity.
    const mentalGhast = withAttackAbilities(
      "Ghast",
      { Bite: "wis", Claw: "wis" },
      { str: 10, dex: 10, int: 16, wis: 16 },
    );
    // Hand Crossbow's +4 then fits Strength, Intelligence and Wisdom: no Dexterity
    // and two abilities besides Strength.
    const mentalSpy = withAttackAbilities(
      "Spy",
      { Shortsword: "str", "Hand Crossbow": "int" },
      { str: 14, dex: 10, int: 14, wis: 14 },
    );

    expect(() =>
      projectAuthoredStatBlocks(mentalGhast, EQUIPMENT_SOURCE),
    ).not.toThrow();
    expect(() =>
      projectAuthoredStatBlocks(mentalSpy, EQUIPMENT_SOURCE),
    ).not.toThrow();
    expect(() =>
      projectAuthoredStatBlocks(
        withAttackAbilities(
          "Ghast",
          { Bite: "str", Claw: "wis" },
          { str: 10, dex: 10, int: 16, wis: 16 },
        ),
        EQUIPMENT_SOURCE,
      ),
    ).toThrow(/"evidence":"str","supported":"int, wis"}/);
    expect(() =>
      projectAuthoredStatBlocks(
        withAttackAbilities(
          "Spy",
          { Shortsword: "str", "Hand Crossbow": "cha" },
          { str: 14, dex: 10, int: 14, wis: 14 },
        ),
        EQUIPMENT_SOURCE,
      ),
    ).toThrow(/"evidence":"cha","supported":"str, int, wis"}/);
  });

  test("rejects executable demotion and declared-resource mutations", () => {
    const expected = projectRawStatBlocks(
      SOURCE,
      OCCURRENCES,
      EQUIPMENT_SOURCE,
    );
    const earthElemental = installedByName.get("Earth Elemental");
    const adultGoldDragon = installedByName.get("Adult Gold Dragon");
    const goblinWarrior = installedByName.get("Goblin Warrior");
    const slam = earthElemental?.statBlock.actions?.find(
      (entry) =>
        entry.kind === "executable" &&
        entry.procedure.kind === "attack_roll" &&
        entry.procedure.name === "Slam",
    );
    const breathRecharge = adultGoldDragon?.statBlock.resources?.find(
      (resource) => resource.limit.kind === "recharge",
    );
    const shortbow = goblinWarrior?.statBlock.actions?.find(
      (entry) =>
        entry.kind === "executable" &&
        entry.procedure.kind === "attack_roll" &&
        entry.procedure.name === "Shortbow",
    );
    if (
      earthElemental === undefined ||
      adultGoldDragon === undefined ||
      goblinWarrior === undefined ||
      slam?.kind !== "executable" ||
      slam.procedure.kind !== "attack_roll" ||
      breathRecharge?.limit.kind !== "recharge" ||
      shortbow?.kind !== "executable" ||
      shortbow.procedure.kind !== "attack_roll"
    ) {
      throw new Error("E–G support/resource mutation probes require fixtures");
    }

    const demotedEarthElemental = decodeSrdStatBlockRecord({
      ...earthElemental,
      statBlock: {
        ...earthElemental.statBlock,
        actions: earthElemental.statBlock.actions?.map((entry) =>
          entry === slam
            ? {
                kind: "textOnly",
                procedureOrdinal: entry.procedureOrdinal,
                name: entry.procedure.name,
                description:
                  "Melee Attack Roll: +8, reach 10 ft. Hit: 14 (2d8 + 5) Bludgeoning damage.",
                reason: "unsupported_action_shape",
                resourceRefs: entry.resourceRefs,
              }
            : entry.kind === "executable" &&
                entry.procedure.kind === "multiattack"
              ? // The Multiattack dispatches Slam, so it is demoted with it.
                {
                  kind: "textOnly",
                  procedureOrdinal: entry.procedureOrdinal,
                  name: entry.procedure.name,
                  description:
                    "The elemental makes two attacks, using Slam or Rock Launch in any combination.",
                  reason: "unsupported_action_shape",
                  resourceRefs: entry.resourceRefs,
                }
              : entry,
        ),
      },
    });
    const demotedSlam = INSTALLED.map((record) =>
      record === earthElemental ? demotedEarthElemental : record,
    );
    const adultGoldWithChangedRecharge = decodeSrdStatBlockRecord({
      ...adultGoldDragon,
      statBlock: {
        ...adultGoldDragon.statBlock,
        resources: adultGoldDragon.statBlock.resources?.map((resource) =>
          resource === breathRecharge
            ? { ...resource, ownership: "each" }
            : resource,
        ),
      },
    });
    const changedRechargeOwnership = INSTALLED.map((record) =>
      record === adultGoldDragon ? adultGoldWithChangedRecharge : record,
    );
    const adultGoldWithExtraResource = decodeSrdStatBlockRecord({
      ...adultGoldDragon,
      statBlock: {
        ...adultGoldDragon.statBlock,
        resources: [
          ...(adultGoldDragon.statBlock.resources ?? []),
          {
            ordinal: 99,
            ownership: "shared",
            limit: { kind: "recharge", minimumRoll: 6 },
          },
        ],
      },
    });
    const extraUnreferencedResource = INSTALLED.map((record) =>
      record === adultGoldDragon ? adultGoldWithExtraResource : record,
    );
    const goblinWithChangedAmmunition = decodeSrdStatBlockRecord({
      ...goblinWarrior,
      statBlock: {
        ...goblinWarrior.statBlock,
        actions: goblinWarrior.statBlock.actions?.map((entry) =>
          entry === shortbow
            ? {
                ...entry,
                procedure: { ...entry.procedure, ammunition: "bolt" },
              }
            : entry,
        ),
      },
    });
    const changedAmmunition = INSTALLED.map((record) =>
      record === goblinWarrior ? goblinWithChangedAmmunition : record,
    );
    const goblinWithMultiattackCount = decodeSrdStatBlockRecord({
      ...goblinWarrior,
      statBlock: {
        ...goblinWarrior.statBlock,
        actions: goblinWarrior.statBlock.actions?.map((entry) =>
          entry === shortbow
            ? {
                ...entry,
                procedure: {
                  ...entry.procedure,
                  multiattackCount: { kind: "literal", value: 2 },
                },
              }
            : entry,
        ),
      },
    });
    const addedMultiattackCount = INSTALLED.map((record) =>
      record === goblinWarrior ? goblinWithMultiattackCount : record,
    );

    expect(
      projectAuthoredStatBlocks(demotedSlam, EQUIPMENT_SOURCE),
    ).not.toEqual(expected);
    expect(
      projectAuthoredStatBlocks(changedRechargeOwnership, EQUIPMENT_SOURCE),
    ).not.toEqual(expected);
    expect(
      projectAuthoredStatBlocks(extraUnreferencedResource, EQUIPMENT_SOURCE),
    ).not.toEqual(expected);
    expect(
      projectAuthoredStatBlocks(changedAmmunition, EQUIPMENT_SOURCE),
    ).not.toEqual(expected);
    expect(
      projectAuthoredStatBlocks(addedMultiattackCount, EQUIPMENT_SOURCE),
    ).not.toEqual(expected);
  });

  test("rejects omitted optional executable and spell facts", () => {
    const expected = projectRawStatBlocks(
      SOURCE,
      OCCURRENCES,
      EQUIPMENT_SOURCE,
    );
    const adultGoldDragon = installedByName.get("Adult Gold Dragon");
    const goblinWarrior = installedByName.get("Goblin Warrior");
    const spellcasting = adultGoldDragon?.statBlock.actions?.find(
      (entry) =>
        entry.kind === "executable" &&
        entry.procedure.kind === "spellcasting" &&
        entry.procedure.name === "Spellcasting",
    );
    const scimitar = goblinWarrior?.statBlock.actions?.find(
      (entry) =>
        entry.kind === "executable" &&
        entry.procedure.kind === "attack_roll" &&
        entry.procedure.name === "Scimitar",
    );
    if (
      adultGoldDragon === undefined ||
      goblinWarrior === undefined ||
      spellcasting?.kind !== "executable" ||
      spellcasting.procedure.kind !== "spellcasting" ||
      scimitar?.kind !== "executable" ||
      scimitar.procedure.kind !== "attack_roll"
    ) {
      throw new Error(
        "E–G optional executable mutation probes require fixtures",
      );
    }
    const spellcastingProcedure = spellcasting.procedure;
    const scimitarProcedure = scimitar.procedure;

    const adultGoldWithSpellCount = decodeSrdStatBlockRecord({
      ...adultGoldDragon,
      statBlock: {
        ...adultGoldDragon.statBlock,
        actions: adultGoldDragon.statBlock.actions?.map((entry) =>
          entry === spellcasting
            ? {
                ...entry,
                procedure: {
                  ...spellcastingProcedure,
                  groups: spellcastingProcedure.groups.map((group) => ({
                    ...group,
                    spells: group.spells.map((spell) =>
                      spell.spellId === "detect_magic"
                        ? { ...spell, count: 2 }
                        : spell,
                    ),
                  })),
                },
              }
            : entry,
        ),
      },
    });
    const scimitarWithAbilityModifier = decodeSrdStatBlockRecord({
      ...goblinWarrior,
      statBlock: {
        ...goblinWarrior.statBlock,
        actions: goblinWarrior.statBlock.actions?.map((entry) =>
          entry === scimitar
            ? {
                ...entry,
                procedure: {
                  ...scimitarProcedure,
                  onHit: scimitarProcedure.onHit.map((effect) =>
                    effect.kind === "damage" &&
                    effect.damageType === "slashing" &&
                    "expr" in effect.amount
                      ? {
                          ...effect,
                          amount: {
                            ...effect.amount,
                            expr: {
                              ...effect.amount.expr,
                              abilityModifier: "dex",
                            },
                          },
                        }
                      : effect,
                  ),
                },
              }
            : entry,
        ),
      },
    });

    expect(
      projectAuthoredStatBlocks(
        INSTALLED.map((record) =>
          record === adultGoldDragon ? adultGoldWithSpellCount : record,
        ),
        EQUIPMENT_SOURCE,
      ),
    ).not.toEqual(expected);
    expect(
      projectAuthoredStatBlocks(
        INSTALLED.map((record) =>
          record === goblinWarrior ? scimitarWithAbilityModifier : record,
        ),
        EQUIPMENT_SOURCE,
      ),
    ).not.toEqual(expected);
  });

  test("rejects omitted general, trait, identity, and text-support facts", () => {
    const expected = projectRawStatBlocks(
      SOURCE,
      OCCURRENCES,
      EQUIPMENT_SOURCE,
    );
    const earthElemental = installedByName.get("Earth Elemental");
    const guardCaptain = installedByName.get("Guard Captain");
    const earthGlide = earthElemental?.statBlock.traits?.find(
      (trait) => trait.name === "Earth Glide",
    );
    const erinyes = installedByName.get("Erinyes");
    const multiattack = erinyes?.statBlock.actions?.find(
      (entry) => entry.kind === "textOnly" && entry.name === "Multiattack",
    );
    const javelin = guardCaptain?.statBlock.gear?.find(
      (gear) => gear.item === "Javelin",
    );
    if (
      earthElemental === undefined ||
      guardCaptain === undefined ||
      earthGlide === undefined ||
      erinyes === undefined ||
      multiattack?.kind !== "textOnly" ||
      javelin === undefined
    ) {
      throw new Error("E–G general-fact mutation probes require fixtures");
    }

    const mutations = [
      decodeSrdStatBlockRecord({
        ...earthElemental,
        id: "stat_block_changed_earth_elemental",
      }),
      decodeSrdStatBlockRecord({
        ...earthElemental,
        statBlock: {
          ...earthElemental.statBlock,
          ac: {
            ...earthElemental.statBlock.ac,
            annotations: ["Natural Armor"],
          },
        },
      }),
      decodeSrdStatBlockRecord({
        ...earthElemental,
        statBlock: {
          ...earthElemental.statBlock,
          saveProficiencies: ["str"],
        },
      }),
      decodeSrdStatBlockRecord({
        ...earthElemental,
        statBlock: {
          ...earthElemental.statBlock,
          swarm: { constituentSize: "tiny" },
        },
      }),
      decodeSrdStatBlockRecord({
        ...earthElemental,
        statBlock: {
          ...earthElemental.statBlock,
          traits: earthElemental.statBlock.traits?.map((trait) =>
            trait === earthGlide
              ? {
                  ...trait,
                  effect: {
                    kind: "attack_roll_advantage_when_non_incapacitated_ally_within_5_feet_of_target",
                  },
                }
              : trait,
          ),
        },
      }),
      decodeSrdStatBlockRecord({
        ...erinyes,
        statBlock: {
          ...erinyes.statBlock,
          actions: erinyes.statBlock.actions?.map((entry) =>
            entry === multiattack
              ? { ...entry, reason: "unparsed_prose" }
              : entry,
          ),
        },
      }),
    ];
    const guardWithPluralGear = decodeSrdStatBlockRecord({
      ...guardCaptain,
      statBlock: {
        ...guardCaptain.statBlock,
        gear: guardCaptain.statBlock.gear?.map((gear) =>
          gear === javelin ? { ...gear, item: "Javelins" } : gear,
        ),
      },
    });

    for (const mutation of mutations) {
      expect(
        projectAuthoredStatBlocks(
          INSTALLED.map((record) =>
            record.id === mutation.id ? mutation : record,
          ),
          EQUIPMENT_SOURCE,
        ),
      ).not.toEqual(expected);
    }
    expect(
      projectAuthoredStatBlocks(
        INSTALLED.map((record) =>
          record === guardCaptain ? guardWithPluralGear : record,
        ),
        EQUIPMENT_SOURCE,
      ),
    ).not.toEqual(expected);
  });

  test("retains Goblin riders and gold/green dragon lair capacity", () => {
    const goblin = installedByName.get("Goblin Warrior");
    expect(goblin).toBeDefined();
    if (goblin === undefined) return;

    for (const [name, damageType] of [
      ["Scimitar", "slashing"],
      ["Shortbow", "piercing"],
    ] as const) {
      const entry = goblin.statBlock.actions?.find(
        (candidate) =>
          candidate.kind === "executable" &&
          candidate.procedure.kind === "attack_roll" &&
          candidate.procedure.name === name,
      );
      expect(entry, `Goblin Warrior ${name}`).toBeDefined();
      if (
        entry?.kind !== "executable" ||
        entry.procedure.kind !== "attack_roll"
      ) {
        continue;
      }
      expect(
        entry.procedure.onHit.find(
          (effect) =>
            effect.kind === "conditional_bonus_damage" &&
            effect.damageType === damageType,
        ),
      ).toEqual({
        kind: "conditional_bonus_damage",
        damageType,
        amount: {
          kind: "fixed",
          expr: { dice: 1, dieSize: 4 },
          static: 2,
        },
        when: { kind: "attack_roll_had_advantage" },
      });
    }

    const nimbleEscape = goblin.statBlock.bonusActions?.find(
      (candidate) =>
        candidate.kind === "executable" &&
        candidate.procedure.kind === "action_option" &&
        candidate.procedure.name === "Nimble Escape",
    );
    expect(nimbleEscape).toMatchObject({
      kind: "executable",
      procedure: { kind: "action_option", options: ["disengage", "hide"] },
    });

    for (const name of [
      "Adult Gold Dragon",
      "Ancient Gold Dragon",
      "Adult Green Dragon",
      "Ancient Green Dragon",
    ]) {
      expect(
        installedByName.get(name)?.statBlock.legendaryActions?.uses,
      ).toEqual({
        kind: "lair_bonus",
        usesOutsideLair: 3,
        additionalUsesInLair: 1,
      });
    }
  });
});
