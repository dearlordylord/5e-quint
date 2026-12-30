// Magic items played through the MCP tools: the GM gives a character an item,
// the character attunes to it and takes it into a battle, and a dawn returns
// its charges.
import { Schema } from "effect";
import { expect, test } from "vitest";

import { SHARED_HOST_TEST_TIMEOUT_MILLISECONDS } from "../../../scripts/shared-host-test-policy.mjs";
import { testCharacterId } from "../test-support/mcp-acceptance-scenarios.ts";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  castsAt,
  declines,
  hits,
  noting,
  rolls,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  CASTER,
  casts,
  BARBARIAN,
  hitPointsOf,
  ifAsked,
  type Json,
  OGRE,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

type Surface = (typeof SURFACES)[number];

const CLERIC = "cleric";
const BARE_BARBARIAN = "barbarian-without-ring";
const PALADIN = "paladin";
const CHARGE_CASTING = "magic-item.held-charge-spellcasting";
const CLERIC_HIT_POINTS = 10;
const WIZARD_ARMOR_CLASS = 12;
const BARBARIAN_HIT_POINTS = 14;
/** Unarmored: 10 + 1 for Dexterity + 2 for Constitution. */
const BARBARIAN_ARMOR_CLASS = 13;
/** The Paladin's Chain Mail is 16, and its Shield adds 2. */
const PLAIN_CHAIN_MAIL_AND_SHIELD = 18;
const OGRE_HIT_POINTS = 68;
/** Two 2s on the Ogre's 2d8 + 4. */
const OGRE_DAMAGE = 8;

/** A Wizard 1 with Shield, and a Barbarian 1. */
const party = async (table: Table) => {
  await createsCharacter(table, {
    name: CASTER,
    classPath: ["class_wizard"],
    abilityScores: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
    options: ["background_soldier", "species_elf", "shield"],
  });
  await barbarian(table, BARBARIAN);
};
const barbarian = (table: Table, name: string) =>
  createsCharacter(table, {
    name,
    classPath: ["class_barbarian"],
    abilityScores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
    options: ["background_soldier", "species_orc", "two_and_one:str:con"],
  });
/** A Cleric 1 who hasn't prepared Cure Wounds. */
const cleric = (table: Table) =>
  createsCharacter(table, {
    name: CLERIC,
    classPath: ["class_cleric"],
    abilityScores: { str: 14, dex: 12, con: 13, int: 8, wis: 15, cha: 10 },
    options: [
      "background_soldier",
      "species_orc",
      "two_and_one:str:con",
      "bless",
      "command",
      "guiding_bolt",
      "sanctuary",
    ],
  });
/** A Paladin 1 who buys a Longsword, Chain Mail and a Shield. */
const paladin = (table: Table) =>
  createsCharacter(table, {
    name: PALADIN,
    classPath: ["class_paladin"],
    abilityScores: { str: 15, dex: 10, con: 13, int: 8, wis: 12, cha: 14 },
    options: [
      "background_soldier",
      "species_human",
      // Gold instead of the class's and the background's equipment.
      "option_b",
      "two_and_one:str:con",
    ],
    byQuestion: {
      equipment_purchase: [
        "weapon_longsword",
        "armor_chain_mail",
        "equipment_shield",
      ],
    },
    holds: "weapon_longsword",
  });
const characterIdOf = (id: string) => testCharacterId(`draft:${id}`);

const answered = Schema.decodeUnknownSync(
  Schema.Struct({
    operation: Schema.Struct({
      result: Schema.Struct({
        result: Schema.Record(Schema.String, Schema.Unknown),
      }),
    }),
  }),
);
const inspected = Schema.decodeUnknownSync(
  Schema.Struct({
    operation: Schema.Struct({
      result: Schema.Struct({
        detail: Schema.StructWithRest(
          Schema.Struct({
            build: Schema.StructWithRest(
              Schema.Struct({
                equipment: Schema.StructWithRest(
                  Schema.Struct({
                    owned: Schema.Array(
                      Schema.Record(Schema.String, Schema.Unknown),
                    ),
                  }),
                  [Schema.Record(Schema.String, Schema.Unknown)],
                ),
              }),
              [Schema.Record(Schema.String, Schema.Unknown)],
            ),
          }),
          [Schema.Record(Schema.String, Schema.Unknown)],
        ),
      }),
    }),
  }),
);
const GivenSchema = Schema.Struct({
  tag: Schema.Literal("magicItemGiven"),
  item: Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("itemInstance"),
      instanceId: Schema.String,
    }),
    Schema.Struct({
      kind: Schema.Literal("catalogItem"),
      itemId: Schema.String,
    }),
  ]),
});
type Given = (typeof GivenSchema.Type)["item"];

