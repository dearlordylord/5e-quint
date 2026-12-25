#!/usr/bin/env node

// Reads test sources; runs no tests. A test that states a table fact by hand, or
// calls the engine's resolver directly, teaches the next author to do the same.
// Existing offenders are counted per file in the baseline, which only shrinks.

const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const ts = require("typescript");

const ROOT = path.resolve(__dirname, "..");
const PACKAGES = ["battle-runtime", "character-battle-runtime", "mcp"];
const ENGINE_PACKAGE = "@dnd/battle-runtime";
const ENGINE_SOURCE = "packages/battle-runtime/src/";
const FACT_TYPES_PATH = `${ENGINE_SOURCE}battle-state-execution.ts`;
const BASELINE_PATH = "scripts/check-test-table-facts.baseline.json";
const RESOLVERS = new Set(["resolveBattleSubject", "resolveBattleInterrupt"]);
const EXCEPTION_MARKER = "refused-fact";
const RULES = {
  handWrittenFacts: "table facts written by hand",
  directEngineImports: "direct imports of the engine's resolver",
};
const ADVICE =
  "Let test support answer the engine's question instead of stating the fact or calling the engine yourself. " +
  `Only a test that expects a wrong fact to be refused may write it, under a "// ${EXCEPTION_MARKER}: <reason>" line directly above the object.`;

function parse(fileName, source) {
  return ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
}

function visit(node, visitor) {
  visitor(node);
  ts.forEachChild(node, (child) => visit(child, visitor));
}

function propertyName(node) {
  return node !== undefined &&
    (ts.isIdentifier(node) || ts.isStringLiteralLike(node))
    ? node.text
    : undefined;
}

/**
 * Every `kind` of every `...Fact` type declared in the engine's state types,
 * with the properties that variant requires. The required properties tell a
 * fact apart from a question, a hole or a filter that shares its `kind`.
 */
function factShapes(source) {
  const sourceFile = parse(FACT_TYPES_PATH, source);
  const aliases = new Map(
    sourceFile.statements
      .filter(ts.isTypeAliasDeclaration)
      .map((alias) => [alias.name.text, alias.type]),
  );

  // Extract and Exclude aliases, and names imported from other files, add no
  // kind of their own here.
  function variants(type, seen) {
    if (ts.isParenthesizedTypeNode(type)) return variants(type.type, seen);
    if (ts.isUnionTypeNode(type)) {
      return type.types.flatMap((member) => variants(member, seen));
    }
    if (ts.isIntersectionTypeNode(type)) {
      return type.types.reduce(
        (merged, member) =>
          merged.flatMap((left) =>
            variants(member, seen).map((right) => ({
              kinds: [...left.kinds, ...right.kinds],
              required: [...left.required, ...right.required],
            })),
          ),
        [{ kinds: [], required: [] }],
      );
    }
    if (ts.isTypeLiteralNode(type)) {
      const properties = type.members.filter(ts.isPropertySignature);
      const kind = properties.find(
        (property) => propertyName(property.name) === "kind",
      )?.type;
      const kindTypes =
        kind === undefined
          ? []
          : ts.isUnionTypeNode(kind)
            ? kind.types
            : [kind];
      return [
        {
          kinds: kindTypes.flatMap((member) =>
            ts.isLiteralTypeNode(member) && ts.isStringLiteral(member.literal)
              ? [member.literal.text]
              : [],
          ),
          required: properties
            .filter((property) => property.questionToken === undefined)
            .map((property) => propertyName(property.name)),
        },
      ];
    }
    if (ts.isTypeReferenceNode(type)) {
      const name = type.typeName.getText(sourceFile);
      if (aliases.has(name) && !seen.has(name)) {
        return variants(aliases.get(name), new Set([...seen, name]));
      }
    }
    return [{ kinds: [], required: [] }];
  }

  const shapes = new Map();
  for (const [name, type] of aliases) {
    if (!name.endsWith("Fact")) continue;
    for (const variant of variants(type, new Set([name]))) {
      for (const kind of variant.kinds) {
        shapes.set(kind, [...(shapes.get(kind) ?? []), variant.required]);
      }
    }
  }
  return shapes;
}

