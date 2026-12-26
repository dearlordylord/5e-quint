// .references/srd-5.2.1/classes.md, each class's Starting Equipment, as the
// Fighter's: "Choose A, B, or C: (A) Chain Mail, Greatsword, Flail, 8 Javelins,
// Dungeoneer's Pack, and 4 GP; (B) Studded Leather Armor, Scimitar, Shortsword,
// Longbow, 20 Arrows, Quiver, Dungeoneer's Pack, and 11 GP; or (C) 155 GP".
// A character of each class whose package has weapons is made with the
// creation tools. It holds one of them and attacks a Skeleton with it. The
// package's Arrows stay a named item; the table gives the battle their 20, and
// a bow spends one.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  accepted,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  rolls,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  SURFACES,
  Table,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";

const SKELETON = "skeleton";
const SKELETON_HIT_POINTS = 13;

type Hero = {
  readonly classId: string;
  readonly option: "option_a" | "option_b";
  readonly weapon: string;
  readonly name: string;
  readonly grip: "one_handed" | "two_handed";
  /** How many of the weapon the package gives, if more than one. */
  readonly count?: number;
  /** The package's Druidic Focus is the Quarterstaff itself. */
  readonly focus?: "druidic";
  /** A bow, which fires one of the package's 20 Arrows from 30 feet. */
  readonly bow?: true;
  /** What it buys with its coins, where the first offer costs too much. */
  readonly buys?: string;
};

const HEROES: readonly Hero[] = [
  {
    classId: "class_barbarian",
    option: "option_a",
    weapon: "weapon_greataxe",
    name: "Greataxe",
    grip: "two_handed",
  },
  {
    classId: "class_bard",
    option: "option_a",
    weapon: "weapon_dagger",
    name: "Dagger",
    grip: "one_handed",
    count: 2,
  },
  {
    classId: "class_cleric",
    option: "option_a",
    weapon: "weapon_mace",
    name: "Mace",
    grip: "one_handed",
  },
  {
    classId: "class_druid",
    option: "option_a",
    weapon: "weapon_quarterstaff",
    name: "Quarterstaff",
    grip: "one_handed",
    focus: "druidic",
  },
  {
    classId: "class_fighter",
    option: "option_a",
    weapon: "weapon_greatsword",
    name: "Greatsword",
    grip: "two_handed",
  },
  {
    classId: "class_fighter",
    option: "option_b",
    weapon: "weapon_longbow",
    name: "Longbow",
    grip: "two_handed",
    bow: true,
  },
  {
    classId: "class_monk",
    option: "option_a",
    weapon: "weapon_spear",
    name: "Spear",
    grip: "one_handed",
  },
  {
    classId: "class_monk",
    option: "option_a",
    weapon: "weapon_dagger",
    name: "Dagger",
    grip: "one_handed",
    count: 5,
  },
  {
    classId: "class_paladin",
    option: "option_a",
    weapon: "weapon_longsword",
    name: "Longsword",
    grip: "one_handed",
  },
  {
    classId: "class_ranger",
    option: "option_a",
    weapon: "weapon_scimitar",
    name: "Scimitar",
    grip: "one_handed",
  },
  {
    classId: "class_rogue",
    option: "option_a",
    weapon: "weapon_shortbow",
    name: "Shortbow",
    grip: "two_handed",
    bow: true,
  },
  {
    classId: "class_sorcerer",
    option: "option_a",
    weapon: "weapon_spear",
    name: "Spear",
    grip: "one_handed",
  },
  {
    classId: "class_warlock",
    option: "option_a",
    weapon: "weapon_dagger",
    name: "Dagger",
    grip: "one_handed",
    count: 2,
  },
  {
    classId: "class_wizard",
    option: "option_a",
    weapon: "weapon_dagger",
    name: "Dagger",
    grip: "one_handed",
    count: 2,
    buys: "weapon_flail",
  },
];

const OwnedSchema = Schema.Struct({
  detail: Schema.Struct({
    build: Schema.Struct({
      equipment: Schema.Struct({
        owned: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
      }),
    }),
  }),
});

const AmmunitionLeftSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      leftToTable: Schema.optionalKey(
        Schema.Struct({
          ammunitionLeft: Schema.optionalKey(
            Schema.Array(
              Schema.Struct({
                ammunition: Schema.String,
                remaining: Schema.Number,
              }),
            ),
          ),
        }),
      ),
    }),
  }),
});

const ownedWeapon = (hero: Hero) =>
  hero.focus === undefined
    ? {
        kind: "catalogItem",
        itemId: `main:${hero.weapon}`,
        quantity: hero.count ?? 1,
      }
    : {
        kind: "authoredCatalogItem",
        itemId: `main:${hero.weapon}`,
        authoredItemId: "Druidic Focus (Quarterstaff)",
        spellcastingFocusKind: hero.focus,
        quantity: 1,
      };

/** The engine doesn't run the Arrows as an item; the battle counts them. */
const ARROWS = {
  kind: "authoredStartingItem",
  itemName: "Arrows",
  quantity: 20,
};

async function playsHero(table: Table, surface: string, hero: Hero) {
  const combatantId = hero.classId.replace("class_", "");
  const characterId = await createsCharacter(table, {
    name: `${surface}-${combatantId}`,
    classPath: [hero.classId],
    abilityScores: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 },
    options: [
      "background_acolyte",
      "species_human",
      hero.option,
      ...(hero.buys === undefined ? [] : [hero.buys]),
    ],
  });
  const { owned } = Schema.decodeUnknownSync(OwnedSchema)(
    await accepted(table, "inspect_character_session", { characterId }),
  ).detail.build.equipment;
  expect(owned).toContainEqual(ownedWeapon(hero));
  if (hero.bow) expect(owned).toContainEqual(ARROWS);

  await accepted(
    table,
    surface === "chatgpt"
      ? "set_equipment_loadout"
      : "apply_character_session_operation",
    {
      characterId,
      operation: {
        kind: "setEquipmentLoadout",
        loadout: {
          weapon: { itemId: `main:${hero.weapon}`, grip: hero.grip },
        },
      },
    },
  );
  const { refused, text } = await table.call("start_battle", {
    battleId: `battle:${surface}-${combatantId}-package-weapon`,
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId,
        combatantId,
        initiative: 20,
        ammunitionStocks:
          hero.bow === true ? [{ ammunition: "arrow", remaining: 20 }] : [],
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_skeleton",
        combatantId: SKELETON,
        initiative: 10,
        ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  if (refused) throw new Error(text);

  const hit = await table.act(
    ({ summary }) => summary === `Take the Attack action with ${hero.name}.`,
    [attacksFrom(SKELETON, hero.bow === true ? 30 : 5), rolls(15), rollsTwos],
  );
  expect(hitPointsOf(hit, SKELETON)).toBeLessThan(SKELETON_HIT_POINTS);
  await table.endTurn();

  const ended = await table.call("end_battle", {});
  expect(ended.refused, ended.text).toBe(false);
  const { leftToTable } = Schema.decodeUnknownSync(AmmunitionLeftSchema)(
    ended.json,
  ).operation.result;
  expect(leftToTable?.ammunitionLeft ?? []).toEqual(
    hero.bow === true ? [{ ammunition: "arrow", remaining: 19 }] : [],
  );
}

describe.each(SURFACES)(
  "Starting-package weapons, on the %s surface",
  (surface) => {
    it.each(HEROES)("$classId attacks with its package's $name", (hero) =>
      Table.open(surface, (table) => playsHero(table, surface, hero)),
    );
  },
);
