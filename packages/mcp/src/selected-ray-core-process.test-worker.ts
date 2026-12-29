import assert from "node:assert/strict";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { resolveCoreReadiedSpell } from "../../battle-runtime/src/lab1349-paid-owner/candidate-ray.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";
import {
  CORE_RAY_IMPLEMENTATION,
  PRINCIPAL,
  rayResolver,
  value,
} from "./selected-ray-mcp.test-support.ts";
import { openSqlitePlaySessionRepository } from "./sqlite-play-session-repository.ts";

const [mode, path, surface] = process.argv.slice(2);
assert(mode === "admit" || mode === "restore");
assert(path);
assert(surface === "regular" || surface === "chatgpt");

const services = createMcpApplicationServices({
  selectOfferedInterruptProcedure() {
    assert.equal(mode, "admit", "A retained Ray must keep its selection.");
    return CORE_RAY_IMPLEMENTATION;
  },
  battleProcedureDependencies: new Map([
    [
      CORE_RAY_IMPLEMENTATION,
      rayResolver(() => false, resolveCoreReadiedSpell),
    ],
  ]),
});
const repository = value(
  openSqlitePlaySessionRepository(path, services),
  "open Core Ray session",
);
const host = createDndMcpProtocolServer(services, undefined, {
  playSessionRepository: repository,
  toolSurface: surface,
  requestIdentity: { tag: "authenticated", principalId: PRINCIPAL },
});
await host.server.connect(new StdioServerTransport());
