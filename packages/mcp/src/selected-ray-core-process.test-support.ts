import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import type { Surface } from "./selected-ray-mcp.test-support.ts";

export async function connectCoreRayProcess(
  surface: Surface,
  path: string,
  mode: "admit" | "restore",
) {
  const instrumentation = process.env.CORE_RAY_STARTUP_INSTRUMENTATION;
  const artifacts = process.env.CORE_RAY_STARTUP_ARTIFACTS;
  assert(instrumentation && artifacts);
  const {
    createStartupCapture,
  }: {
    createStartupCapture(input: {
      mode: typeof mode;
      surface: Surface;
      artifacts: string;
    }): {
      childStderr(chunk: Buffer): void;
      spawned(pid: number): void;
      mark(stage: string): void;
      finish(): void;
    };
  } = createRequire(import.meta.url)(join(instrumentation, "capture.cjs"));
  const capture = createStartupCapture({ mode, surface, artifacts });
  const client = new Client({ name: "cold-public-ready-ray", version: "1" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [
      "--inspect=127.0.0.1:0",
      "--require",
      join(instrumentation, "preload.cjs"),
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
    stderr: "pipe",
  });
  transport.stderr?.on("data", capture.childStderr);
  let initializationRequest: string | number | undefined;
  const start = transport.start.bind(transport);
  transport.start = async () => {
    await start();
    assert(transport.pid !== null);
    capture.spawned(transport.pid);
    const onmessage = transport.onmessage;
    transport.onmessage = (message) => {
      if (
        initializationRequest !== undefined &&
        "id" in message &&
        message.id === initializationRequest
      ) {
        capture.mark("initialize-response-consumed");
        initializationRequest = undefined;
      }
      onmessage?.(message);
    };
  };
  const send = transport.send.bind(transport);
  transport.send = (message) => {
    if (
      "method" in message &&
      message.method === "initialize" &&
      "id" in message
    ) {
      initializationRequest = message.id;
      capture.mark("initialize-request-sent");
    }
    return send(message);
  };
  const exited = new Promise<void>((resolve) => {
    client.onclose = resolve;
  });
  try {
    capture.mark("client-connect-start");
    await client.connect(transport, { timeout: 90_000 });
    capture.mark("client-connect-complete");
  } catch (error) {
    capture.mark("client-connect-rejected");
    capture.finish();
    await client.close();
    throw error;
  }
  capture.finish();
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
