import assert from "node:assert/strict";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { shieldRay } from "../../battle-runtime/src/lab1349-paid-owner/rule-ray.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";
import {
  PRINCIPAL,
  rayResolver,
  value,
} from "./selected-ray-mcp.test-support.ts";
import { openSqlitePlaySessionRepository } from "./sqlite-play-session-repository.ts";

const [has, path, surface] = process.argv.slice(2);
assert(has === "installed" || has === "absent");
assert(path);
assert(surface === "regular" || surface === "chatgpt");

const services = createMcpApplicationServices({
  selectOfferedInterruptProcedure: (subject) =>
    subject.tag === "runtimeCommand" &&
    subject.command === "releaseReadiedSpell"
      ? shieldRay.implementationId
      : undefined,
  battleProcedureDependencies: new Map(
    has === "installed"
      ? [
          [
            shieldRay.implementationId,
            rayResolver(() => false, shieldRay.resolve),
          ],
        ]
      : [],
  ),
});
const host = createDndMcpProtocolServer(services, undefined, {
  playSessionRepository: value(
    openSqlitePlaySessionRepository(path, services),
    "open rule Ray session",
  ),
  toolSurface: surface,
  requestIdentity: { tag: "authenticated", principalId: PRINCIPAL },
});
await host.server.connect(new StdioServerTransport());
