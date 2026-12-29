import assert from "node:assert/strict";
import process from "node:process";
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

function startupMark(stage: string) {
  process.stderr.write(
    `[core-cold child] mode=${mode} surface=${surface} pid=${process.pid} at=${Date.now()} uptimeMs=${Math.round(process.uptime() * 1000)} stage=${stage}\n`,
  );
}

startupMark("static-imports-complete");
startupMark("services-start");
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
startupMark("services-complete");
startupMark("sqlite-open-start");
const repository = value(
  openSqlitePlaySessionRepository(path, services),
  "open Core Ray session",
);
startupMark("sqlite-open-complete");
startupMark("host-create-start");
const host = createDndMcpProtocolServer(services, undefined, {
  playSessionRepository: repository,
  toolSurface: surface,
  requestIdentity: { tag: "authenticated", principalId: PRINCIPAL },
});
startupMark("host-create-complete");
const transport = new StdioServerTransport();
const start = transport.start.bind(transport);
let initializationRequest: string | number | undefined;
transport.start = () => {
  const onmessage = transport.onmessage;
  transport.onmessage = (message) => {
    if (
      "method" in message &&
      message.method === "initialize" &&
      "id" in message
    ) {
      initializationRequest = message.id;
      startupMark("initialize-request-received");
    }
    onmessage?.(message);
  };
  startupMark("transport-start");
  return start();
};
const send = transport.send.bind(transport);
transport.send = (message) => {
  if (
    initializationRequest !== undefined &&
    "id" in message &&
    message.id === initializationRequest
  ) {
    startupMark("initialize-response-sending");
    initializationRequest = undefined;
  }
  return send(message);
};
startupMark("server-connect-start");
await host.server.connect(transport);
startupMark("server-connect-complete");
