import { spawnSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Result, Schema } from "effect";
import { MCP_TOOL_SURFACES } from "../src/mcp-tool-surface.ts";
import {
  parseToolContextSnapshot,
  toolContextComparison,
} from "../test-support/tool-context-comparison.ts";

const SOURCE_BASE = "825f142319b5972375807c3b5f3657555c2f3432";
const repositoryRoot = resolve(import.meta.dirname, "../../..");
const RevisionSchema = Schema.String.check(Schema.isPattern(/^[a-f0-9]{40}$/u));
const SourceEventSchema = Schema.Union([
  Schema.Struct({
    pull_request: Schema.Struct({
      base: Schema.Struct({ sha: RevisionSchema }),
    }),
  }),
  Schema.Struct({ before: RevisionSchema }),
]);
function git(args: readonly string[]): string {
  const result = spawnSync("git", args, {
    cwd: repositoryRoot,
    encoding: "utf8",
    timeout: 10_000,
  });
  if (result.status !== 0)
    throw new Error(`Cannot read comparison revision: ${result.stderr}`);
  return result.stdout.trimEnd();
}
function comparisonRevision(): string {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (eventPath !== undefined) {
    const event = Schema.decodeUnknownResult(SourceEventSchema)(
      JSON.parse(readFileSync(eventPath, "utf8")),
    );
    if (Result.isSuccess(event))
      return "pull_request" in event.success
        ? event.success.pull_request.base.sha
        : event.success.before;
  }
  return git(["merge-base", "HEAD", "origin/master"]);
}
const revision = comparisonRevision();
const report = [`## MCP tool context\n\nComparison revision: ${revision}.`];
for (const transport of ["hosted", "localProcess"]) {
  for (const surface of MCP_TOOL_SURFACES) {
    const file = `${transport}-${surface}.snap`;
    const baseline =
      revision === SOURCE_BASE
        ? readFileSync(
            resolve(
              import.meta.dirname,
              "../test-support/tool-context-baselines",
              SOURCE_BASE,
              file,
            ),
            "utf8",
          )
        : git([
              "ls-tree",
              "--name-only",
              revision,
              "--",
              `packages/mcp/test-support/tool-context/${file}`,
            ]).length === 0
          ? undefined
          : git([
              "show",
              `${revision}:packages/mcp/test-support/tool-context/${file}`,
            ]);
    const current = readFileSync(
      resolve(import.meta.dirname, "../test-support/tool-context", file),
      "utf8",
    );
    const currentSnapshot = parseToolContextSnapshot(current);
    const comparison =
      baseline === undefined
        ? `No baseline snapshot at the comparison revision. Current result bytes: ${currentSnapshot.totalBytes}. JSON-RPC response bytes: ${currentSnapshot.responseBytes}. Tool count: ${currentSnapshot.toolCount}. No delta measured.`
        : toolContextComparison(
            parseToolContextSnapshot(baseline),
            currentSnapshot,
          );
    report.push(`\n### ${transport}/${surface}\n\n${comparison}`);
  }
}
const markdown = `${report.join("\n")}\n`;
const summary = process.env.GITHUB_STEP_SUMMARY;
if (summary === undefined) console.info(markdown);
else appendFileSync(summary, markdown);
