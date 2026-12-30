// .references/srd-5.2.1/character-creation.md:631: "If your starting
// equipment includes armor or a Shield (or both), calculate your AC using the
// rules in 'Equipment.'" The Paladin's package, classes.md: "(A) Chain Mail,
// Shield, Longsword, 6 Javelins, Holy Symbol, Priest's Pack, and 9 GP".
// A Bard, Druid, Paladin, Ranger and Warlock are made with the creation tools,
// wear the armor and Shield of their package, and enter a battle with their
// AC.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  accepted,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import { SURFACES, Table } from "./damage-reaction-table.test-support.ts";

type Hero = {
  readonly classId: string;
  readonly armor: string;
  readonly shield?: true;
  /** Dexterity 14 adds 2 to Light armor and nothing to Heavy armor. */
  readonly armorClass: number;
};

const HEROES: readonly Hero[] = [
  // Chain Mail 16, and 2 for the Shield.
  {
    classId: "class_paladin",
    armor: "armor_chain_mail",
    shield: true,
    armorClass: 18,
  },
  // Leather Armor 11 + Dex, each.
  { classId: "class_bard", armor: "armor_leather", armorClass: 13 },
  { classId: "class_warlock", armor: "armor_leather", armorClass: 13 },
  {
    classId: "class_druid",
    armor: "armor_leather",
    shield: true,
    armorClass: 15,
  },
  // Studded Leather Armor 12 + Dex.
  {
    classId: "class_ranger",
    armor: "armor_studded_leather_armor",
    armorClass: 14,
  },
];

const SHIELD = "shield:equipment_shield";

const OwnedSchema = Schema.Struct({
  detail: Schema.Struct({
    build: Schema.Struct({
      equipment: Schema.Struct({
        owned: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
      }),
    }),
  }),
});

const CombatantsSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              armorClass: Schema.Number,
            }),
          ),
        }),
      }),
    }),
  }),
});

async function wearsPackageArmor(table: Table, surface: string, hero: Hero) {
  const combatantId = hero.classId.replace("class_", "");
  const characterId = await createsCharacter(table, {
    name: `${surface}-${combatantId}-armor`,
    classPath: [hero.classId],
    abilityScores: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 },
    options: ["background_acolyte", "species_human", "option_a"],
  });
  const armor = `armor:${hero.armor}`;
  const { owned } = Schema.decodeUnknownSync(OwnedSchema)(
    await accepted(table, "inspect_character_session", { characterId }),
  ).detail.build.equipment;
  expect(owned).toContainEqual({
    kind: "catalogItem",
    itemId: armor,
    quantity: 1,
  });
  if (hero.shield === true)
    expect(owned).toContainEqual({
      kind: "catalogItem",
      itemId: SHIELD,
      quantity: 1,
    });

  await accepted(
    table,
    surface === "chatgpt"
      ? "set_equipment_loadout"
      : "apply_character_session_operation",
    {
      characterId,
      operation: {
        kind: "setEquipmentLoadout",
        loadout: { armor, ...(hero.shield === true ? { shield: SHIELD } : {}) },
      },
    },
  );
  const { refused, text } = await table.call("start_battle", {
    battleId: `battle:${surface}-${combatantId}-package-armor`,
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId,
        combatantId,
        initiative: 20,
        ammunitionStocks: [],
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_rat",
        combatantId: "rat",
        initiative: 5,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  if (refused) throw new Error(text);
  const { json } = await table.call("read_battle_state", {});
  const { combatants } =
    Schema.decodeUnknownSync(CombatantsSchema)(json).operation.result.envelope
      .checkpoint;
  expect(
    combatants.find((combatant) => combatant.combatantId === combatantId)
      ?.armorClass,
  ).toBe(hero.armorClass);
  await table.endTurn();
  const ended = await table.call("end_battle", {});
  expect(ended.refused, ended.text).toBe(false);
}

describe.each(SURFACES)(
  "Starting-package armor, on the %s surface",
  (surface) => {
    it.each(HEROES)(
      "$classId wears its package's armor and enters at AC $armorClass",
      (hero) =>
        Table.open(surface, (table) => wearsPackageArmor(table, surface, hero)),
    );
  },
);