/** What the GM and the players do with the items between the battles. */
function betweenBattles(surface: Surface, table: Table) {
  const attempt = (tool: string, who: string, operation: Json) =>
    table.call(
      surface === "chatgpt" ? tool : "apply_character_session_operation",
      { characterId: characterIdOf(who), operation },
    );
  const does = async (tool: string, who: string, operation: Json) => {
    const { refused, text, json } = await attempt(tool, who, operation);
    expect(refused, text).toBe(false);
    return json;
  };
  const inspects = async (who: string) =>
    (
      await table.call("inspect_character_session", {
        characterId: characterIdOf(who),
      })
    ).json;
  const rest = (kind: string, item: Given) => ({
    kind: "completeShortRest",
    restedTicks: 600,
    attunementFocus: { kind, item },
  });
  return {
    attempt,
    gives: async (who: string, item: Json): Promise<Given> => {
      const given = await does("give_magic_item", who, {
        kind: "giveMagicItem",
        item,
      });
      return Schema.decodeUnknownSync(GivenSchema)(
        answered(given).operation.result.result,
      ).item;
    },
    attunes: (who: string, item: Given) =>
      does("complete_short_rest", who, rest("attune", item)),
    triesToAttune: (who: string, item: Given) =>
      attempt("complete_short_rest", who, rest("attune", item)),
    endsAttunement: (who: string, item: Given) =>
      does("complete_short_rest", who, rest("endAttunement", item)),
    equips: (who: string, loadout: Json) =>
      does("set_equipment_loadout", who, {
        kind: "setEquipmentLoadout",
        loadout,
      }),
    dawns: async (who: string, day: number, fills: readonly Json[]) =>
      answered(await does("pass_dawn", who, dawn(day, fills))).operation.result
        .result,
    sheet: async (who: string) =>
      inspected(await inspects(who)).operation.result.detail,
    owned: async (who: string) =>
      inspected(await inspects(who)).operation.result.detail.build.equipment
        .owned,
  };
}

const dawn = (day: number, fills: readonly Json[]) => ({
  kind: "passDawn",
  occurrence: {
    occurrenceId: `dawn:${day}`,
    origin: "localDawn",
  },
  fills,
});

const instanceIdOf = (item: Given): string => {
  if (item.kind !== "itemInstance")
    throw new Error(`Not one item: ${item.itemId}`);
  return item.instanceId;
};
const itemIdOf = (item: Given): string => {
  if (item.kind !== "catalogItem")
    throw new Error(`Not made by a template: ${item.instanceId}`);
  return item.itemId;
};

/** Starts a battle against an Ogre, in this order of Initiative. */
const fights = async (table: Table, ...order: readonly string[]) => {
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:magic-items",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: order.map((id, index) => ({
      ...(id === OGRE
        ? {
            kind: "statBlock",
            statBlockId: "stat_block_ogre",
            admissionSource: { kind: "encounterParticipant" },
          }
        : { kind: "characterSession", characterId: characterIdOf(id) }),
      combatantId: id,
      initiative: 20 - index,
      ammunitionStocks: [],
    })),
  });
  expect(refused, text).toBe(false);
};
const ends = async (table: Table) => {
  const { refused, text } = await table.call("end_battle", {});
  expect(refused, text).toBe(false);
};

const attacks = (table: Table, weapon: string, ...answers: readonly Answer[]) =>
  table.act(
    ({ summary }) => summary.includes(`with ${weapon}`),
    [...answers, ifAsked(declines), ifAsked(rollsTwos)],
  );

const drinks: Answer = (hole) =>
  hole.kind === "consumableRecipient"
    ? { value: { recipient: { kind: "drink" }, swallowed: true } }
    : undefined;

/** The Fireball reaches these creatures, and each fails its save on a 2. */
const catches =
  (...targetIds: readonly string[]): Answer =>
  (hole) =>
    hole.kind === "savingThrowOutcome"
      ? {
          value: {
            area: {
              kind: "pointOriginSphereSaveDamageArea",
              originAnchor: { kind: "combatant", combatantId: targetIds[0] },
              affectedTargetIds: targetIds,
              objectIgnitionFacts: [],
            },
            outcomes: targetIds.map((targetId) => ({
              targetId,
              succeeded: false,
              d20TestRoll: { tag: "single", naturalD20: 2 },
            })),
          },
        }
      : undefined;

