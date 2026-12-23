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

const decodeSrdStatBlockRecord = Schema.decodeUnknownSync(
  SrdStatBlockRecordSchema,
);

const statBlockNamed = (name: string) => {
  const record = INSTALLED.find((installed) => installed.name === name);
  if (record === undefined) throw new Error(`requires the ${name} fixture`);
  return record;
};

/** The "Melee or Ranged" attacks a stat block runs, by name. */
const authoredAttacks = (name: string) =>
  (statBlockNamed(name).statBlock.actions ?? []).flatMap((entry) =>
    entry.kind === "executable" &&
    entry.procedure.kind === "attack_roll" &&
    entry.procedure.attackType === "melee_or_ranged"
      ? [entry.procedure]
      : [],
  );

const rawProcedure = (
  statBlock: string,
  procedure: string,
  source: string = SOURCE,
) => {
  const occurrence = OCCURRENCES.find(({ name }) => name === statBlock);
  if (occurrence === undefined) {
    throw new Error(`requires the RAW ${statBlock} fixture`);
  }
  return projectRawStatBlocks(
    source,
    [occurrence],
    EQUIPMENT_SOURCE,
  )[0]?.procedures.find(({ name }) => name === procedure);
};

/** The stat block with one field of its "Melee or Ranged" attack changed. */
const withChangedAttack = (
  name: string,
  change: Readonly<Record<string, unknown>>,
) => {
  const record = statBlockNamed(name);
  return decodeSrdStatBlockRecord({
    ...record,
    statBlock: {
      ...record.statBlock,
      actions: record.statBlock.actions?.map((entry) =>
        entry.kind === "executable" &&
        entry.procedure.kind === "attack_roll" &&
        entry.procedure.attackType === "melee_or_ranged"
          ? { ...entry, procedure: { ...entry.procedure, ...change } }
          : entry,
      ),
    },
  });
};

const authoredProjectionOf = (
  changed: ReturnType<typeof statBlockNamed>,
  procedure: string,
) =>
  projectAuthoredStatBlocks(
    INSTALLED.map((record) =>
      record.name === changed.name ? changed : record,
    ),
    EQUIPMENT_SOURCE,
  )
    .find(({ name }) => name === changed.name)
    ?.procedures.find(({ name }) => name === procedure);

const GEAR = (gearOrdinal: number) => ({ kind: "gear", gearOrdinal });

