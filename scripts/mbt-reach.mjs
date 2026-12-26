#!/usr/bin/env node
// Names the actions of the model-based drivers that no trace took.
//
//   MBT_REACH_FILE=/tmp/reach.jsonl pnpm mbt      (once or more)
//   node scripts/mbt-reach.mjs /tmp/reach.jsonl
//
// runMbt adds one line to the file for each call that passes. The known gaps are in
// scripts/mbt-known-unreached.json. A new gap fails, and so does an entry for an action or a file
// that is gone.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const KNOWN_FILE = path.join(import.meta.dirname, "mbt-known-unreached.json");

/**
 * `known` maps a test file to the actions that no trace is known to take. The calls of a file
 * count together, because they often share one driver and each replays a part of its actions.
 */
export function judgeReach(records, known, fileExists) {
  const files = new Map();
  for (const { file, actions, reached } of records) {
    const entry = files.get(file) ?? { actions: new Set(), reached: new Set() };
    for (const action of actions) entry.actions.add(action);
    for (const action of reached) entry.reached.add(action);
    files.set(file, entry);
  }
  const problems = files.size === 0 ? ["No runMbt call was recorded."] : [];
  const unreached = {};
  for (const [file, entry] of [...files].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const missing = [...entry.actions]
      // Quint always takes init. "step" is what it calls a step without a name.
      .filter((action) => action !== "init" && action !== "step")
      .filter((action) => !entry.reached.has(action))
      .sort();
    if (missing.length > 0) unreached[file] = missing;
    for (const action of missing) {
      if (!known[file]?.includes(action))
        problems.push(`No trace takes ${action}: ${file}`);
    }
  }
  const closed = [];
  for (const [file, actions] of Object.entries(known)) {
    const entry = files.get(file);
    if (entry === undefined) {
      // A run of other files, or each call of this one failed.
      if (!fileExists(file))
        problems.push(`Listed, but the file is gone: ${file}`);
      continue;
    }
    for (const action of actions) {
      if (!entry.actions.has(action))
        problems.push(
          `Listed, but there is no such action: ${action}, ${file}`,
        );
      else if (entry.reached.has(action)) closed.push(`${action}: ${file}`);
    }
  }
  return { files: files.size, unreached, closed, problems };
}

function main() {
  const records = process.argv
    .slice(2)
    .flatMap((file) => readFileSync(file, "utf8").trim().split("\n"))
    .map((line) => JSON.parse(line));
  const { files, unreached, closed, problems } = judgeReach(
    records,
    JSON.parse(readFileSync(KNOWN_FILE, "utf8")),
    (file) => existsSync(path.join(import.meta.dirname, "..", file)),
  );
  console.log(JSON.stringify(unreached, null, 2));
  // A rare action comes and goes with the seed, so one night does not prove a gap closed.
  for (const gap of closed)
    console.log(`Listed, but reached this time: ${gap}`);
  for (const problem of problems) console.error(problem);
  console.log(
    `${records.length} runs of ${files} files. ${Object.values(unreached).flat().length} actions unreached, ${problems.length} problems.`,
  );
  if (problems.length > 0) process.exitCode = 1;
}

if (process.argv[1] === import.meta.filename) main();