test.each(SURFACES)(
  "%s: a wand is given, attuned to, fired, and recharged at dawn",
  async (surface) => {
    await Table.open(surface, async (table) => {
      await party(table);
      await barbarian(table, BARE_BARBARIAN);
      const items = betweenBattles(surface, table);
      await fights(table, CASTER, BARBARIAN, OGRE);
      const castsWithout = (await table.acts()).filter(casts("Fireball"));
      expect(castsWithout).toEqual([]);
      await ends(table);
      const wand = await items.gives(CASTER, {
        kind: "itemInstance",
        unitId: "magic_item_wand_of_fireballs",
        charges: 3,
      });
      await items.attunes(CASTER, wand);
      await items.equips(CASTER, {
        shield: null,
        weapon: null,
        heldItem: { instanceId: instanceIdOf(wand), hand: "right" },
      });
      const ring = await items.gives(BARBARIAN, {
        kind: "itemInstance",
        unitId: "magic_item_ring_of_resistance",
        damageType: "fire",
      });
      await items.equips(BARBARIAN, { wornItems: [instanceIdOf(ring)] });

      await fights(table, CASTER, BARBARIAN, BARE_BARBARIAN, OGRE);
      const burned = await table.act(casts("Fireball"), [
        catches(BARBARIAN, BARE_BARBARIAN),
        rollsSpellDamage(1, 1, 1, 1, 1, 1, 1, 1),
      ]);
      // The same Barbarian, save and roll, with and without the ring.
      const damageTo = (who: string) =>
        BARBARIAN_HIT_POINTS - Number(hitPointsOf(burned, who));
      expect(damageTo(BARBARIAN)).toBe(8 / 2);
      expect(damageTo(BARE_BARBARIAN)).toBe(8);
      table.shows({
        unitId: "magic_item_ring_of_resistance",
        place: "battle",
        withRecord: { damage: damageTo(BARBARIAN) },
        withoutRecord: { damage: damageTo(BARE_BARBARIAN) },
      });
      table.shows({
        unitId: "magic_item_wand_of_fireballs",
        place: "battle",
        profileIds: [CHARGE_CASTING],
        withRecord: { fireballDamage: damageTo(BARE_BARBARIAN) },
        withoutRecord: { fireballs: castsWithout },
      });
      // The Ogre hits the Wizard, whose own Shield spell still answers it.
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();
      const struck = await attacks(
        table,
        "Greatclub",
        attacksFrom(CASTER, 5),
        rolls(WIZARD_ARMOR_CLASS),
      );
      const shielded = await table.react(
        struck,
        "castTriggeredReactionSpell",
        [],
      );
      expect(hitPointsOf(shielded, CASTER)).toBe(hitPointsOf(burned, CASTER));
      // Shield lasts until the Wizard's next turn, and the battle ends after it.
      await table.endTurn();
      await ends(table);
      expect(await items.owned(CASTER)).toContainEqual(
        expect.objectContaining({
          instanceId: instanceIdOf(wand),
          remaining: 2,
        }),
      );

      const asked = await items.dawns(CASTER, 1, []);
      expect(asked).toMatchObject({
        tag: "dawnNeedsHoles",
        holes: [{ kind: "rolledDice" }],
      });
      const [hole] = Schema.decodeUnknownSync(
        Schema.Struct({
          holes: Schema.NonEmptyArray(
            Schema.Struct({ kind: Schema.String, holeId: Schema.String }),
          ),
        }),
      )(asked).holes;
      const fill = {
        kind: hole.kind,
        holeId: hole.holeId,
        value: [{ results: [3] }],
      };
      for (const [wrong, message] of [
        [{ ...fill, value: [{ results: [7] }] }, "invalid"],
        [{ ...fill, value: [{ results: [3, 3] }] }, "invalid"],
        [{ ...fill, holeId: "another-roll" }, "doesn't ask for the roll"],
      ] as const) {
        const refused = await items.attempt(
          "pass_dawn",
          CASTER,
          dawn(1, [wrong]),
        );
        expect(refused.refused).toBe(true);
        expect(refused.text).toContain(message);
      }
      expect(await items.dawns(CASTER, 1, [])).toEqual(asked);
      expect(await items.dawns(CASTER, 1, [fill])).toMatchObject({
        tag: "dawnPassed",
        recharged: [{ instanceId: instanceIdOf(wand), remaining: 2 + 3 + 1 }],
      });
      const sameDawn = await items.attempt(
        "pass_dawn",
        CASTER,
        dawn(1, [fill]),
      );
      expect(sameDawn.refused).toBe(true);
      expect(sameDawn.text).toContain("Dawn dawn:1 has already recharged");
      // The Ring of Resistance has no charges, so nothing is rolled for it.
      expect(await items.dawns(BARBARIAN, 1, [])).toEqual({
        tag: "dawnPassed",
        recharged: [],
      });
    });
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);

test.each(SURFACES)(
  "%s: a gift that the item doesn't allow is refused, and nothing is owned",
  async (surface) => {
    await Table.open(surface, async (table) => {
      await party(table);
      const items = betweenBattles(surface, table);
      const before = await items.owned(BARBARIAN);
      const instance = (id: string, more: Json = {}) => ({
        kind: "itemInstance",
        unitId: id,
        ...more,
      });
      const template = (id: string, variant: string) => ({
        kind: "catalogItem",
        unitId: id,
        magicVariantId: variant,
      });
      for (const [item, message] of [
        [instance("magic_item_wand_of_fireballs", { charges: 8 }), "7"],
        [instance("magic_item_ring_of_protection", { charges: 1 }), "0"],
        [instance("magic_item_ring_of_resistance"), "fire"],
        [
          instance("magic_item_ring_of_protection", { damageType: "fire" }),
          "damage type",
        ],
        [instance("no_such_item"), "no_such_item"],
        [
          template("weapon_longsword", "magic_item_armor_plus_1"),
          "magic_item_armor_plus_1",
        ],
        [
          template("potion_of_healing", "magic_item_weapon_plus_1"),
          "isn't a weapon, a suit of armor or a Shield",
        ],
        [
          template("weapon+longsword", "magic_item_weapon_plus_1"),
          "isn't the id of a weapon",
        ],
      ] as const) {
        const { refused, text } = await items.attempt(
          "give_magic_item",
          BARBARIAN,
          { kind: "giveMagicItem", item },
        );
        expect(refused, text).toBe(true);
        expect(text).toContain(message);
      }
      expect(await items.owned(BARBARIAN)).toEqual(before);
    });
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);

test.each(SURFACES)(
  "%s: only a spellcaster attunes to a wand",
  async (surface) => {
    await Table.open(surface, async (table) => {
      await party(table);
      const items = betweenBattles(surface, table);
      const wand = await items.gives(BARBARIAN, {
        kind: "itemInstance",
        unitId: "magic_item_wand_of_fireballs",
      });
      const { refused, text } = await items.triesToAttune(BARBARIAN, wand);
      expect(refused).toBe(true);
      expect(text).toContain("requires a spellcaster");
    });
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);

test.each(SURFACES)(
  "%s: an Attunement that the rules don't allow is refused, and the sheet stays",
  async (surface) => {
    await Table.open(surface, async (table) => {
      await party(table);
      const items = betweenBattles(surface, table);
      const gives = (who: string, unitId: string, more: Json = {}) =>
        items.gives(who, { kind: "itemInstance", unitId, ...more });
      const ring = await gives(BARBARIAN, "magic_item_ring_of_protection");
      const secondRing = await gives(
        BARBARIAN,
        "magic_item_ring_of_protection",
      );
      const gauntlets = await gives(
        BARBARIAN,
        "magic_item_gauntlets_of_ogre_power",
      );
      const bracers = await gives(BARBARIAN, "magic_item_bracers_of_defense");
      const cloak = await gives(BARBARIAN, "magic_item_cloak_of_protection");
      // SRD 5.2.1 magic-items.md "Ring of Resistance" asks for no Attunement.
      const resistance = await gives(
        BARBARIAN,
        "magic_item_ring_of_resistance",
        { damageType: "fire" },
      );
      const othersWand = await gives(CASTER, "magic_item_wand_of_fireballs");
      const refuses = async (item: Given, message: string) => {
        const before = await items.sheet(BARBARIAN);
        const { refused, text } = await items.triesToAttune(BARBARIAN, item);
        expect(refused, text).toBe(true);
        expect(text).toContain(message);
        expect(await items.sheet(BARBARIAN)).toEqual(before);
      };

      await items.attunes(BARBARIAN, ring);
      await refuses(secondRing, "is another copy of an item");
      await refuses(othersWand, "is not owned");
      await refuses(resistance, "doesn't require Attunement");
      await items.attunes(BARBARIAN, gauntlets);
      await items.attunes(BARBARIAN, bracers);
      await refuses(cloak, "3 magic items at most, not 4");
    });
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);

test.each(SURFACES)(
  "%s: a staff heals with its charges",
  async (surface) => {
    await Table.open(surface, async (table) => {
      await cleric(table);
      const items = betweenBattles(surface, table);
      await fights(table, CLERIC, OGRE);
      const castsWithout = (await table.acts()).filter(casts("Cure Wounds"));
      expect(castsWithout).toEqual([]);
      await ends(table);
      const staff = await items.gives(CLERIC, {
        kind: "itemInstance",
        unitId: "magic_item_staff_of_healing",
      });
      await items.attunes(CLERIC, staff);
      await items.equips(CLERIC, {
        shield: null,
        weapon: null,
        heldItem: { instanceId: instanceIdOf(staff), hand: "right" },
      });
      await fights(table, OGRE, CLERIC);
      const struck = await attacks(
        table,
        "Greatclub",
        attacksFrom(CLERIC, 5),
        hits,
      );
      await table.endTurn();
      const healed = await table.act(casts("Cure Wounds"), [
        castsAt(CLERIC),
        rollsSpellDamage(1, 1),
      ]);
      // Two 1s on 2d8, and 2 for Wisdom.
      expect(hitPointsOf(healed, CLERIC)).toBe(
        CLERIC_HIT_POINTS - OGRE_DAMAGE + 4,
      );
      table.shows({
        unitId: "magic_item_staff_of_healing",
        place: "battle",
        profileIds: [CHARGE_CASTING],
        withRecord: {
          cureWoundsHealing:
            Number(hitPointsOf(healed, CLERIC)) -
            Number(hitPointsOf(struck, CLERIC)),
        },
        withoutRecord: { cureWounds: castsWithout },
      });
      await ends(table);
      expect(await items.owned(CLERIC)).toContainEqual(
        expect.objectContaining({
          instanceId: instanceIdOf(staff),
          remaining: 9,
        }),
      );
    });
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);

test.each(SURFACES)(
  "%s: a potion heals once and is gone",
  async (surface) => {
    await Table.open(surface, async (table) => {
      await party(table);
      const items = betweenBattles(surface, table);
      const potion = await items.gives(BARBARIAN, {
        kind: "itemInstance",
        unitId: "potion_of_healing",
      });
      await items.equips(BARBARIAN, {
        shield: null,
        heldItem: { instanceId: instanceIdOf(potion), hand: "left" },
      });
      await fights(table, OGRE, BARBARIAN);
      await attacks(table, "Greatclub", attacksFrom(BARBARIAN, 5), hits);
      await table.endTurn();
      // Two 2s on 2d4 + 2.
      const healed = await table.act(casts("Use Held Potion"), [
        drinks,
        rollsSpellDamage(2, 2),
      ]);
      expect(hitPointsOf(healed, BARBARIAN)).toBe(
        BARBARIAN_HIT_POINTS - OGRE_DAMAGE + 6,
      );
      await ends(table);
      expect(await items.owned(BARBARIAN)).not.toContainEqual(
        expect.objectContaining({ instanceId: instanceIdOf(potion) }),
      );
    });
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);

test.each(SURFACES)(
  "%s: a ring protects its wearer until the Attunement ends",
  async (surface) => {
    await Table.open(surface, async (table) => {
      await party(table);
      const items = betweenBattles(surface, table);
      const ring = await items.gives(BARBARIAN, {
        kind: "itemInstance",
        unitId: "magic_item_ring_of_protection",
      });
      await items.attunes(BARBARIAN, ring);
      await items.equips(BARBARIAN, {
        shield: null,
        wornItems: [instanceIdOf(ring)],
      });
      const ogreRollsTheArmorClass = () =>
        table.act(
          ({ summary }) => summary.includes("with Greatclub"),
          [
            attacksFrom(BARBARIAN, 5),
            rolls(BARBARIAN_ARMOR_CLASS),
            ifAsked(rollsTwos),
          ],
        );
      await fights(table, OGRE, BARBARIAN);
      const withRing = hitPointsOf(await ogreRollsTheArmorClass(), BARBARIAN);
      expect(withRing).toBe(BARBARIAN_HIT_POINTS);
      await ends(table);

      await items.endsAttunement(BARBARIAN, ring);
      await fights(table, OGRE, BARBARIAN);
      const without = hitPointsOf(await ogreRollsTheArmorClass(), BARBARIAN);
      expect(without).toBe(BARBARIAN_HIT_POINTS - OGRE_DAMAGE);
      table.shows({
        unitId: "magic_item_ring_of_protection",
        place: "battle",
        profileIds: ["magic-item.worn-armor-class-bonus"],
        withRecord: { hitPoints: withRing },
        withoutRecord: { hitPoints: without },
      });
      await ends(table);
    });
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);

test.each(SURFACES)(
  "%s: a +1 weapon, +1 armor and a +1 Shield add their bonuses",
  async (surface) => {
    await Table.open(surface, async (table) => {
      await paladin(table);
      const items = betweenBattles(surface, table);
      const givesPlusOne = async (kind: string, unit: string) =>
        itemIdOf(
          await items.gives(PALADIN, {
            kind: "catalogItem",
            unitId: unit,
            magicVariantId: `magic_item_${kind}_plus_1`,
          }),
        );
      const plain = {
        weapon: "main:weapon_longsword",
        armor: "armor:armor_chain_mail",
        shield: "shield:equipment_shield",
      };
      const magic = {
        weapon: await givesPlusOne("weapon", "weapon_longsword"),
        armor: await givesPlusOne("armor", "armor_chain_mail"),
        shield: await givesPlusOne("shield", "equipment_shield"),
      };
      /**
       * The attack bonus of the Longsword and what its hit deals to the Ogre,
       * and what the Ogre's attack of this total deals.
       */
      const fightsWith = async (
        { weapon, armor, shield }: typeof plain,
        total: number,
      ) => {
        await items.equips(PALADIN, {
          weapon: { itemId: weapon, grip: "one_handed" },
          armor,
          shield,
        });
        await fights(table, PALADIN, OGRE);
        const questions: Json[] = [];
        const struck = await attacks(
          table,
          "Longsword",
          noting(questions),
          attacksFrom(OGRE, 5),
          hits,
        );
        await table.endTurn();
        const answered = await attacks(
          table,
          "Greatclub",
          attacksFrom(PALADIN, 5),
          rolls(total),
        );
        const { attackBonus } = Schema.decodeUnknownSync(
          Schema.Struct({ attackBonus: Schema.Number }),
        )(questions.find(({ kind }) => kind === "attackRoll"));
        return {
          attackBonus,
          dealt: OGRE_HIT_POINTS - Number(hitPointsOf(struck, OGRE)),
          taken:
            Number(hitPointsOf(struck, PALADIN)) -
            Number(hitPointsOf(answered, PALADIN)),
        };
      };
      const plainArmorClass = PLAIN_CHAIN_MAIL_AND_SHIELD;
      const withPlain = await fightsWith(plain, plainArmorClass);
      // +3 for Strength and +2 for proficiency; a 2 on the 1d8, and 3.
      const { attackBonus } = withPlain;
      expect(withPlain).toEqual({
        attackBonus: 5,
        dealt: 5,
        taken: OGRE_DAMAGE,
      });
      await ends(table);
      for (const [kind, played] of [
        ["weapon", { attackBonus: attackBonus + 1, dealt: 6, taken: 0 }],
        ["armor", { attackBonus, dealt: 5, taken: 0 }],
        ["shield", { attackBonus, dealt: 5, taken: 0 }],
      ] as const) {
        const withMagic = await fightsWith(
          { ...plain, [kind]: magic[kind] },
          kind === "weapon" ? plainArmorClass - 1 : plainArmorClass,
        );
        expect(withMagic).toEqual(played);
        const shown = ({ attackBonus, dealt, taken }: typeof withMagic) =>
          kind === "weapon" ? { attackBonus, dealt } : { taken };
        table.shows({
          unitId: `magic_item_${kind}_1_2_or_3`,
          place: "battle",
          withRecord: shown(withMagic),
          withoutRecord: shown(withPlain),
        });
        await ends(table);
      }
      // The armor's bonus and the Shield's add up.
      expect(await fightsWith(magic, plainArmorClass + 1)).toEqual({
        attackBonus: attackBonus + 1,
        dealt: 6,
        taken: 0,
      });
      await ends(table);
    });
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);

playsGoOnRecord(import.meta.filename);
