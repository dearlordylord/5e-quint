import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { Result } from "effect";
import { describe, test } from "vitest";

import { verifyFighterChampionLevelProgression } from "../test-support/fighter-champion-progression.ts";
import {
  verifyLevelTenFighterChampionBattleHandoff,
  verifyLevelTenFighterChampionSheetScenario,
  verifyLevelTenWizardCreationAvailability,
} from "../test-support/mcp-acceptance-scenarios.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import { decodePrincipalId } from "./play-session-access.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";
import { openSqlitePlaySessionRepository } from "./recoverable-play-session.ts";

describe("MCP level 10 Fighter Champion scenario", () => {
  test("create-level-ten-fighter-champion-and-battle-handoff", async () => {
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const { server } = createDndMcpProtocolServer();
    const client = new Client({
      name: "dnd-level-ten-sheet-client",
      version: "0.1.0",
    });

    try {
      await server.connect(serverTransport);
      await client.connect(clientTransport);

      await verifyLevelTenFighterChampionSheetScenario(client);
    } finally {
      await Promise.allSettled([client.close(), server.close()]);
    }
  }, 30_000);

  test("starts battle from the Fighter 10 Champion sheet and discovers returned acts", async () => {
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const { server } = createDndMcpProtocolServer();
    const client = new Client({
      name: "dnd-level-ten-battle-client",
      version: "0.1.0",
    });

    try {
      await server.connect(serverTransport);
      await client.connect(clientTransport);

      await verifyLevelTenFighterChampionBattleHandoff(client);
    } finally {
      await Promise.allSettled([client.close(), server.close()]);
    }
  }, 30_000);

  test("advances a Fighter Champion 8 to 9 and 10 across a restored Play Session", async () => {
    const directory = await mkdtemp(join(tmpdir(), "dnd-fighter-champion-"));
    try {
      await verifyFighterChampionLevelProgression(() =>
        connectToSavedPlaySessions(join(directory, "play-sessions.sqlite")),
      );
    } finally {
      await rm(directory, { force: true, recursive: true });
    }
  }, 120_000);
});

describe("MCP level 10 Wizard availability", () => {
  test("the ordinary server accepts creating a Wizard at level 10", async () => {
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const { server } = createDndMcpProtocolServer();
    const client = new Client({
      name: "dnd-level-ten-wizard-client",
      version: "0.1.0",
    });

    try {
      await server.connect(serverTransport);
      await client.connect(clientTransport);

      await verifyLevelTenWizardCreationAvailability(client);
    } finally {
      await Promise.allSettled([client.close(), server.close()]);
    }
  }, 30_000);
});

async function connectToSavedPlaySessions(databasePath: string) {
  const services = createMcpApplicationServices();
  const repository = openSqlitePlaySessionRepository(databasePath, services);
  if (Result.isFailure(repository)) throw new Error(repository.failure.message);
  const principal = decodePrincipalId("principal:fighter-champion-scenario");
  if (Result.isFailure(principal)) throw new Error(principal.failure);
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const { server } = createDndMcpProtocolServer(services, undefined, {
    playSessionRepository: repository.success,
    requestIdentity: { tag: "authenticated", principalId: principal.success },
  });
  const client = new Client({
    name: "dnd-fighter-champion-client",
    version: "0.1.0",
  });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  return {
    client,
    close: async () => {
      await Promise.allSettled([client.close(), server.close()]);
      repository.success.close();
    },
  };
}
