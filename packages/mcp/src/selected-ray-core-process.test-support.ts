import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import type { Surface } from "./selected-ray-mcp.test-support.ts";

export async function connectCoreRayProcess(
  surface: Surface,
  path: string,
  mode: "admit" | "restore",
) {
  const client = new Client({ name: "cold-public-ready-ray", version: "1" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [
      "--import",
      "tsx",
      fileURLToPath(
        new URL("./selected-ray-core-process.test-worker.ts", import.meta.url),
      ),
      mode,
      path,
      surface,
    ],
    cwd: fileURLToPath(new URL("../", import.meta.url)),
  });
  const exited = new Promise<void>((resolve) => {
    client.onclose = resolve;
  });
  try {
    await client.connect(transport, { timeout: 90_000 });
  } catch (error) {
    await client.close();
    throw error;
  }
  const pid = transport.pid;
  assert(pid !== null);
  return {
    client,
    pid,
    close: () => client.close(),
    async kill() {
      assert(process.kill(pid, "SIGKILL"));
      await exited;
      assert.equal(transport.pid, null);
    },
  };
}