describe("Melee or Ranged Attack Roll RAW fidelity", () => {
  test.each([
    ["Archmage", "Arcane Burst", "int", 5, 150, 150, undefined],
    ["Bugbear Stalker", "Javelin", "str", 10, 30, 120, GEAR(2)],
    ["Gladiator", "Spear", "str", 5, 20, 60, GEAR(2)],
    ["Goblin Minion", "Dagger", "dex", 5, 20, 60, GEAR(1)],
    ["Guard", "Spear", "str", 5, 20, 60, GEAR(3)],
    ["Guard Captain", "Javelin", "str", 5, 30, 120, GEAR(2)],
    ["Kobold Warrior", "Dagger", "dex", 5, 20, 60, GEAR(1)],
    ["Lich", "Eldritch Burst", "int", 5, 120, 120, undefined],
    ["Mage", "Arcane Burst", "int", 5, 120, 120, undefined],
    [
      "Merfolk Skirmisher",
      "Ocean Spear",
      "str",
      5,
      20,
      60,
      { kind: "returns", to: "hand" },
    ],
    ["Ogre", "Javelin", "str", 5, 30, 120, GEAR(2)],
    ["Pirate", "Dagger", "dex", 5, 20, 60, GEAR(1)],
    [
      "Salamander",
      "Flame Spear",
      "str",
      5,
      20,
      60,
      { kind: "returns", to: "hand" },
    ],
    [
      "Solar",
      "Flying Sword",
      "str",
      10,
      120,
      120,
      { kind: "returns", to: "hand_or_hovering_within_5_feet" },
    ],
    ["Warrior Infantry", "Spear", "str", 5, 20, 60, GEAR(2)],
    [
      "Werebear",
      "Handaxe (Humanoid or Hybrid Form Only)",
      "str",
      5,
      20,
      60,
      GEAR(1),
    ],
    [
      "Wereboar",
      "Javelin (Humanoid or Hybrid Form Only)",
      "str",
      5,
      30,
      120,
      GEAR(1),
    ],
  ] as const)(
    "%s runs its %s with both its reach and its range",
    (name, attack, attackAbility, reachFeet, normal, long, thrownWeapon) => {
      const [procedure, ...others] = authoredAttacks(name);

      expect(others).toEqual([]);
      expect(procedure).toMatchObject({
        name: attack,
        attackAbility,
        reachFeet,
        rangeFeet: { normal, long },
      });
      expect(procedure?.thrownWeapon).toEqual(thrownWeapon);
    },
  );

  test.each([
    ["Ice Devil", "Ice Spear"],
    ["Vampire Familiar", "Umbral Dagger"],
  ])("%s's %s stays text-only for its extra effect", (name, attack) => {
    expect(authoredAttacks(name)).toEqual([]);
    expect(rawProcedure(name, attack)).toMatchObject({ kind: "textOnly" });
  });

  test("RAW projects what the attack throws from its Gear, its own text, or neither", () => {
    expect(rawProcedure("Ogre", "Javelin")).toMatchObject({
      attackType: "melee_or_ranged",
      thrownWeapon: { kind: "gear", item: "Javelin" },
    });
    expect(
      rawProcedure("Werebear", "Handaxe (Humanoid or Hybrid Form Only)"),
    ).toMatchObject({ thrownWeapon: { kind: "gear", item: "Handaxe" } });
    expect(rawProcedure("Salamander", "Flame Spear")).toMatchObject({
      thrownWeapon: { kind: "returns", to: "hand" },
    });
    expect(rawProcedure("Mage", "Arcane Burst")).not.toHaveProperty(
      "thrownWeapon",
    );
  });

  test("RAW text that isn't the return sentence keeps the attack text-only", () => {
    expect(
      rawProcedure(
        "Salamander",
        "Flame Spear",
        SOURCE.replace(
          "magically returns to the salamander's hand immediately",
          "magically returns to the salamander's lair immediately",
        ),
      ),
    ).toMatchObject({ kind: "textOnly" });
  });

  test("the tied-ability ruling reads a Melee or Ranged attack as melee", () => {
    expect(rawProcedure("Guard", "Spear")).toMatchObject({
      attackAbilityEvidence: { kind: "unresolved" },
    });
    expect(() =>
      authoredProjectionOf(
        withChangedAttack("Guard", { attackAbility: "dex" }),
        "Spear",
      ),
    ).toThrow(/"evidence":"dex","supported":"str"}/);
  });

  test("the authored projection names the thrown Gear, so a wrong entry differs from RAW", () => {
    expect(
      authoredProjectionOf(statBlockNamed("Ogre"), "Javelin"),
    ).toMatchObject({ thrownWeapon: { kind: "gear", item: "Javelin" } });
    expect(
      authoredProjectionOf(
        withChangedAttack("Ogre", { thrownWeapon: GEAR(1) }),
        "Javelin",
      ),
    ).toMatchObject({ thrownWeapon: { kind: "gear", item: "Greatclub" } });
  });

  test("thrown Gear must name one of the stat block's Gear entries", () => {
    expect(() => withChangedAttack("Ogre", { thrownWeapon: GEAR(3) })).toThrow(
      /must name one of its Gear entries/,
    );
    expect(() => withChangedAttack("Mage", { thrownWeapon: GEAR(2) })).toThrow(
      /must name one of its Gear entries/,
    );
  });
});
