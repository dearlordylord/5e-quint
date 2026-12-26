#!/usr/bin/env node
// Compiles the Quint spec of every runMbt() call into .quint-cache, so that the
// tests start with cache hits. It reads the calls from the source, because
// importing a test file costs far more than compiling its spec. Without
// arguments it reads every package; with file names it reads only those.

import { globSync, readFileSync } from "node:fs";
import path from "node:path";

import ts from "typescript";

import {
  compileMbtSpec,
  REPOSITORY_ROOT,
} from "../packages/shared/src/mbt-spec-cache.test-support.ts";

const CONCURRENCY = 4;
const RUNNER_MODULE = '"@dnd/shared/mbt-runner"';
const SPEC_OPTIONS = ["main", "init", "step", "invariants", "witnesses"];

class UnreadableOption extends Error {}

/**
 * The specs that the runMbt() calls in one test file compile, and the calls
 * whose options are known only when the test runs.
 */
export function readMbtSpecs(fileName, text) {
  const source = ts.createSourceFile(
    fileName,
    text,
    ts.ScriptTarget.Latest,
    true,
  );
  const constants = new Map();
  const calls = [];
  const unreadable = [];
  const reportUnreadable = (node, reason) => {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart());
    unreadable.push(`${fileName}:${line + 1}: ${reason}`);
  };
  const visit = (node) => {
    if (
      (ts.isVariableDeclaration(node) ||
        ts.isParameter(node) ||
        ts.isBindingElement(node)) &&
      ts.isIdentifier(node.name)
    ) {
      // Two declarations with one name need scopes to tell apart, so read neither.
      constants.set(
        node.name.text,
        constants.has(node.name.text) || !isConstant(node)
          ? undefined
          : node.initializer,
      );
    }
    if (ts.isIdentifier(node) && node.text === "runMbt") {
      const { parent } = node;
      if (ts.isCallExpression(parent) && parent.expression === node) {
        calls.push(parent);
      } else if (
        !ts.isImportSpecifier(parent) ||
        parent.propertyName !== undefined
      ) {
        reportUnreadable(
          node,
          "runMbt is renamed or passed on, so its calls are not read",
        );
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);

  const specs = [];
  for (const call of calls) {
    try {
      specs.push(...specsOfCall(call, path.dirname(fileName), constants));
    } catch (error) {
      if (!(error instanceof UnreadableOption)) throw error;
      reportUnreadable(call, error.message);
    }
  }
  return { specs, unreadable };
}

function isConstant(declaration) {
  return (
    ts.isVariableDeclaration(declaration) &&
    (declaration.parent.flags & ts.NodeFlags.Const) !== 0
  );
}

function specsOfCall(call, directory, constants) {
  const [argument] = call.arguments;
  if (argument === undefined || !ts.isObjectLiteralExpression(argument)) {
    throw new UnreadableOption("the argument is not an object literal");
  }
  const options = new Map();
  for (const property of argument.properties) {
    if (ts.isSpreadAssignment(property)) {
      throw new UnreadableOption("the options contain a spread");
    }
    options.set(
      property.name.getText(),
      ts.isPropertyAssignment(property) ? property.initializer : property.name,
    );
  }
  if (!options.has("spec")) throw new UnreadableOption("there is no spec");
  let specs = [{}];
  for (const name of ["spec", ...SPEC_OPTIONS]) {
    const expression = options.get(name);
    if (expression === undefined) continue;
    const values = possibleValues(expression, directory, constants);
    specs = specs.flatMap((spec) =>
      values.map((value) => ({ ...spec, [name]: value })),
    );
  }
  return specs;
}

/** Every value the expression can have, or UnreadableOption. */
function possibleValues(expression, directory, constants) {
  const read = (node) => possibleValues(node, directory, constants);
  if (ts.isStringLiteralLike(expression)) return [expression.text];
  if (ts.isConditionalExpression(expression)) {
    return [...read(expression.whenTrue), ...read(expression.whenFalse)];
  }
  if (ts.isArrayLiteralExpression(expression)) {
    return expression.elements
      .map(read)
      .reduce(
        (lists, values) =>
          lists.flatMap((list) => values.map((value) => [...list, value])),
        [[]],
      );
  }
  if (
    ts.isIdentifier(expression) &&
    constants.get(expression.text) !== undefined
  ) {
    return read(constants.get(expression.text));
  }
  if (ts.isCallExpression(expression)) {
    const callee = expression.expression.getText();
    const [base, file, ...rest] = expression.arguments;
    if (
      (callee === "mbtSpecPath" || callee === "path.resolve") &&
      base?.getText() === "import.meta.dirname" &&
      file !== undefined &&
      rest.length === 0
    ) {
      const parent = callee === "mbtSpecPath" ? ".." : ".";
      return read(file).map((name) => path.resolve(directory, parent, name));
    }
  }
  throw new UnreadableOption(
    `cannot read ${expression.getText().replace(/\s+/g, " ")}`,
  );
}

function filesThatCallTheRunner() {
  return globSync("packages/*/src/**/*.ts", { cwd: REPOSITORY_ROOT })
    .map((file) => path.join(REPOSITORY_ROOT, file))
    .filter((file) => readFileSync(file, "utf8").includes(RUNNER_MODULE))
    .sort();
}

async function main() {
  if (process.env.MBT_BACKEND === "typescript") {
    console.log("Spec cache skipped: MBT_BACKEND=typescript doesn't use it.");
    return;
  }
  const started = performance.now();
  const requested = process.argv.slice(2);
  const files =
    requested.length > 0
      ? requested.map((file) => path.resolve(file))
      : filesThatCallTheRunner();
  const specs = new Map();
  const unreadable = [];
  for (const file of files) {
    const calls = readMbtSpecs(file, readFileSync(file, "utf8"));
    for (const spec of calls.specs) specs.set(JSON.stringify(spec), spec);
    unreadable.push(...calls.unreadable);
  }

  let hits = 0;
  let compiled = 0;
  let failed = 0;
  const compile = async (spec) => {
    const { spec: file, ...options } = spec;
    const label = `${path.relative(REPOSITORY_ROOT, file)} ${JSON.stringify(options)}`;
    try {
      const { cacheHit } = await compileMbtSpec(spec);
      if (cacheHit) {
        hits += 1;
      } else {
        compiled += 1;
        console.log(`compiled ${label}`);
      }
    } catch (error) {
      failed += 1;
      console.error(`FAILED ${label}\n${error.message}`);
    }
  };

  const [first, ...queue] = specs.values();
  // Quint downloads a missing evaluator during a compile. Alone, the first
  // compile downloads it once.
  if (first !== undefined) await compile(first);
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let spec = queue.shift(); spec !== undefined; spec = queue.shift()) {
        await compile(spec);
      }
    }),
  );

  for (const call of unreadable) {
    console.warn(`Not warmed, compiled when the test runs. ${call}`);
  }
  console.log(
    `${specs.size} specs: ${hits} cached, ${compiled} compiled, ${failed} failed, in ${Math.round(performance.now() - started)} ms.`,
  );
  if (failed > 0) process.exitCode = 1;
}

if (process.argv[1] === import.meta.filename) await main();
