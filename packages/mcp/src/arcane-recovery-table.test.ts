// A table that plays a Wizard's Arcane Recovery through the MCP tools: from the
// spell that spends a Spell Slot to the rest that gives the feature back.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { ELAPSED_TIME_TICKS_PER_HOUR } from "@dnd/shared/elapsed-time";
import { Schema } from "effect";
import { expect, test } from "vitest";
import {
  callTool,
  createAndFinalizeElfWizardTwo,
  expectToolError,
  playSessionId,
  testCharacterId,
  type JsonObject,
} from "../test-support/mcp-acceptance-scenarios.ts";
import { callForJson, openAct } from "./battle-surface-client.test-support.ts";
import { MCP_TOOL_SURFACES, type McpToolSurface } from "./mcp-tool-surface.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";

const DRAFT = "draft:arcane-recovery";
const WIZARD = testCharacterId(DRAFT);

const RecoverySchema = Schema.Struct({
  tag: Schema.Literal("resourceRecovery"),
  unitId: Schema.String,
  count: Schema.Number,
  expended: Schema.Number,
});
const CharactersSchema = Schema.Struct({
  characters: Schema.Tuple([
    Schema.Struct({
      spellSlots: Schema.Array(
        Schema.Struct({ spellLevel: Schema.Number, expended: Schema.Number }),
      ),
      resources: Schema.Tuple([RecoverySchema]),
    }),
  ]),
});
const SpatialFactRequestSchema = Schema.Struct({
  casterId: Schema.String,
  sourceProcedureRef: Schema.String,
});

async function sheet(client: Client) {
  const {
    characters: [
      {
        spellSlots,
        resources: [recovery],
      },
    ],
  } = Schema.decodeUnknownSync(CharactersSchema)(
    await callTool(client, "list_characters", {}),
  );
  return { spellSlots, recovery };
}

/** Casts Magic Missile in a battle, from its offer to the battle's end. */
async function castMagicMissileInBattle(
  client: Client,
  surface: McpToolSurface,
) {
  await callTool(client, "start_battle", {
    battleId: "arcane-recovery",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId: WIZARD,
        combatantId: "wizard",
        initiative: 20,
      },
      {
        kind: "statBlock",
        ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
        statBlockId: "stat_block_skeleton",
        combatantId: "skeleton",
        initiative: 10,
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  const session = { playSessionId: await playSessionId(client) };
  const cast = await openAct(
    surface,
    (name, args) => callForJson(client, name, { ...session, ...args }),
    "Magic Missile",
  );
  const { casterId, sourceProcedureRef } = Schema.decodeUnknownSync(
    SpatialFactRequestSchema,
  )(cast.question("spellTargetAllocation").spellTargetSpatialFactRequest);
  const targetId = "skeleton";
  await cast.answer(
    "spellTargetAllocation",
    { allocations: [{ targetId, count: 3 }] },
    [{ kind: "spellTarget", casterId, sourceProcedureRef, targetId }],
  );
  const { tag } = await cast.answer("rolledDice", [{ results: [1, 1, 1] }]);
  expect(tag).toBe("resolved");
  await callTool(client, "end_battle", {});
}

function rest(surface: McpToolSurface, operation: JsonObject) {
  const tool = {
    regular: "apply_character_session_operation",
    chatgpt:
      operation.kind === "completeLongRest"
        ? "complete_long_rest"
        : "complete_short_rest",
  }[surface];
  return [tool, { characterId: WIZARD, operation }] as const;
}

test.each(MCP_TOOL_SURFACES)(
  "a Wizard uses Arcane Recovery once until a Long Rest on the %s surface",
  async (surface) => {
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const host = createDndMcpProtocolServer(undefined, undefined, {
      requestIdentity: { tag: "localProcess" },
      toolSurface: surface,
    });
    const client = new Client({ name: "arcane-recovery", version: "0.1.0" });
    await host.server.connect(serverTransport);
    await client.connect(clientTransport);
    try {
      await createAndFinalizeElfWizardTwo(client, DRAFT);
      const available = {
        tag: "resourceRecovery",
        unitId: "wizard_arcane_recovery",
        count: 1,
        expended: 0,
      };
      expect((await sheet(client)).recovery).toEqual(available);

      await castMagicMissileInBattle(client, surface);
      const afterBattle = await sheet(client);
      expect(afterBattle).toEqual({
        spellSlots: [{ spellLevel: 1, expended: 1 }],
        recovery: available,
      });

      const shortRest = {
        kind: "completeShortRest",
        restedTicks: ELAPSED_TIME_TICKS_PER_HOUR,
      };
      const recover = {
        ...shortRest,
        spellSlotRecoveries: [
          {
            featureUnitId: afterBattle.recovery.unitId,
            refundSpellSlots: [{ spellLevel: 1, count: 1 }],
          },
        ],
      };
      await callTool(client, ...rest(surface, recover));
      const spent = {
        spellSlots: [{ spellLevel: 1, expended: 0 }],
        recovery: { ...available, expended: 1 },
      };
      expect(await sheet(client)).toEqual(spent);

      const refused = await expectToolError(client, ...rest(surface, recover));
      expect(JSON.stringify(refused)).toContain(
        "cannot be used again until a Long Rest",
      );
      await callTool(client, ...rest(surface, shortRest));
      expect(await sheet(client)).toEqual(spent);

      await callTool(
        client,
        ...rest(surface, {
          kind: "completeLongRest",
          timing: { tag: "noPriorLongRest" },
          restedTicks: ELAPSED_TIME_TICKS_PER_HOUR * 8,
        }),
      );
      expect((await sheet(client)).recovery).toEqual(available);
    } finally {
      await client.close();
      await host.server.close();
    }
  },
  60_000,
);
