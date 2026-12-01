import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import {
  assertSrd521Unit,
  buildUnitCatalog,
  defineSrdUnitCollection,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, test } from "vitest";

import {
  verifyLevelFiveWizardFireballBattleHandoff,
  verifyLevelFiveWizardFireballSheetScenario,
  verifyLevelFiveWizardVampiricTouchBattleHandoff,
} from "../test-support/mcp-acceptance-scenarios.ts";
import vampiricTouchInput from "../../surface/content/vampiric_touch.json";
import { createMcpApplicationServices } from "./composition-root.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";

describe("MCP level 5 Wizard spell scenarios", () => {
  test("creates a Wizard 5 Fireball character and verifies the sheet projection", async () => {
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const { server } = createDndMcpProtocolServer();
    const client = new Client({
      name: "dnd-level-five-sheet-client",
      version: "0.1.0",
    });

    try {
      await server.connect(serverTransport);
      await client.connect(clientTransport);

      await verifyLevelFiveWizardFireballSheetScenario(client);
    } finally {
      await Promise.allSettled([client.close(), server.close()]);
    }
  }, 30_000);

  test("starts battle from the Wizard 5 sheet and resolves Fireball", async () => {
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const { server } = createDndMcpProtocolServer();
    const client = new Client({
      name: "dnd-level-five-battle-client",
      version: "0.1.0",
    });

    try {
      await server.connect(serverTransport);
      await client.connect(clientTransport);

      await verifyLevelFiveWizardFireballBattleHandoff(client);
    } finally {
      await Promise.allSettled([client.close(), server.close()]);
    }
  }, 30_000);

  test("Wizard 5 Vampiric Touch linked healing", async () => {
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const catalog = buildUnitCatalog({
      collections: [
        defineSrdUnitCollection({
          units: [
            ...srdUnitCollection.units,
            assertSrd521Unit(decodeUnitRecordSync(vampiricTouchInput)),
          ],
        }),
      ],
    });
    if (catalog.tag !== "ok") {
      throw new Error("Expected a valid Vampiric Touch test catalog.");
    }
    const { server } = createDndMcpProtocolServer({
      ...createMcpApplicationServices(),
      unitLibrary: catalog.catalog,
    });
    const client = new Client({
      name: "dnd-vampiric-touch-client",
      version: "0.1.0",
    });
    try {
      await server.connect(serverTransport);
      await client.connect(clientTransport);
      await verifyLevelFiveWizardVampiricTouchBattleHandoff(client);
    } finally {
      await Promise.allSettled([client.close(), server.close()]);
    }
  }, 30_000);
});
