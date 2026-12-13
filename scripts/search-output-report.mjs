#!/usr/bin/env node

// Measures how many bytes ordinary ripgrep searches print in this checkout,
// with and without `.rgignore`, for issue #924's before/after comparisons.
// These are search output bytes, not delivered agent context: agent tools
// truncate long output, so the bytes show how much a search can crowd out.
//
//   pnpm report:search-output [query ...]

import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

// Rule terms an agent searches for while working on a battle rule.
const DEFAULT_QUERIES = Object.freeze([
  "Uncanny Dodge",
  "hitPoints",
  "Prone",
  "grapple",
  "Sneak Attack",
  "temporaryHitPoints",
  "reaction",
  "concentration",
]);

// Some agent search tools clip each printed line; ripgrep's own clip is -M.
const CLIPPED_LINE_COLUMNS = 500;
const RG_OUTPUT_BYTES = 1024 * 1024 * 1024;

export const SEARCH_MODES = Object.freeze([
  Object.freeze({
    id: "without",
    label: "Without .rgignore",
    args: ["--no-ignore-dot"],
  }),
  Object.freeze({ id: "with", label: "With .rgignore", args: [] }),
  Object.freeze({
    id: "withoutClipped",
    label: `Without, -M ${CLIPPED_LINE_COLUMNS}`,
    args: ["--no-ignore-dot", "-M", String(CLIPPED_LINE_COLUMNS)],
  }),
  Object.freeze({
    id: "withClipped",
    label: `With, -M ${CLIPPED_LINE_COLUMNS}`,
    args: ["-M", String(CLIPPED_LINE_COLUMNS)],
  }),
]);

function searchOutputBytes(query, modeArgs) {
  const result = spawnSync(
    "rg",
    ["--no-config", "-n", "--fixed-strings", ...modeArgs, "--", query, "."],
    { stdio: ["ignore", "pipe", "pipe"], maxBuffer: RG_OUTPUT_BYTES },
  );
  // ripgrep exits 1 when nothing matches, which is a measurement of 0 bytes.
  return result.error === undefined &&
    (result.status === 0 || result.status === 1)
    ? { ok: true, bytes: result.stdout.length }
    : {
        ok: false,
        reason: result.error?.message ?? result.stderr.toString().trim(),
      };
}

export function reductionPercent(before, after) {
  return before === 0 ? 0 : Math.round(((before - after) * 100) / before);
}

function markdownCell(text) {
  return text.replaceAll("|", "\\|").replaceAll("\n", " ");
}

export function reportTable(rows) {
  const header = [
    "Query",
    ...SEARCH_MODES.map(({ label }) => label),
    "Cut",
    "Cut (clipped)",
  ];
  const lines = rows.map(({ query, bytes }) => [
    markdownCell(query),
    ...SEARCH_MODES.map(({ id }) => bytes[id].toLocaleString("en-US")),
    `${reductionPercent(bytes.without, bytes.with)}%`,
    `${reductionPercent(bytes.withoutClipped, bytes.withClipped)}%`,
  ]);
  const row = (cells) => `| ${cells.join(" | ")} |`;
  return [
    row(header),
    row(header.map((_, index) => (index === 0 ? "---" : "---:"))),
    ...lines.map(row),
  ].join("\n");
}

function main() {
  const queries =
    process.argv.length > 2 ? process.argv.slice(2) : DEFAULT_QUERIES;
  const rows = [];
  for (const query of queries) {
    const bytes = {};
    for (const mode of SEARCH_MODES) {
      const measured = searchOutputBytes(query, mode.args);
      if (!measured.ok) {
        process.stderr.write(
          `rg failed for ${JSON.stringify(query)}: ${measured.reason}\n`,
        );
        process.exitCode = 1;
        return;
      }
      bytes[mode.id] = measured.bytes;
    }
    rows.push({ query, bytes });
  }
  process.stdout.write(
    `Output bytes of \`rg --no-config -n --fixed-strings <query> .\`.\n\n${reportTable(rows)}\n`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