/** The string values an initializer such as `"a" as const` can have. */
function stringValues(node) {
  if (ts.isStringLiteralLike(node)) return [node.text];
  if (
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node) ||
    ts.isParenthesizedExpression(node)
  ) {
    return stringValues(node.expression);
  }
  if (ts.isConditionalExpression(node)) {
    return [...stringValues(node.whenTrue), ...stringValues(node.whenFalse)];
  }
  return [];
}

function isHandWrittenFact(node, shapes) {
  const names = new Set();
  let kinds = [];
  let spreads = false;
  for (const property of node.properties) {
    if (ts.isSpreadAssignment(property)) {
      spreads = true;
      continue;
    }
    const name = propertyName(property.name);
    names.add(name);
    if (name === "kind" && ts.isPropertyAssignment(property)) {
      kinds = stringValues(property.initializer);
    }
  }
  return kinds.some((kind) =>
    shapes
      .get(kind)
      ?.some((required) => spreads || required.every((key) => names.has(key))),
  );
}

/** The line of the exception comment directly above `line`, if there is one. */
function exceptionAbove(lines, line) {
  for (let index = line - 1; index >= 0; index -= 1) {
    const text = lines[index].trim();
    if (!text.startsWith("//")) return undefined;
    if (text.includes(EXCEPTION_MARKER)) return index;
  }
  return undefined;
}

function isEngineSpecifier(relativePath, specifier) {
  if (specifier === ENGINE_PACKAGE) return true;
  if (!specifier.startsWith(".")) return false;
  const target = path.posix.join(path.posix.dirname(relativePath), specifier);
  return target.startsWith(ENGINE_SOURCE) && !target.includes(".test-support");
}

/** The resolvers a statement takes from the engine, as values. */
function importedResolvers(relativePath, sourceFile) {
  const found = [];
  const namespaces = new Set();
  for (const statement of sourceFile.statements) {
    const isImport = ts.isImportDeclaration(statement);
    if (
      !(isImport || ts.isExportDeclaration(statement)) ||
      statement.moduleSpecifier === undefined ||
      !isEngineSpecifier(relativePath, statement.moduleSpecifier.text)
    ) {
      continue;
    }
    const clause = isImport ? statement.importClause : statement;
    if (clause === undefined || clause.isTypeOnly) continue;
    const bindings = isImport ? clause.namedBindings : clause.exportClause;
    if (bindings === undefined) continue;
    if (ts.isNamespaceImport(bindings)) {
      namespaces.add(bindings.name.text);
    } else if (ts.isNamedImports(bindings) || ts.isNamedExports(bindings)) {
      found.push(
        ...bindings.elements.filter(
          (element) =>
            !element.isTypeOnly &&
            RESOLVERS.has((element.propertyName ?? element.name).text),
        ),
      );
    }
  }
  visit(sourceFile, (node) => {
    if (
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      namespaces.has(node.expression.text) &&
      RESOLVERS.has(node.name.text)
    ) {
      found.push(node);
    }
  });
  return found;
}

