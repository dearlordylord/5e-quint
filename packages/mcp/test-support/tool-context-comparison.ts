import { Result, Schema } from "effect";
import type { ToolContextMetrics } from "../scripts/tool-context-metrics.ts";

const CountSchema = Schema.Number.check(
  Schema.isInt(),
  Schema.isGreaterThanOrEqualTo(0),
);
const SnapshotSchema = Schema.Struct({
  toolCount: CountSchema,
  totalBytes: CountSchema,
  definitionCount: CountSchema,
  responseBytes: CountSchema,
  tools: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      totalBytes: CountSchema,
      inputBytes: CountSchema,
      outputBytes: CountSchema,
      descriptionBytes: CountSchema,
      definitionCount: CountSchema,
      sha256: Schema.String.check(Schema.isPattern(/^[a-f0-9]{64}$/u)),
    }),
  ),
});
export type Snapshot = ToolContextMetrics & { readonly responseBytes: number };

export function parseToolContextSnapshot(text: string): Snapshot {
  const [headerText, ...tools] = text.trimEnd().split("\n");
  const header: unknown = JSON.parse(headerText);
  const parsed = Schema.decodeUnknownResult(SnapshotSchema)(
    typeof header === "object" && header !== null
      ? { ...header, tools: tools.map((line) => JSON.parse(line)) }
      : header,
  );
  if (Result.isFailure(parsed))
    throw new Error(`Invalid tool-context snapshot: ${parsed.failure.message}`);
  if (
    parsed.success.toolCount !== parsed.success.tools.length ||
    new Set(parsed.success.tools.map((tool) => tool.name)).size !==
      parsed.success.toolCount
  )
    throw new Error(
      "Tool-context snapshot count and unique tool names must agree.",
    );
  return parsed.success;
}

export function toolContextComparison(
  before: Snapshot,
  after: Snapshot,
): string {
  const oldTools = new Map(before.tools.map((tool) => [tool.name, tool]));
  const newTools = new Map(after.tools.map((tool) => [tool.name, tool]));
  const names = [...new Set([...oldTools.keys(), ...newTools.keys()])]
    .filter((name) => oldTools.get(name)?.sha256 !== newTools.get(name)?.sha256)
    .sort();
  const totals = `Result bytes: ${before.totalBytes} → ${after.totalBytes} (${after.totalBytes - before.totalBytes}). JSON-RPC response bytes: ${before.responseBytes} → ${after.responseBytes} (${after.responseBytes - before.responseBytes}).`;
  if (names.length === 0)
    return `${totals} All ${after.toolCount} tool payloads unchanged.\n`;
  return [
    totals,
    "",
    "| Tool | Input before | Input after | Δ input | Output before | Output after | Δ output | Definition before | Definition after | Payload changed |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |",
    ...names.map((name) => {
      const previous = oldTools.get(name);
      const current = newTools.get(name);
      return `| ${name} | ${previous?.inputBytes ?? 0} | ${current?.inputBytes ?? 0} | ${(current?.inputBytes ?? 0) - (previous?.inputBytes ?? 0)} | ${previous?.outputBytes ?? 0} | ${current?.outputBytes ?? 0} | ${(current?.outputBytes ?? 0) - (previous?.outputBytes ?? 0)} | ${previous?.totalBytes ?? 0} | ${current?.totalBytes ?? 0} | ${previous?.sha256 !== current?.sha256} |`;
    }),
    "",
  ].join("\n");
}
