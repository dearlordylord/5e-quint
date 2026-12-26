#!/usr/bin/env node
// Prints a table of the actions of the model-based drivers that no trace took.
//
//   MBT_REACH_FILE=/tmp/reach.jsonl pnpm mbt      (once or more)
//   node scripts/mbt-reach.mjs /tmp/reach.jsonl
//
// runMbt adds one line to the file for each call that passes. An unreached action never fails the
// report, because a rare action comes and goes with the seed. A gap is an action that no trace took
// in 8 seeds of the nightly runs. scripts/mbt-known-unreached.json lists the gaps. With --list, the
// script prints that file anew from the records of 8 seeds.

import { readFileSync } from "node:fs";
import path from "node:path";

const KNOWN_FILE = path.join(import.meta.dirname, "mbt-known-unreached.json");

const byName = ([a], [b]) => (a < b ? -1 : 1);

/**
 * The actions of each test file that no trace took. The calls of a file count together, because
 * they often share one driver and each replays a part of its actions.
 */
export function unreachedActions(records) {
  const files = new Map();
  for (const { file, actions, reached } of records) {
    const missing = files.get(file) ?? new Map();
    for (const action of actions)
      missing.set(action, missing.get(action) ?? true);
    for (const action of reached) missing.set(action, false);
    files.set(file, missing);
  }
  return Object.fromEntries(
    [...files].sort(byName).map(([file, missing]) => [
      file,
      [...missing.keys()]
        // Quint always takes init. "step" is what it calls a step without a name.
        .filter((name) => name !== "init" && name !== "step")
        .filter((name) => missing.get(name))
        .sort(),
    ]),
  );
}

/** One row for each unreached action, and for each listed one that is no longer a gap. */
export function reachRows(unreached, known) {
  return Object.entries(unreached).flatMap(([file, actions]) => {
    const listed = known[file] ?? [];
    return [
      ...actions.map((action) => [
        file,
        action,
        listed.includes(action) ? "listed gap" : "rare, or a new gap",
      ]),
      ...listed
        .filter((action) => !actions.includes(action))
        // A call that fails leaves no record, so its actions may only be missing.
        .map((action) => [file, action, "listed, but reached or not recorded"]),
    ];
  });
}

function main() {
  const args = process.argv.slice(2);
  const records = args
    .filter((arg) => arg !== "--list")
    .flatMap((file) => readFileSync(file, "utf8").split("\n"))
    .filter((line) => line !== "")
    .map((line) => JSON.parse(line));
  if (records.length === 0) throw new Error("No runMbt call was recorded.");
  const unreached = unreachedActions(records);
  if (args.includes("--list")) {
    const gaps = Object.entries(unreached).filter(([, names]) => names.length);
    console.log(JSON.stringify(Object.fromEntries(gaps), null, 2));
    return;
  }
  const known = JSON.parse(readFileSync(KNOWN_FILE, "utf8"));
  console.log("| Test file | Action | Status |\n|---|---|---|");
  for (const row of reachRows(unreached, known))
    console.log(`| ${row.join(" | ")} |`);
  console.log(
    `\n${records.length} runs of ${Object.keys(unreached).length} files. ${Object.values(unreached).flat().length} actions unreached.`,
  );
}

if (process.argv[1] === import.meta.filename) main();
