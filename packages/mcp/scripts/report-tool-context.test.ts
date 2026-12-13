import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { expect, test } from "vitest";
import { Schema } from "effect";
import { toolContextComparison } from "../test-support/tool-context-comparison.ts";

const ToolContextReportSchema = Schema.Struct({
  current: Schema.Struct({
    totalBytes: Schema.Number,
    tools: Schema.Array(
      Schema.Struct({
        descriptionBytes: Schema.Number,
        totalBytes: Schema.Number,
      }),
    ),
  }),
  baseline: Schema.Struct({ totalBytes: Schema.Number }),
  delta: Schema.Struct({
    totalBytes: Schema.Number,
    tools: Schema.Array(
      Schema.Struct({ inputBytes: Schema.Number, outputBytes: Schema.Number }),
    ),
  }),
});

test("reports complete captured results and before/after schema costs", () => {
  const directory = mkdtempSync(resolve(tmpdir(), "dnd-tool-context-"));
  const tool = {
    name: "synthetic_probe",
    description: "é",
    securitySchemes: [{ type: "noauth" }],
    inputSchema: { type: "object", properties: {} },
    outputSchema: { type: "object", properties: {} },
  };
  const baseline = { tools: [tool] };
  const current = {
    tools: [
      {
        ...tool,
        inputSchema: {
          type: "object",
          properties: { answer: { type: "boolean" } },
        },
      },
    ],
    nextCursor: "page-雪",
    _meta: { syntheticObservation: "é" },
  };
  try {
    const before = resolve(directory, "before.json");
    const after = resolve(directory, "after.json");
    const output = resolve(directory, "report.json");
    writeFileSync(before, JSON.stringify(baseline));
    writeFileSync(after, JSON.stringify(current));
    execFileSync(
      process.execPath,
      [
        "scripts/report-tool-context.mjs",
        after,
        "--baseline",
        before,
        "--output",
        output,
      ],
      { cwd: resolve(import.meta.dirname, ".."), stdio: "pipe" },
    );
    const report = Schema.decodeUnknownSync(ToolContextReportSchema)(
      JSON.parse(readFileSync(output, "utf8")),
    );
    expect(report.current.totalBytes).toBe(
      Buffer.byteLength(JSON.stringify(current)),
    );
    expect(report.baseline.totalBytes).toBe(
      Buffer.byteLength(JSON.stringify(baseline)),
    );
    expect(report.delta.totalBytes).toBe(
      Buffer.byteLength(JSON.stringify(current)) -
        Buffer.byteLength(JSON.stringify(baseline)),
    );
    expect(report.current.tools[0].totalBytes).toBe(
      Buffer.byteLength(JSON.stringify(current.tools[0])),
    );
    expect(report.current.tools[0].descriptionBytes).toBe(4);
    expect(report.delta.tools[0].inputBytes).toBe(27);
    expect(report.delta.tools[0].outputBytes).toBe(0);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("observes wire extensions while preserving the SDK result and listener", async () => {
  const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
  const { Server } = await import("@modelcontextprotocol/sdk/server/index.js");
  const { InMemoryTransport } =
    await import("@modelcontextprotocol/sdk/inMemory.js");
  const { ListToolsRequestSchema } =
    await import("@modelcontextprotocol/sdk/types.js");
  const { captureToolList } = await import("../test-support/tool-context.ts");
  const tool = {
    name: "synthetic_wire_probe",
    inputSchema: { type: "object", properties: {} },
    securitySchemes: [{ type: "noauth" }],
  };
  const server = new Server(
    { name: "synthetic-tool-context", version: "1" },
    { capabilities: { tools: {} } },
  );
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [tool],
  }));
  const client = new Client({ name: "synthetic-counter", version: "1" });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  try {
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    const previous = clientTransport.onmessage;
    const captured = await captureToolList(client, clientTransport);
    expect(captured.result.tools[0]).not.toHaveProperty("securitySchemes");
    expect(captured.metrics.tools[0].totalBytes).toBe(
      Buffer.byteLength(JSON.stringify(tool)),
    );
    expect(captured.metrics.totalBytes).toBe(
      Buffer.byteLength(JSON.stringify({ tools: [tool] })),
    );
    expect(captured.responseBytes).toBe(
      Buffer.byteLength(
        JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          result: { tools: [tool] },
        }),
      ),
    );
    expect(clientTransport.onmessage).toBe(previous);
    const changed = {
      ...tool,
      inputSchema: { ...tool.inputSchema, title: "A" },
    };
    server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [changed],
    }));
    const before = await captureToolList(client, clientTransport);
    server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        { ...changed, inputSchema: { ...changed.inputSchema, title: "B" } },
      ],
    }));
    const after = await captureToolList(client, clientTransport);
    expect(before.metrics.totalBytes).toBe(after.metrics.totalBytes);
    const report = toolContextComparison(
      { ...before.metrics, responseBytes: before.responseBytes },
      { ...after.metrics, responseBytes: after.responseBytes },
    );
    expect(report).toContain("| synthetic_wire_probe |");
    expect(report).toContain("| true |");
    server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [{ ...tool, name: "added_probe" }],
    }));
    const renamed = await captureToolList(client, clientTransport);
    const inventoryChange = toolContextComparison(
      { ...captured.metrics, responseBytes: captured.responseBytes },
      { ...renamed.metrics, responseBytes: renamed.responseBytes },
    );
    expect(inventoryChange).toContain("| added_probe | 0 |");
    expect(inventoryChange).toContain(
      "| synthetic_wire_probe | 33 | 0 | -33 |",
    );
    server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [tool],
      nextCursor: "page-two",
    }));
    await expect(captureToolList(client, clientTransport)).rejects.toThrow(
      "Tool inventory must fit one page",
    );
    expect(clientTransport.onmessage).toBe(previous);
  } finally {
    await Promise.all([client.close(), server.close()]);
  }
});

