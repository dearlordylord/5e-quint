// A Dwarf and a Goliath created with the creation tools and played to the end
// of a battle, volunteering nothing that no tool asks for.
import { describe, expect, it } from "vitest";
import { unitHoleId } from "../test-support/creation-hole-ids.ts";
import {
  attackRollFill,
  attackTargetFill,
  createAndFinalizeBarbarianOne,
  get,
  jsonObjectArrayAt,
  type JsonObject,
} from "../test-support/mcp-acceptance-scenarios.ts";
import { SURFACES } from "./battle-surface-client.test-support.ts";
import {
  characterIdOf,
  tableOn,
} from "./created-character-table.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const DWARF_DRAFT = "draft:played-dwarf";
const GOLIATH_DRAFT = "draft:played-goliath";
const ANCESTRY_HOLE = unitHoleId(
  "species_goliath_giant_ancestry",
  "giant_ancestry",
);
const STONECUNNING =
  "Gain Tremorsense with a range of 60 feet for 10 minutes, while on or touching stone. It isn't sight, and no question in a Battle uses it yet: the table judges which creatures touching the same surface it pinpoints.";

type PlayedTable = Awaited<ReturnType<typeof tableOn>>;

/** The character, whose turn is first, against a Rat. */
const startBattle = (table: PlayedTable, draftId: string) =>
  table.accepted("start_battle", {
    battleId: "battle:played-species",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId: characterIdOf(draftId),
        combatantId: "hero",
        initiative: 20,
        ammunitionStocks: [],
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_rat",
        combatantId: "rat",
        initiative: 10,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });

const summaries = async (table: PlayedTable) =>
  jsonObjectArrayAt(
    await table.accepted("discover_battle_acts", {}),
    "operation.result.envelope.frontier.acts",
  ).map(({ summary }) => String(summary));

/** The hero misses the Rat with its weapon, and both end their turns. */
async function playsARound(table: PlayedTable) {
  const attack = await table.openAct("Take the Attack action with Longsword.");
  await attack.answer(attackTargetFill(attack.subject, "rat"));
  const missed = await attack.answer(attackRollFill(5, 2));
  expect(get(missed, "operation.result.result.tag")).toBe("resolved");
  await table.endTurn("hero");
  await table.endTurn("rat");
}

const sheetOf = async (
  table: PlayedTable,
  draftId: string,
): Promise<JsonObject> => {
  const inspected = await table.accepted("inspect_character_session", {
    characterId: characterIdOf(draftId),
  });
  return get(
    inspected,
    "operation.result.detail.sheetProjection",
  ) as JsonObject;
};

const stonecunningUses = async (table: PlayedTable) =>
  jsonObjectArrayAt(await sheetOf(table, DWARF_DRAFT), "resources").find(
    ({ unitId }) => unitId === "species_dwarf_stonecunning",
  );

