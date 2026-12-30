// An MCP server in a process of its own, on a database of saved games.
import assert from "node:assert/strict";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { Result } from "effect";
import { createMcpApplicationServices } from "./composition-root.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";
import { openSqlitePlaySessionRepository } from "./sqlite-play-session-repository.ts";
import { SAVED_HOST } from "./surface-connection.test-support.ts";

const [path, surface] = process.argv.slice(2);
assert(path);
assert(surface === "regular" || surface === "chatgpt");

const services = createMcpApplicationServices();
const host = createDndMcpProtocolServer(services, undefined, {
  playSessionRepository: Result.getOrThrow(
    openSqlitePlaySessionRepository(path, services),
  ),
  toolSurface: surface,
  requestIdentity: SAVED_HOST,
});
await host.server.connect(new StdioServerTransport());