function inspect(relativePath, source, shapes) {
  const sourceFile = parse(relativePath, source);
  const lines = source.split("\n");
  const lineOf = (node) =>
    sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line;
  const usedExceptions = new Set();
  const handWrittenFacts = [];
  visit(sourceFile, (node) => {
    if (
      !ts.isObjectLiteralExpression(node) ||
      !isHandWrittenFact(node, shapes)
    ) {
      return;
    }
    const exception = exceptionAbove(lines, lineOf(node));
    if (exception === undefined) handWrittenFacts.push(lineOf(node) + 1);
    else usedExceptions.add(exception);
  });
  const reason = new RegExp(`^\\s*// ${EXCEPTION_MARKER}: \\S`);
  const badExceptions = lines.flatMap((text, index) => {
    if (!text.trim().startsWith("//") || !text.includes(EXCEPTION_MARKER)) {
      return [];
    }
    if (!usedExceptions.has(index)) {
      return [
        `${relativePath}:${index + 1}: this exception covers no table fact; remove it.`,
      ];
    }
    return reason.test(text)
      ? []
      : [
          `${relativePath}:${index + 1}: write the exception as "// ${EXCEPTION_MARKER}: <reason>".`,
        ];
  });
  return {
    handWrittenFacts,
    directEngineImports: importedResolvers(relativePath, sourceFile).map(
      (node) => lineOf(node) + 1,
    ),
    badExceptions,
  };
}

/** A count may only match its listed value; a lower one must be written down. */
function baselineFailures(baseline, lineNumbers) {
  return Object.keys(RULES).flatMap((rule) => {
    const listed = baseline[rule] ?? {};
    const found = lineNumbers[rule];
    return [...new Set([...Object.keys(listed), ...Object.keys(found)])]
      .sort()
      .flatMap((file) => {
        const allowed = listed[file] ?? 0;
        const lines = found[file] ?? [];
        if (lines.length === allowed) return [];
        return lines.length > allowed
          ? [
              `${file}: ${lines.length} ${RULES[rule]}, ${allowed} allowed (lines ${lines.join(", ")}).`,
            ]
          : [
              `${file}: ${lines.length} ${RULES[rule]}, ${allowed} listed. Run "pnpm check:test-table-facts --shrink".`,
            ];
      });
  });
}

/** The listed counts, lowered to the real ones. Never adds or raises one. */
function shrunk(baseline, lineNumbers) {
  return Object.fromEntries(
    Object.keys(RULES).map((rule) => [
      rule,
      Object.fromEntries(
        Object.entries(baseline[rule] ?? {}).flatMap(([file, allowed]) => {
          const count = Math.min(allowed, lineNumbers[rule][file]?.length ?? 0);
          return count > 0 ? [[file, count]] : [];
        }),
      ),
    ]),
  );
}

function testFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "node_modules" || entry.name === "dist"
        ? []
        : testFiles(absolutePath);
    }
    return entry.name.endsWith(".test.ts") &&
      !entry.name.endsWith(".mbt.test.ts")
      ? [absolutePath]
      : [];
  });
}

function scan() {
  const shapes = factShapes(
    fs.readFileSync(path.join(ROOT, FACT_TYPES_PATH), "utf8"),
  );
  assert.ok(shapes.size > 0, `No fact types found in ${FACT_TYPES_PATH}.`);
  const lineNumbers = { handWrittenFacts: {}, directEngineImports: {} };
  const badExceptions = [];
  for (const absolutePath of PACKAGES.flatMap((name) =>
    testFiles(path.join(ROOT, "packages", name)),
  )) {
    const file = path.relative(ROOT, absolutePath).replaceAll("\\", "/");
    const result = inspect(file, fs.readFileSync(absolutePath, "utf8"), shapes);
    for (const rule of Object.keys(RULES)) {
      if (result[rule].length > 0) lineNumbers[rule][file] = result[rule];
    }
    badExceptions.push(...result.badExceptions);
  }
  return { lineNumbers, badExceptions };
}

