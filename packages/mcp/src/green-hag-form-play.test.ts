import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { Result } from "effect";
import { expect, it } from "vitest";
import {
  acceptancePlaySessionId,
  callTool,
  retainAcceptancePlaySessionAccess,
  statBlockCombatant,
} from "../test-support/mcp-acceptance-scenarios.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import { decodePrincipalId } from "./play-session-access.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";
import { openSqlitePlaySessionRepository } from "./recoverable-play-session.ts";
import type { McpToolSurface } from "./mcp-tool-surface.ts";

function offeredActs(payload: Record<string, unknown>) {
  const envelope = payload.envelope;
  if (typeof envelope !== "object" || envelope === null)
    throw new Error("Expected envelope");
  const frontier: unknown = Reflect.get(envelope, "frontier");
  if (typeof frontier !== "object" || frontier === null)
    throw new Error("Expected frontier");
  const acts: unknown = Reflect.get(frontier, "acts");
  if (!Array.isArray(acts)) throw new Error("Expected acts");
  return acts.filter(
    (act): act is Record<string, unknown> =>
      typeof act === "object" && act !== null,
  );
}

async function connected(databasePath: string, toolSurface: McpToolSurface) {
  const services = createMcpApplicationServices();
  const repository = Result.getOrThrow(
    openSqlitePlaySessionRepository(databasePath, services),
  );
  const host = createDndMcpProtocolServer(services, undefined, {
    toolSurface,
    playSessionRepository: repository,
    requestIdentity: {
      tag: "authenticated",
      principalId: Result.getOrThrow(
        decodePrincipalId("principal:green-hag-play"),
      ),
    },
  });
  const client = new Client({ name: "green-hag-play", version: "1" });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  await host.server.connect(serverTransport);
  await client.connect(clientTransport);
  return {
    client,
    close: async () => {
      await Promise.allSettled([client.close(), host.server.close()]);
      repository.close();
    },
  };
}

it.each(["regular", "chatgpt"] as const)(
  "%s offers readable Green Hag forms after a persisted server restart",
  async (surface) => {
    const directory = await mkdtemp(join(tmpdir(), "green-hag-form-play-"));
    const database = join(directory, "sessions.sqlite");
    let connection = await connected(database, surface);
    try {
      const started = await callTool(connection.client, "start_battle", {
        battleId: "battle:green-hag-forms",
        initiativeMode: "direct",
        companionAdmissions: [],
        initialCombatants: [
          statBlockCombatant("hag", "stat_block_green_hag", 20, []),
        ],
      });
      const sessionId = await acceptancePlaySessionId(connection.client);
      const before = offeredActs(started).filter((act) =>
        String(act.label).includes("Dancing Lights"),
      );
      await connection.close();
      connection = await connected(database, surface);
      retainAcceptancePlaySessionAccess(connection.client, {
        playSessionId: sessionId,
      });
      const reopened = await callTool(
        connection.client,
        "read_battle_state",
        {},
      );
      const after = offeredActs(reopened).filter((act) =>
        String(act.label).includes("Dancing Lights"),
      );
      const pairs = (acts: typeof after) =>
        acts.map((act) => [act.label, act.summary]);
      console.log(
        JSON.stringify({
          surface,
          before: pairs(before),
          after: pairs(after),
          fullAfter: pairs(offeredActs(reopened)),
        }),
      );
      await callTool(connection.client, "end_battle", {});
      expect(pairs(after)).toEqual(pairs(before));
      expect(after).toHaveLength(2);
      expect(after.map((act) => act.label).sort()).toEqual([
        "Dancing Lights (combined Medium form)",
        "Dancing Lights (separate lights)",
      ]);
      expect(
        new Set(pairs(after).map((pair) => JSON.stringify(pair))).size,
      ).toBe(2);
    } finally {
      await connection.close();
      await rm(directory, { recursive: true, force: true });
    }
  },
);
