import assert from "node:assert/strict";
import { test } from "node:test";

import { judgeRun } from "./run-mbt.mjs";

const FILE = "packages/sample/src/sample.mbt.test.ts";
const ENTRY = { file: FILE, test: "replays", issue: 1 };

function judge({ state = "failed", name = "replays", ...run } = {}) {
  return judgeRun({
    modules: [{ file: FILE, errors: [], tests: [{ name, state }] }],
    unhandledErrors: [],
    knownRed: [ENTRY],
    fileExists: () => true,
    ...run,
  });
}

test("a known red test does not fail the run, and is named", () => {
  assert.deepEqual(judge(), {
    problems: [],
    stillRed: [`${FILE} > replays (#1)`],
  });
});

test("another red test fails the run", () => {
  assert.deepEqual(judge({ knownRed: [] }).problems, [
    `Red: ${FILE} > replays`,
  ]);
});

test("a known red test that passes fails the run", () => {
  assert.match(judge({ state: "passed" }).problems[0], /passes now/);
});

test("short traces and rare seeds may miss a known mismatch", () => {
  assert.deepEqual(judge({ state: "passed", steps: "1" }).problems, []);
  const knownRed = [{ ...ENTRY, onlySomeSeeds: true }];
  assert.deepEqual(judge({ state: "passed", knownRed }).problems, []);
  assert.match(
    judge({ state: "passed", knownRed, traces: "32" }).problems[0],
    /32 traces pass/,
  );
});

test("an entry without its test or file fails the run", () => {
  assert.equal(judge({ name: "renamed", state: "passed" }).problems.length, 1);
  assert.match(
    judge({ modules: [], fileExists: () => false }).problems[1],
    /file is gone/,
  );
});

test("an entry of another shard does not fail the run", () => {
  const modules = [{ file: "other.mbt.test.ts", errors: [], tests: [] }];
  assert.deepEqual(judge({ modules }).problems, []);
});

test("errors outside tests, unfinished tests and empty runs fail", () => {
  assert.equal(
    judge({ unhandledErrors: ["out of memory"] }).problems.length,
    1,
  );
  assert.equal(judge({ state: "pending" }).problems.length, 1);
  assert.equal(judge({ modules: [] }).problems.length, 1);
  const modules = [{ file: FILE, errors: ["bad import"], tests: [] }];
  assert.equal(judge({ modules }).problems.length, 1);
});