function runSelfTest() {
  const shapes = factShapes(`
    export type BattleTargetSpatialFact =
      | { readonly kind: "distance"; readonly targetId: Id; readonly feet: Feet }
      | { readonly kind: "cover"; readonly degree?: Degree };
    export type BattleNarrowFact = Extract<BattleTargetSpatialFact, { kind: "cover" }>;
    export type BattleJumpFact = Base & { readonly kind: "landing" };
    export type BattleHole = { readonly kind: "targetChoice" };
  `);
  assert.deepEqual([...shapes.keys()], ["distance", "cover", "landing"]);

  const file = "packages/mcp/src/a.test.ts";
  const facts = (source) => inspect(file, source, shapes).handWrittenFacts;
  assert.deepEqual(
    facts('const a = { kind: "distance", targetId, feet: 5 };'),
    [1],
  );
  assert.deepEqual(facts('const a = [{ kind: "cover" as const }];'), [1]);
  assert.deepEqual(facts('const a = { ...near, kind: "distance" };'), [1]);
  // A question, a filter or a hole that shares the kind is not a fact.
  assert.deepEqual(facts('const a = { kind: "distance", targetId };'), []);
  assert.deepEqual(facts('const a = { kind: "targetChoice" };'), []);

  const excepted = inspect(
    file,
    '// refused-fact: the target is out of reach.\nconst a = { kind: "cover" };',
    shapes,
  );
  assert.deepEqual(excepted.handWrittenFacts, []);
  assert.deepEqual(excepted.badExceptions, []);
  assert.match(
    inspect(file, '// refused-fact\nconst a = { kind: "cover" };', shapes)
      .badExceptions[0],
    /<reason>/,
  );
  assert.match(
    inspect(file, "// refused-fact: nothing here.\nconst a = 1;", shapes)
      .badExceptions[0],
    /covers no table fact/,
  );

  const imports = (source, from = file) =>
    inspect(from, source, shapes).directEngineImports.length;
  assert.equal(
    imports(
      'import { resolveBattleSubject, resolveBattleInterrupt as r } from "@dnd/battle-runtime";',
    ),
    2,
  );
  assert.equal(
    imports(
      'import { resolveBattleSubject } from "../index.ts";',
      "packages/battle-runtime/src/battle-reducer/a.test.ts",
    ),
    1,
  );
  assert.equal(
    imports(
      'import * as engine from "@dnd/battle-runtime";\nengine.resolveBattleSubject(input);',
    ),
    1,
  );
  assert.equal(
    imports(
      'import { resolveBattleSubject } from "./battle-runtime.test-support.ts";',
      "packages/battle-runtime/src/a.test.ts",
    ),
    0,
  );
  assert.equal(
    imports('import type { resolveBattleSubject } from "@dnd/battle-runtime";'),
    0,
  );
  assert.equal(
    imports('import { resolveBattleSubject } from "./index.ts";'),
    0,
  );

  const baseline = { handWrittenFacts: { a: 2, gone: 1 } };
  const found = (counts) => ({
    handWrittenFacts: counts,
    directEngineImports: {},
  });
  assert.deepEqual(
    baselineFailures(baseline, found({ a: [1, 2], gone: [3] })),
    [],
  );
  assert.equal(
    baselineFailures(baseline, found({ a: [1, 2, 3], gone: [3], new: [1] }))
      .length,
    2,
  );
  assert.equal(baselineFailures(baseline, found({ a: [1] })).length, 2);
  assert.deepEqual(
    shrunk(baseline, found({ a: [1, 2, 3], new: [1] })).handWrittenFacts,
    { a: 2 },
  );
}

function main(args) {
  runSelfTest();
  const unknown = args.filter((arg) => arg !== "--shrink");
  assert.equal(unknown.length, 0, `Unknown arguments: ${unknown.join(" ")}`);
  const baselinePath = path.join(ROOT, BASELINE_PATH);
  let baseline = JSON.parse(fs.readFileSync(baselinePath, "utf8"));
  const { lineNumbers, badExceptions } = scan();
  if (args.includes("--shrink")) {
    baseline = shrunk(baseline, lineNumbers);
    fs.writeFileSync(baselinePath, `${JSON.stringify(baseline, null, 2)}\n`);
  }
  const failures = [
    ...baselineFailures(baseline, lineNumbers),
    ...badExceptions,
  ];
  if (failures.length > 0) {
    console.error([...failures, "", ADVICE].join("\n"));
    process.exitCode = 1;
  }
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { scan };
