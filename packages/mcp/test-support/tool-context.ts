import assert from "node:assert/strict";
import { resolve } from "node:path";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { expect } from "vitest";
import { readToolContext } from "../scripts/tool-context-metrics.ts";
import type { McpToolSurface } from "../src/mcp-tool-surface.ts";

export async function captureToolList(client: Client, transport: Transport) {
  const captures: {
    readonly context: NonNullable<ReturnType<typeof readToolContext>>;
    readonly responseBytes: number;
  }[] = [];
  const previous = transport.onmessage;
  transport.onmessage = (message, extra) => {
    if ("result" in message) {
      const capture = readToolContext(message.result);
      if (capture !== undefined)
        captures.push({
          context: capture,
          responseBytes: Buffer.byteLength(JSON.stringify(message)),
        });
    }
    previous?.(message, extra);
  };
  try {
    const result = await client.listTools();
    const capture = captures[0];
    assert(
      capture && captures.length === 1,
      "Expected one complete tools/list reply.",
    );
    assert.equal(
      result.nextCursor,
      undefined,
      "Tool inventory must fit one page.",
    );
    return {
      result,
      metrics: capture.context.metrics,
      responseBytes: capture.responseBytes,
    };
  } finally {
    if (previous !== undefined) transport.onmessage = previous;
    else delete transport.onmessage;
  }
}

export async function expectToolContext(
  capture: Awaited<ReturnType<typeof captureToolList>>,
  transport: "hosted" | "localProcess",
  surface: McpToolSurface,
): Promise<void> {
  const { tools, ...catalog } = capture.metrics;
  const snapshot = [
    JSON.stringify({ ...catalog, responseBytes: capture.responseBytes }),
    ...[...tools]
      .sort((left, right) => left.name.localeCompare(right.name))
      .map((tool) => JSON.stringify(tool)),
    "",
  ].join("\n");
  await expect(snapshot).toMatchFileSnapshot(
    resolve(
      import.meta.dirname,
      "tool-context",
      `${transport}-${surface}.snap`,
    ),
  );
}
