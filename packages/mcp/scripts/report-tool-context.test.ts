import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { expect, test } from "vitest";
import { Schema } from "effect";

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
