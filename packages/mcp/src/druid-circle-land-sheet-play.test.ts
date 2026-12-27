// RAW: .references/srd-5.2.1/classes.md:4412, "Level 3: Circle of the Land
// Spells": "Whenever you finish a Long Rest, choose one type of land: arid,
// polar, temperate, or tropical. Consult the table below that corresponds to the
// chosen type; you have the spells listed for your Druid level and lower
// prepared." Arid at level 3: Blur, Burning Hands, Fire Bolt. Temperate at
// level 3: Misty Step, Shocking Grasp, Sleep.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { characterDraftId } from "@dnd/character-creation-runtime";
import { ELAPSED_TIME_TICKS_PER_HOUR } from "@dnd/shared/elapsed-time";
import { describe, expect, it } from "vitest";
import { unitHoleId } from "../test-support/creation-hole-ids.ts";
import {
  acceptancePlaySessionId,
  fillCreationIteratively,
  get,
  isJsonObject,
  jsonObjectArrayAt,
  type JsonObject,
} from "../test-support/mcp-acceptance-scenarios.ts";
import {
  SURFACES,
  type Surface,
} from "./battle-surface-client.test-support.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";
import { characterIdFromDraftId } from "./session-store.ts";

const DRUID_DRAFT = "draft:land-druid";
const DRUID = String(characterIdFromDraftId(characterDraftId(DRUID_DRAFT)));
const KNOWN_FORMS = [
  "stat_block_rat",
  "stat_block_riding_horse",
  "stat_block_spider",
  "stat_block_wolf",
];

type Reply = { readonly isError: boolean; readonly payload: JsonObject };

/** A Play Session on one MCP tool surface, played one tool call at a time. */
async function tableOn(surface: Surface) {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const host = createDndMcpProtocolServer(
    createMcpApplicationServices(),
    undefined,
    { toolSurface: surface, requestIdentity: { tag: "localProcess" } },
  );
  const client = new Client({ name: "druid-circle-land", version: "0.1.0" });
  await host.server.connect(serverTransport);
  await client.connect(clientTransport);
  const playSessionId = await acceptancePlaySessionId(client);

  const send = async (name: string, args: JsonObject): Promise<Reply> => {
    const response = await client.callTool({
      name,
      arguments: { playSessionId, ...args },
    });
    const [content] = Array.isArray(response.content) ? response.content : [];
    const payload: unknown =
      isJsonObject(content) && typeof content.text === "string"
        ? JSON.parse(content.text)
        : undefined;
    if (!isJsonObject(payload)) throw new Error(`${name}: no payload.`);
    return { isError: response.isError === true, payload };
  };
  const accepted = async (name: string, args: JsonObject) => {
    const reply = await send(name, args);
    expect(reply.isError, JSON.stringify(reply.payload)).toBe(false);
    return reply.payload;
  };

  return {
    client,
    send,
    accepted,
    /** What inspect_character_session says of the Druid's sheet. */
    sheet: async () =>
      get(
        await accepted("inspect_character_session", { characterId: DRUID }),
        "operation.result.detail.sheetProjection",
      ),
    longRest: (druidCircleLandChoice: string) =>
      send(
        surface === "chatgpt"
          ? "complete_long_rest"
          : "apply_character_session_operation",
        {
          characterId: DRUID,
          operation: {
            kind: "completeLongRest",
            timing: { tag: "noPriorLongRest" },
            restedTicks: ELAPSED_TIME_TICKS_PER_HOUR * 8,
            druidCircleLandChoice,
          },
        },
      ),
    close: () => Promise.allSettled([client.close(), host.server.close()]),
  };
}

type Table = Awaited<ReturnType<typeof tableOn>>;

/** A Circle of the Land Druid 3, made through the creation tools. */
async function createDruid(table: Table) {
  await fillCreationIteratively(table.client, DRUID_DRAFT, {
    classPath: ["class_druid", "class_druid", "class_druid"],
    abilityScores: { str: 8, dex: 14, con: 13, int: 10, wis: 15, cha: 12 },
    unsupportedHoleMessage: "Unsupported Druid 3 creation hole kind",
    optionIdsForReturnedHole: (holeId) =>
      ({
        "cc:draft:draft.background": ["background_soldier"],
        "cc:draft:draft.species": ["species_human"],
        "cc:draft:draft.languages": ["Dwarvish", "Goblin"],
        "cc:draft:draft.alignment": ["neutral_good"],
        [unitHoleId("class_druid", "class_equipment_choice")]: ["option_a"],
        [unitHoleId("background_soldier", "background_equipment_choice")]: [
          "option_a",
        ],
        [unitHoleId("class_druid", "equipment_purchase")]: ["weapon_dagger"],
      })[holeId],
  });
  // The build is complete; the tools ask for the land and the forms.
  const asked = await table.send("finalize_character", {
    draftId: DRUID_DRAFT,
  });
  expect(asked.isError).toBe(true);
  expect(
    get(
      asked.payload,
      "operation.result.details.finalizationInput.requiredArguments",
    ),
  ).toEqual(["druidCircleLand", "druidWildShapeKnownFormStatBlockIds"]);
  await table.accepted("finalize_character", {
    draftId: DRUID_DRAFT,
    druidCircleLand: { land: "arid" },
    druidWildShapeKnownFormStatBlockIds: KNOWN_FORMS,
  });
}

const battleSupport = (sheet: unknown) =>
  isJsonObject(sheet)
    ? jsonObjectArrayAt(sheet, "classSpellBattleSupport")
    : [];
const supportedSpellIds = (sheet: unknown) =>
  battleSupport(sheet).map(({ spellId }) => spellId);
/** Each spell's entry in classSpellBattleSupport: all three run in battle. */
const castInBattle = (spellIds: readonly string[]) =>
  expect.arrayContaining(
    spellIds.map((spellId) => ({
      spellId,
      tag: "admitted",
      nextStep: "discoverBattleActs",
    })),
  );

describe.each(SURFACES)("A Druid's land on the %s surface", (surface) => {
  it("the sheet names the land and its Circle Spells, and both change with the land on a Long Rest", async () => {
    const table = await tableOn(surface);
    try {
      await createDruid(table);

      const arid = await table.sheet();
      expect(get(arid, "druidCircleLand")).toEqual({
        land: "arid",
        spellIds: ["blur", "burning_hands", "fire_bolt"],
      });
      expect(battleSupport(arid)).toEqual(
        castInBattle(["blur", "burning_hands", "fire_bolt"]),
      );

      // A land that isn't one of the four is refused, and the sheet keeps
      // its land.
      const wrong = await table.longRest("volcanic");
      expect(wrong.isError).toBe(true);
      expect(get(wrong.payload, "operation.result.details.message")).toContain(
        '["druidCircleLandChoice"]',
      );
      expect(get(await table.sheet(), "druidCircleLand.land")).toBe("arid");

      expect((await table.longRest("temperate")).isError).toBe(false);
      const temperate = await table.sheet();
      expect(get(temperate, "druidCircleLand")).toEqual({
        land: "temperate",
        spellIds: ["misty_step", "shocking_grasp", "sleep"],
      });
      expect(battleSupport(temperate)).toEqual(
        castInBattle(["misty_step", "shocking_grasp", "sleep"]),
      );
      expect(supportedSpellIds(temperate)).not.toContain("blur");
    } finally {
      await table.close();
    }
  }, 120_000);
});