test("CI reports all surfaces, distinguishes absent baseline snapshots and rejects invalid revisions", () => {
  const directory = mkdtempSync(resolve(tmpdir(), "dnd-tool-context-ci-"));
  const event = resolve(directory, "event.json");
  const summary = resolve(directory, "summary.md");
  const command = ["scripts/report-tool-context-changes.ts"];
  const options = {
    cwd: resolve(import.meta.dirname, ".."),
    env: {
      ...process.env,
      GITHUB_EVENT_PATH: event,
      GITHUB_STEP_SUMMARY: summary,
    },
    stdio: "pipe",
  } as const;
  try {
    for (const payload of [
      {
        pull_request: {
          base: { sha: "825f142319b5972375807c3b5f3657555c2f3432" },
        },
      },
      { before: "825f142319b5972375807c3b5f3657555c2f3432" },
    ]) {
      writeFileSync(event, JSON.stringify(payload));
      writeFileSync(summary, "");
      execFileSync(process.execPath, command, options);
      const report = readFileSync(summary, "utf8");
      expect(report.match(/^### /gmu)).toHaveLength(4);
      expect(report.match(/JSON-RPC response bytes:/gu)).toHaveLength(4);
      expect(report).toContain("### hosted/regular");
      expect(report).toContain("### hosted/chatgpt");
      expect(report).toContain("### localProcess/regular");
      expect(report).toContain("### localProcess/chatgpt");
    }
    execFileSync("git", ["init", "--object-format=sha1", "-q", directory]);
    execFileSync("git", [
      "-C",
      directory,
      "-c",
      "user.name=fixture",
      "-c",
      "user.email=fixture@example.test",
      "-c",
      "commit.gpgsign=false",
      "-c",
      "core.hooksPath=/dev/null",
      "commit",
      "--allow-empty",
      "-qm",
      "empty baseline fixture",
    ]);
    const baseline = execFileSync(
      "git",
      ["-C", directory, "rev-parse", "HEAD"],
      {
        encoding: "utf8",
      },
    ).trim();
    const isolatedOptions = {
      ...options,
      env: {
        ...options.env,
        GIT_DIR: resolve(directory, ".git"),
        GIT_WORK_TREE: directory,
      },
    };
    writeFileSync(event, JSON.stringify({ before: baseline }));
    writeFileSync(summary, "");
    execFileSync(process.execPath, command, isolatedOptions);
    const missingBaselineReport = readFileSync(summary, "utf8");
    expect(missingBaselineReport.match(/No baseline snapshot/gu)).toHaveLength(
      4,
    );
    expect(missingBaselineReport.match(/No delta measured/gu)).toHaveLength(4);
    expect(missingBaselineReport).not.toContain("→");
    writeFileSync(event, JSON.stringify({ before: "0".repeat(40) }));
    expect(() =>
      execFileSync(process.execPath, command, isolatedOptions),
    ).toThrow();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
