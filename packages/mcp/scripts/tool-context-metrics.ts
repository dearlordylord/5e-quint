import { createHash } from "node:crypto";
import {
  ListToolsResultSchema,
  type ListToolsResult,
} from "@modelcontextprotocol/sdk/types.js";

export type ToolContextMetrics = {
  readonly toolCount: number;
  readonly totalBytes: number;
  readonly definitionCount: number;
  readonly tools: readonly {
    readonly name: string;
    readonly totalBytes: number;
    readonly inputBytes: number;
    readonly outputBytes: number;
    readonly descriptionBytes: number;
    readonly definitionCount: number;
    readonly sha256: string;
  }[];
};

const bytes = <T>(value: T): number =>
  value === undefined ? 0 : Buffer.byteLength(JSON.stringify(value));

function definitionCount(value: unknown): number {
  if (value === null || typeof value !== "object") return 0;
  if (Array.isArray(value)) {
    return value.reduce((sum, entry) => sum + definitionCount(entry), 0);
  }
  return Object.entries(value).reduce(
    (sum, [key, entry]) =>
      sum +
      (key === "$defs" && entry !== null && typeof entry === "object"
        ? Object.keys(entry).length
        : 0) +
      definitionCount(entry),
    0,
  );
}

function isToolListResult(value: unknown): value is ListToolsResult {
  return ListToolsResultSchema.safeParse(value).success;
}

export function readToolContext(capture: unknown):
  | {
      readonly result: ListToolsResult;
      readonly metrics: ToolContextMetrics;
    }
  | undefined {
  if (!isToolListResult(capture)) return undefined;
  const names = new Set(capture.tools.map((tool) => tool.name));
  if (names.size !== capture.tools.length) return undefined;
  const tools = capture.tools
    .map((tool) => ({
      name: tool.name,
      totalBytes: bytes(tool),
      inputBytes: bytes(tool.inputSchema),
      outputBytes: bytes(tool.outputSchema),
      descriptionBytes: bytes(tool.description),
      definitionCount: definitionCount(tool),
      sha256: createHash("sha256").update(JSON.stringify(tool)).digest("hex"),
    }))
    .sort(
      (left, right) =>
        right.totalBytes - left.totalBytes ||
        left.name.localeCompare(right.name),
    );
  return {
    result: capture,
    metrics: {
      toolCount: tools.length,
      totalBytes: bytes(capture),
      definitionCount: tools.reduce(
        (sum, tool) => sum + tool.definitionCount,
        0,
      ),
      tools,
    },
  };
}
