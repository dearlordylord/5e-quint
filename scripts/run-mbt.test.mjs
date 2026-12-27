import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { judgeRun } from "./run-mbt.mjs";

const FILE = "packages/sample/src/sample.mbt.test.ts";
const KNOWN_RED = JSON.parse(
  readFileSync(path.join(import.meta.dirname, "mbt-known-red.json"), "utf8"),
);
const ENTRY = { file: FILE, test: "replays", issue: 1 };

function judge({ state = "failed", name = "replays", fails, ...run } = {}) {
  return judgeRun({
    modules: [{ file: FILE, errors: [], tests: [{ name, state, fails }] }],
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
    redFiles: [],
    notes: [],
  });
});

test("another red test fails the run", () => {
  const { problems, redFiles } = judge({ knownRed: [] });
  assert.deepEqual(problems, [`Red: ${FILE} > replays`]);
  assert.deepEqual(redFiles, [FILE]);
});

test("an entry covers only the test that has both its file and its name", () => {
  const red = (file, name) => ({
    file,
    errors: [],
    tests: [{ name, state: "failed" }],
  });
  const other = "other.mbt.test.ts";
  const modules = [red(FILE, "replays"), red(other, "replays")];
  modules[0].tests.push({ name: "another", state: "failed" });
  assert.deepEqual(judge({ modules }).problems, [
    `Red: ${FILE} > another`,
    `Red: ${other} > replays`,
  ]);
});

test("names skipped tests and tests that Vitest expects to fail", () => {
  assert.deepEqual(judge({ state: "skipped", knownRed: [] }).notes, [
    `Skipped: ${FILE} > replays`,
  ]);
  assert.deepEqual(
    judge({ state: "passed", fails: true, knownRed: [] }).notes,
    [`Expected to fail: ${FILE} > replays`],
  );
});

test("names a file without a test, which a skipped empty suite leaves", () => {
  const modules = [{ file: FILE, errors: [], tests: [] }];
  assert.deepEqual(judge({ modules, knownRed: [] }).notes, [
    `No test in the file: ${FILE}`,
  ]);
});

test("a skipped known red test fails the run, unless -t left it out", () => {
  assert.match(judge({ state: "skipped" }).problems[0], /is skipped/);
  const { problems, notes } = judge({ state: "skipped", filteredByName: true });
  assert.deepEqual([...problems, ...notes], []);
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

/**
 * Runs the script in a child process, where `vitest/node` is a stub that reports `modules`. As the
 * real one does, the stub sets the exit code of a run with a red test.
 */
function runScript(modules, { args = [], unhandledErrors = [] } = {}) {
  const stub = `
    const entity = ({ errors = [], ...rest }) =>
      ({ ...rest, errors: () => errors.map((message) => ({ message })) });
    const modules = ${JSON.stringify(modules)}.map((module) => entity({
      errors: module.errors,
      moduleId: ${JSON.stringify(path.resolve(import.meta.dirname, ".."))} + "/" + module.file,
      children: {
        allSuites: () => (module.suites ?? []).map(entity),
        allTests: () => module.tests.map(({ name, state }) =>
          ({ fullName: name, options: {}, result: () => ({ state }) })),
      },
    }));
    export const parseCLI = () => ({ filter: [], options: {} });
    export const startVitest = async () => {
      process.exitCode = 1;
      return {
        state: {
          getTestModules: () => modules,
          getUnhandledErrors: () => ${JSON.stringify(unhandledErrors)},
        },
        close: async () => {},
      };
    };`;
  const asModule = (source) =>
    `data:text/javascript,${encodeURIComponent(source)}`;
  const hooks = `
    import { registerHooks } from "node:module";
    registerHooks({
      resolve: (name, context, next) => name === "vitest/node"
        ? { url: ${JSON.stringify(asModule(stub))}, shortCircuit: true }
        : next(name, context),
    });`;
  const { GITHUB_STEP_SUMMARY: _, ...env } = process.env;
  return spawnSync(
    process.execPath,
    [
      "--import",
      asModule(hooks),
      path.join(import.meta.dirname, "run-mbt.mjs"),
      ...args,
    ],
    {
      encoding: "utf8",
      env: { ...env, QUINT_SEED: "0x2a", MBT_TRACES: "4" },
    },
  );
}

const passing = {
  file: "packages/sample/src/other.mbt.test.ts",
  tests: [{ name: "replays", state: "passed" }],
};

test("a run with only known red tests exits with 0", () => {
  const [{ file }] = KNOWN_RED;
  const tests = KNOWN_RED.filter((entry) => entry.file === file).map(
    (entry) => ({ name: entry.test, state: "failed" }),
  );
  const { status, stdout } = runScript([passing, { file, tests }]);
  assert.match(stdout, /\[mbt\] The model-based suite passes/);
  assert.equal(status, 0);
});

test("a red test exits with 1, a line that repeats its file, and advice", () => {
  const tests = [{ name: "replays", state: "failed" }];
  const { status, stdout } = runScript([passing, { file: FILE, tests }]);
  assert.equal(status, 1);
  assert.match(
    stdout,
    /Repeat the red files: QUINT_SEED=0x2a MBT_TRACES=4.* pnpm mbt packages\/sample\/src\/sample\.mbt\.test\.ts\n/,
  );
  assert.match(stdout, /Run that line on the base commit too/);
});

test("an error of a hook, of a file or outside the tests exits with 1", () => {
  for (const [modules, options] of [
    [[{ ...passing, suites: [{ errors: ["bad hook"] }] }]],
    [[{ ...passing, errors: ["bad hook"] }]],
    [[passing], { unhandledErrors: ["bad hook"] }],
  ]) {
    const { status, stdout } = runScript(modules, options);
    assert.equal(status, 1);
    assert.match(stdout, /bad hook/);
    // An error outside the tests names no file.
    assert.equal(
      stdout.includes(`pnpm mbt ${passing.file}\n`),
      options === undefined,
    );
  }
});

test("the repeat line quotes its arguments for the shell", () => {
  const args = ["-t", "it's $HOME", "--shard=1/4"];
  const { stdout } = runScript([passing], { args });
  const [, line] = /Repeat the whole run: .*?(-t .+)/.exec(stdout);
  const { stdout: split } = spawnSync("sh", ["-c", `printf '%s\\n' ${line}`], {
    encoding: "utf8",
  });
  assert.deepEqual(split.trimEnd().split("\n"), args);
});
