// A client of an MCP server in another process, which opens the saved games.
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import type { Surface } from "./surface-connection.test-support.ts";

export async function connectSavedTableProcess(
  surface: Surface,
  databasePath: string,
): Promise<Client> {
  const client = new Client({ name: "saved-table", version: "0.1.0" });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [
        "--import",
        "tsx",
        fileURLToPath(
          new URL("./saved-table-process.test-worker.ts", import.meta.url),
        ),
        databasePath,
        surface,
      ],
      cwd: fileURLToPath(new URL("../", import.meta.url)),
    }),
    { timeout: 90_000 },
  );
  return client;
}
