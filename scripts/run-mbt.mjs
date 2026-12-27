#!/usr/bin/env node
// Runs the model-based suite and judges it against scripts/mbt-known-red.json.
// The arguments go to Vitest.

import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";

const REPOSITORY_ROOT = path.resolve(import.meta.dirname, "..");
const KNOWN_RED_FILE = "scripts/mbt-known-red.json";
/** Enough traces that a test which fails at some seeds should fail. */
const MANY_TRACES = 32;
const RUN_SETTINGS = [
  "QUINT_SEED",
  "MBT_BACKEND",
  "MBT_TRACES",
  "MBT_MAX_SAMPLES",
  "MBT_STEPS",
];
const RED_ADVICE =
  "Is it yours? Run that line on the base commit too. If it is red there, it is not yours: add it to its issue, or to scripts/mbt-known-red.json with an issue number. Do not just run CI again, because a new seed hides it. If your change touches the spec, one seed gives other traces on the base, so try several. See docs/agents/verification.md.";

/**
 * What is wrong with a run, as one line for each problem.
 *
 * `redFiles` have a red test that is not known, or an error of the file or a hook. `notes` name
 * what proves less than a green run suggests: skipped tests, tests that Vitest expects to fail, and
 * files without a test, which Vitest accepts for an empty `describe.skip`. With `filteredByName`,
 * Vitest skips each test that `-t` leaves out, so a skipped test says nothing.
 *
 * `modules` are the test files that ran. `traces` and `steps` are MBT_TRACES and MBT_STEPS, or
 * undefined: a known red test may pass when they keep it from its mismatch.
 */
export function judgeRun({
  modules,
  unhandledErrors,
  knownRed,
  traces,
  steps,
  filteredByName,
  fileExists,
}) {
  const problems = unhandledErrors.map(
    (error) => `Error outside a test: ${error}`,
  );
  if (modules.length === 0) problems.push("No test file ran.");
  const redFiles = new Set();
  const notes = [];
  for (const { file, errors, tests } of modules) {
    problems.push(
      ...errors.map(
        (error) => `${file} has an error outside its tests: ${error}`,
      ),
    );
    if (errors.length > 0) redFiles.add(file);
    else if (tests.length === 0) notes.push(`No test in the file: ${file}`);
    for (const { name, state, fails } of tests) {
      const isKnown = knownRed.some(
        (entry) => entry.file === file && entry.test === name,
      );
      if (state === "pending") problems.push(`Not finished: ${file} > ${name}`);
      if (state === "failed" && !isKnown) {
        problems.push(`Red: ${file} > ${name}`);
        redFiles.add(file);
      }
      if (state === "skipped" && !filteredByName)
        notes.push(`Skipped: ${file} > ${name}`);
      if (fails) notes.push(`Expected to fail: ${file} > ${name}`);
    }
  }

  const stillRed = [];
  for (const entry of knownRed) {
    const label = `${entry.file} > ${entry.test} (#${entry.issue})`;
    const module = modules.find(({ file }) => file === entry.file);
    if (module === undefined) {
      if (!fileExists(entry.file))
        problems.push(
          `Known red, but the file is gone. Remove the entry: ${label}`,
        );
      continue;
    }
    if (module.errors.length > 0) continue;
    const test = module.tests.find(({ name }) => name === entry.test);
    if (test === undefined) {
      problems.push(`Known red, but there is no such test: ${label}`);
    } else if (test.state === "failed") {
      stillRed.push(label);
    } else if (test.state === "skipped" && !filteredByName) {
      problems.push(`Known red, but it is skipped: ${label}`);
    } else if (test.state === "passed" && steps === undefined) {
      if (entry.onlySomeSeeds !== true) {
        problems.push(
          `Known red, but it passes now. Remove the entry: ${label}`,
        );
      } else if (Number(traces) >= MANY_TRACES) {
        problems.push(
          `Known red at some seeds, but ${traces} traces pass. If MBT_TRACES=200 passes too, remove the entry: ${label}`,
        );
      }
    }
  }
  return { problems, stillRed, redFiles: [...redFiles], notes };
}

function describeModule(module) {
  const errorsOf = (entity) => entity.errors().map(({ message }) => message);
  return {
    file: path.relative(REPOSITORY_ROOT, module.moduleId),
    errors: [
      ...errorsOf(module),
      ...[...module.children.allSuites()].flatMap(errorsOf),
    ],
    tests: [...module.children.allTests()].map((test) => ({
      name: test.fullName,
      state: test.result().state,
      fails: test.options.fails === true,
    })),
  };
}

function shellQuote(argument) {
  return /^[\w@%+=:,./-]+$/.test(argument)
    ? argument
    : `'${argument.replaceAll("'", `'\\''`)}'`;
}

async function main() {
  // One seed for the whole run, so that one line repeats it.
  process.env.QUINT_SEED ??= `0x${randomBytes(6).toString("hex")}`;
  const args = process.argv.slice(2);
  const settings = RUN_SETTINGS.filter(
    (name) => process.env[name] !== undefined,
  ).map((name) => `${name}=${shellQuote(process.env[name])}`);
  const repeatWith = (mbtArgs) =>
    [...settings, "pnpm mbt", ...mbtArgs.map(shellQuote)].join(" ");
  const repeat = repeatWith(args);
  console.log(`[mbt] Repeat the whole run: ${repeat}`);

  const { parseCLI, startVitest } = await import("vitest/node");
  const { filter, options } = parseCLI([
    "vitest",
    "run",
    "--config",
    "vitest.mbt.config.ts",
    ...args,
  ]);
  const vitest = await startVitest("test", filter, options);
  const { problems, stillRed, redFiles, notes } = judgeRun({
    modules: vitest.state.getTestModules().map(describeModule),
    unhandledErrors: vitest.state
      .getUnhandledErrors()
      .map((error) => error?.message ?? String(error)),
    knownRed: JSON.parse(
      readFileSync(path.join(REPOSITORY_ROOT, KNOWN_RED_FILE), "utf8"),
    ),
    traces: process.env.MBT_TRACES,
    steps: process.env.MBT_STEPS,
    filteredByName: options.testNamePattern !== undefined,
    fileExists: (file) => existsSync(path.join(REPOSITORY_ROOT, file)),
  });
  await vitest.close();

  const verdict = [
    ...notes,
    ...stillRed.map((label) => `Known red: ${label}`),
    ...problems,
    ...(redFiles.length === 0
      ? []
      : [`Repeat the red files: ${repeatWith(redFiles)}`, RED_ADVICE]),
    problems.length === 0
      ? "The model-based suite passes."
      : `The model-based suite fails. Repeat the whole run: ${repeat}`,
  ];
  console.log(`\n${verdict.map((line) => `[mbt] ${line}`).join("\n")}`);
  if (process.env.GITHUB_STEP_SUMMARY !== undefined) {
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `\`\`\`\n${verdict.join("\n")}\n\`\`\`\n`,
    );
  }
  // Vitest has already set a failure for the known red tests.
  process.exitCode = problems.length === 0 ? 0 : 1;
}

if (process.argv[1] === import.meta.filename) await main();