describe.each(SURFACES)("on the %s surface", (surface) => {
  // character-origins.md (Goliath): "Giant Ancestry. [...] Choose one of the
  // following benefits".
  it("a Goliath's player learns at the choice and on the sheet what of a benefit no battle runs", async () => {
    const table = await tableOn(surface);
    try {
      await table.accepted("create_character_draft", { draftId: "draft:asks" });
      await table.accepted("apply_character_creation_choices", {
        draftId: "draft:asks",
        expectedRevision: 0,
        fills: [
          {
            kind: "choice",
            holeId: "cc:draft:draft.species",
            optionIds: ["species_goliath"],
          },
        ],
      });
      const asked = jsonObjectArrayAt(
        await table.accepted("get_character_creation_choices", {
          draftId: "draft:asks",
        }),
        "operation.result.creationInputs",
      ).find(({ holeId }) => holeId === ANCESTRY_HOLE);
      expect(asked?.instructions).toContain(
        "Tell the player before the choice that no Battle runs any benefit on a hit with a spell attack or on an object, nor Stone's Endurance on other damage (a character's spell attack included), nor Storm's Thunder on damage for which the Battle offers no Reaction, such as an area that stays or damage at the start or end of a turn: the table applies those and counts their uses.",
      );

      await createAndFinalizeBarbarianOne(
        table.client,
        GOLIATH_DRAFT,
        "species_goliath",
        { [ANCESTRY_HOLE]: ["fires_burn"] },
      );
      const sheet = await sheetOf(table, GOLIATH_DRAFT);
      expect(sheet.benefitsLeftToTable).toEqual([
        {
          unitId: "species_goliath_giant_ancestry",
          name: "Giant Ancestry",
          benefit: "Fire's Burn",
          instruction:
            "A Battle offers this benefit on the character's hits on a creature with a weapon, an Unarmed Strike or True Strike, and counts those uses. The table applies it on a hit with any other spell attack or on an object, and counts those uses with the Battle's: together as many as the character's Proficiency Bonus, all of them back after a Long Rest.",
        },
      ]);
      await createAndFinalizeBarbarianOne(
        table.client,
        DWARF_DRAFT,
        "species_dwarf",
      );
      const { benefitsLeftToTable = [] } = await sheetOf(table, DWARF_DRAFT);
      table.plays.shows({
        unitId: "species_goliath_giant_ancestry",
        place: "sheet",
        profileIds: ["character-creation.species-ancestry-benefit-choice"],
        withRecord: sheet.benefitsLeftToTable,
        withoutRecord: benefitsLeftToTable,
      });
      // Only a battle spends a use of Fire's Burn.
      expect(
        jsonObjectArrayAt(sheet, "resources").map(({ unitId }) => unitId),
      ).toEqual(["barbarian_rage", "species_goliath_giant_ancestry"]);
      const refused = await table.spendLimitedUse(
        GOLIATH_DRAFT,
        "species_goliath_giant_ancestry",
      );
      expect(refused.isError).toBe(true);
      expect(get(refused.payload, "operation.result.details.message")).toBe(
        "Giant Ancestry is used in a battle, when the character hits with an attack roll: the Character Sheet can't spend its uses outside one.",
      );

      await startBattle(table, GOLIATH_DRAFT);
      expect((await summaries(table)).join()).not.toMatch(/Ancestry|Jaunt/);
      await playsARound(table);
      await table.accepted("end_battle", {});
    } finally {
      await table.close();
    }
  });

  // character-origins.md (Dwarf, Stonecunning): "As a Bonus Action, you gain
  // Tremorsense with a range of 60 feet for 10 minutes. [...] You can use this
  // Bonus Action a number of times equal to your Proficiency Bonus".
  it("a Dwarf uses Stonecunning outside a battle and in one that ends while it runs", async () => {
    const table = await tableOn(surface);
    try {
      await createAndFinalizeBarbarianOne(
        table.client,
        DWARF_DRAFT,
        "species_dwarf",
      );
      expect(await sheetOf(table, DWARF_DRAFT)).not.toHaveProperty(
        "benefitsLeftToTable",
      );
      const unspent = await stonecunningUses(table);
      const scouted = await table.spendLimitedUse(
        DWARF_DRAFT,
        "species_dwarf_stonecunning",
      );
      expect(scouted.isError).toBe(false);
      table.plays.shows({
        unitId: "species_dwarf_stonecunning",
        place: "sheet",
        withRecord: await stonecunningUses(table),
        withoutRecord: unspent,
      });

      await startBattle(table, DWARF_DRAFT);
      expect(await summaries(table)).toContain(STONECUNNING);
      await table.takeAct(STONECUNNING);
      await playsARound(table);
      // Both uses are gone, one on the sheet and one here.
      expect(await summaries(table)).not.toContain(STONECUNNING);
      const ended = await table.accepted("end_battle", {});
      expect(get(ended, "operation.result.leftToTable.effects")).toMatchObject([
        { name: "Stonecunning", timeLeft: "9 minutes 9 rounds" },
      ]);
      expect(
        jsonObjectArrayAt(await sheetOf(table, DWARF_DRAFT), "resources"),
      ).toContainEqual({
        tag: "useCountResource",
        unitId: "species_dwarf_stonecunning",
        count: 2,
        expended: 2,
      });
    } finally {
      await table.close();
    }
  });

  it("no tool offers the fact about stone, which no answer turns on", async () => {
    const table = await tableOn(surface);
    try {
      const { tools } = await table.client.listTools();
      expect(tools.length).toBeGreaterThan(0);
      expect(JSON.stringify(tools)).not.toMatch(/touchingStone/i);
    } finally {
      await table.close();
    }
  });
});

playsGoOnRecord(import.meta.filename);
