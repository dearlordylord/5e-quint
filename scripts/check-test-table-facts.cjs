#!/usr/bin/env node

// Reads test sources; runs no tests. A test that states a table fact by hand, or
// calls the engine's resolver directly, teaches the next author to do the same.
// Existing offenders are counted per file in the baseline, which only shrinks.
// The one way up is --refresh. It is for the integrator, who lands several
// branches together whose tests were written before they met this check; an
// author who is refused changes the test instead.
//
// An MBT driver calls the resolver through test support, and a fact moved to test
// support left the count. So MBT and test support files are read in every package,
// and there the resolver counts from whatever module it is imported. The test
// support of packages/mcp is left out: no MBT file uses it, and it answers through
// the tools, where the engine itself refuses a fact that nobody asked for.

const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const ts = require("typescript");

const ROOT = path.resolve(__dirname, "..");
const TEST_PACKAGES = ["battle-runtime", "character-battle-runtime", "mcp"];
const MBT_SUFFIX = ".mbt.test.ts";
const SUPPORT_SUFFIX = ".test-support.ts";
const ENGINE_PACKAGE = "@dnd/battle-runtime";
const ENGINE_SOURCE = "packages/battle-runtime/src/";
const FACT_TYPES_PATH = `${ENGINE_SOURCE}battle-state-execution.ts`;
const BASELINE_PATH = "scripts/check-test-table-facts.baseline.json";
const RESOLVERS = new Set(["resolveBattleSubject", "resolveBattleInterrupt"]);
const EXCEPTION_MARKER = "refused-fact";
const FACT_LISTS = new Set(["spatialFacts", "relationshipFacts"]);
// What the engine's holes call the properties that carry their requests.
const REQUEST_PROPERTY = /^(?:[a-z]\w*Requests?|questions)$/;
// Array methods that hand a callback one request of a list, or keep some.
const EACH_METHODS = new Set(["map", "flatMap", "forEach", "find"]);
const KEEPING_METHODS = new Set(["filter", "find", "slice", "at"]);
const USAGE = [
  "Usage: node scripts/check-test-table-facts.cjs [--shrink | --refresh]",
  "  --shrink   lower the listed counts to the real ones; never adds or raises one.",
  "  --refresh  for the integrator landing several branches together: rewrite the list",
  "             to the real counts and print every count that rises. Not for authors.",
].join("\n");
// One kind from each of several fact types. A moved or renamed type would
// otherwise stop counting its facts without a word.
const KNOWN_KINDS = [
  "attackTargetDistance",
  "attackRollTargetIsEnemy",
  "areaDifficultTerrain",
  "legalLanding",
];
const ASSERTION_MATCHERS = new Set([
  "toEqual",
  "toStrictEqual",
  "toMatchObject",
  "toContainEqual",
  "toHaveProperty",
  "toHaveBeenCalledWith",
  "toHaveBeenLastCalledWith",
  "objectContaining",
  "arrayContaining",
]);
const RULES = {
  handWrittenFacts: "table facts written by hand",
  directEngineImports: "imports of the engine's resolver",
};
const ADVICE = [
  "Do not write the fact or call the engine's resolver yourself. " +
    "Take the act from what the engine offers, as attackSubject does in packages/character-battle-runtime/src/sdk-integration.test-support.ts " +
    "(resolvedRuntimeSubject there resolves it), and answer only what the engine asks, as reportsAsAsked does in " +
    "packages/mcp/src/damage-reaction-answers.test-support.ts. A fact that spreads the hole's request and writes no `kind` after it, " +
    "such as { ...hole.targetSpatialFactRequest, targetId }, passes. If no helper answers your question yet, add one to test support that spreads the question's request. " +
    'See CONTRIBUTING.md: a play "volunteers no fact that they don\'t ask for".',
  "An MBT driver plays through settleBattleRuntimeTransaction, as packages/battle-runtime/src/blur-attack-roll-defense-lifecycle.mbt.test.ts does: " +
    "it refuses a fact that nobody asked for, and the resolver doesn't.",
  `Only a test that expects a wrong fact to be refused may write it, under a "// ${EXCEPTION_MARKER}: <reason>" line directly above the object.`,
  `Renamed a file? Rename its entry in ${BASELINE_PATH}.`,
].join("\n");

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

/** The fact shapes, unless a fact type this guard relies on has gone. */
function requiredFactShapes(source) {
  const shapes = factShapes(source);
  const missing = KNOWN_KINDS.filter((kind) => !shapes.has(kind));
  assert.equal(
    missing.length,
    0,
    `No fact type in ${FACT_TYPES_PATH} declares: ${missing.join(", ")}. ` +
      "Was a type renamed or moved? Point this guard at it; do not shrink the list.",
  );
  return shapes;
}

/** The object literals that are themselves elements of a fact list's value. */
function listEntries(node) {
  if (ts.isObjectLiteralExpression(node)) return [node];
  if (ts.isArrayLiteralExpression(node)) {
    return node.elements.flatMap(listEntries);
  }
  if (
    ts.isSpreadElement(node) ||
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node) ||
    ts.isNonNullExpression(node)
  ) {
    return listEntries(node.expression);
  }
  if (ts.isConditionalExpression(node)) {
    return [...listEntries(node.whenTrue), ...listEntries(node.whenFalse)];
  }
  if (ts.isBinaryExpression(node)) {
    return [...listEntries(node.left), ...listEntries(node.right)];
  }
  return [];
}

/** Whether the node is part of what an assertion expects. */
function isExpectedValue(node) {
  for (let child = node; child.parent !== undefined; child = child.parent) {
    const parent = child.parent;
    if (
      ts.isCallExpression(parent) &&
      ts.isPropertyAccessExpression(parent.expression) &&
      ASSERTION_MATCHERS.has(parent.expression.name.text) &&
      parent.arguments.includes(child)
    ) {
      return true;
    }
  }
  return false;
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

function unwrapped(node) {
  return ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node) ||
    ts.isNonNullExpression(node)
    ? unwrapped(node.expression)
    : node;
}

/** The identifier `name` within a declaration's name or destructuring pattern. */
function boundName(binding, name) {
  if (ts.isIdentifier(binding)) {
    return binding.text === name ? binding : undefined;
  }
  for (const element of binding.elements) {
    if (ts.isOmittedExpression(element)) continue;
    const found = boundName(element.name, name);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** The nearest variable or parameter that gives `use` its value. */
function declarationOf(use) {
  for (let scope = use.parent; scope !== undefined; scope = scope.parent) {
    const declarations = ts.isFunctionLike(scope)
      ? scope.parameters
      : ts.isBlock(scope) || ts.isSourceFile(scope)
        ? scope.statements
            .filter(ts.isVariableStatement)
            .flatMap((statement) => statement.declarationList.declarations)
        : ts.isForOfStatement(scope) &&
            ts.isVariableDeclarationList(scope.initializer)
          ? scope.initializer.declarations
          : [];
    for (const declaration of declarations) {
      const bound = boundName(declaration.name, use.text);
      if (bound !== undefined) return bound;
    }
  }
  return undefined;
}

/** Whether a bound identifier holds a request, or a list of requests. */
function bindsRequest(bound) {
  const parent = bound.parent;
  if (ts.isBindingElement(parent)) {
    const property = propertyName(parent.propertyName ?? parent.name);
    if (parent.dotDotDotToken === undefined && property !== undefined) {
      if (REQUEST_PROPERTY.test(property)) return true;
      if (ts.isObjectBindingPattern(parent.parent)) return false;
    }
    // A rest object, or an element of an array, comes from what is destructured.
    return bindsRequest(parent.parent);
  }
  // `bound` is now an identifier's declaration, or a whole pattern.
  const declaration = ts.isIdentifier(bound) ? parent : bound.parent;
  if (ts.isParameter(declaration)) {
    const callback = declaration.parent;
    const call = callback.parent;
    return (
      callback.parameters[0] === declaration &&
      ts.isCallExpression(call) &&
      call.arguments[0] === callback &&
      ts.isPropertyAccessExpression(call.expression) &&
      EACH_METHODS.has(call.expression.name.text) &&
      isRequest(call.expression.expression)
    );
  }
  if (!ts.isVariableDeclaration(declaration)) return false;
  const loop = declaration.parent.parent;
  if (ts.isForOfStatement(loop)) return isRequest(loop.expression);
  return (
    declaration.initializer !== undefined && isRequest(declaration.initializer)
  );
}

/**
 * Whether the expression is a request the engine put in a hole: decided by the
 * property it was read from, never by the name of a variable.
 */
function isRequest(expression) {
  const node = unwrapped(expression);
  if (ts.isPropertyAccessExpression(node)) {
    return REQUEST_PROPERTY.test(node.name.text);
  }
  if (ts.isElementAccessExpression(node)) return isRequest(node.expression);
  if (ts.isIdentifier(node)) {
    const bound = declarationOf(node);
    return bound !== undefined && bindsRequest(bound);
  }
  if (!ts.isCallExpression(node)) return false;
  const callee = node.expression;
  if (ts.isPropertyAccessExpression(callee)) {
    return (
      KEEPING_METHODS.has(callee.name.text) && isRequest(callee.expression)
    );
  }
  // Schema.decodeUnknownSync(schema)(hole.xRequest) reads the same request.
  return (
    ts.isCallExpression(callee) &&
    callee.expression.getText().includes("decodeUnknown") &&
    node.arguments.length === 1 &&
    isRequest(node.arguments[0])
  );
}

/** Whether a spread adds nothing beyond a request and plain properties. */
function spreadOfAnswer(expression) {
  const node = unwrapped(expression);
  if (ts.isConditionalExpression(node)) {
    return spreadOfAnswer(node.whenTrue) && spreadOfAnswer(node.whenFalse);
  }
  if (ts.isObjectLiteralExpression(node)) {
    // A `kind` in front of the request only names a request that has none; one
    // behind it could turn the answer into another fact.
    const firstRequest = node.properties.findIndex(
      (property) =>
        ts.isSpreadAssignment(property) && isRequest(property.expression),
    );
    return node.properties.every((property, index) =>
      ts.isSpreadAssignment(property)
        ? spreadOfAnswer(property.expression)
        : propertyName(property.name) !== "kind" || index < firstRequest,
    );
  }
  return isRequest(node);
}

/**
 * Whether a literal only answers a question's request: it spreads that request,
 * spreads no other fact, and writes no `kind` behind it.
 */
function answersRequest(node) {
  return (
    spreadOfAnswer(node) &&
    node.properties.some(
      (property) =>
        ts.isSpreadAssignment(property) && isRequest(property.expression),
    )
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

/** The names that a statement takes from another module, unless only as types. */
function namesTaken(statement) {
  if (ts.isImportDeclaration(statement)) {
    const clause = statement.importClause;
    const bindings = clause?.namedBindings;
    return !clause?.isTypeOnly && bindings && ts.isNamedImports(bindings)
      ? bindings.elements
      : [];
  }
  const clause = statement.exportClause;
  return !statement.isTypeOnly && clause && ts.isNamedExports(clause)
    ? clause.elements
    : [];
}

/**
 * The resolvers a file imports as values, or exports again: from the engine, and
 * in MBT and test support files from any module.
 */
function importedResolvers(relativePath, sourceFile) {
  const countsAnyModule =
    relativePath.endsWith(MBT_SUFFIX) || relativePath.endsWith(SUPPORT_SUFFIX);
  return sourceFile.statements.flatMap((statement) => {
    if (
      !ts.isImportDeclaration(statement) &&
      !ts.isExportDeclaration(statement)
    ) {
      return [];
    }
    const specifier = statement.moduleSpecifier?.text;
    if (
      specifier === undefined ||
      !(countsAnyModule || isEngineSpecifier(relativePath, specifier))
    ) {
      return [];
    }
    return namesTaken(statement).filter(
      (element) =>
        !element.isTypeOnly &&
        RESOLVERS.has((element.propertyName ?? element.name).text),
    );
  });
}

function inspect(relativePath, source, shapes) {
  const sourceFile = parse(relativePath, source);
  const lines = source.split("\n");
  const lineOf = (node) =>
    sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line;
  const usedExceptions = new Set();
  const handWrittenFacts = [];
  const entries = new Set();
  const facts = new Set();
  const isInsideFact = (node) =>
    node.parent !== undefined &&
    (facts.has(node.parent) || isInsideFact(node.parent));
  // Parents are visited first, so a list's entries and an enclosing fact are
  // known by the time a literal is judged.
  visit(sourceFile, (node) => {
    if (
      (ts.isPropertyAssignment(node) || ts.isVariableDeclaration(node)) &&
      node.initializer !== undefined &&
      FACT_LISTS.has(propertyName(node.name))
    ) {
      for (const entry of listEntries(node.initializer)) entries.add(entry);
    }
    if (
      !ts.isObjectLiteralExpression(node) ||
      !(entries.has(node) || isHandWrittenFact(node, shapes)) ||
      isExpectedValue(node) ||
      isInsideFact(node) ||
      answersRequest(node)
    ) {
      return;
    }
    facts.add(node);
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
        `${relativePath}:${index + 1}: this exception covers no table fact. ` +
          `It belongs on the line directly above the fact's opening "{"; move it there or remove it.`,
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
    exceptions: usedExceptions.size,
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
              `${file}: ${lines.length} ${RULES[rule]}, ${allowed} listed. ` +
                `${lines.length === 0 ? "Delete" : "Lower"} the line "${file}": ${allowed} under "${rule}" in ${BASELINE_PATH}, ` +
                `or run "pnpm check:test-table-facts --shrink".`,
            ];
      });
  });
}

/** The list as it is written: one entry per line, sorted by file. */
function baselineText(baseline) {
  const sorted = Object.fromEntries(
    Object.keys(RULES).map((rule) => [
      rule,
      Object.fromEntries(
        Object.entries(baseline[rule] ?? {}).sort(([left], [right]) =>
          left < right ? -1 : 1,
        ),
      ),
    ]),
  );
  return `${JSON.stringify(sorted, null, 2)}\n`;
}

/** A merge can leave a file listed twice, of which JSON keeps only the last. */
function layoutFailures(text) {
  return text === baselineText(JSON.parse(text))
    ? []
    : [
        `${BASELINE_PATH} must hold one line per file, sorted, and no file twice. ` +
          'Run "pnpm check:test-table-facts --shrink".',
      ];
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

/** The list as the tree stands, with every count that goes up against it. */
function refreshed(baseline, lineNumbers) {
  const list = {};
  const lines = [];
  for (const [rule, description] of Object.entries(RULES)) {
    list[rule] = Object.fromEntries(
      Object.keys(lineNumbers[rule])
        .sort()
        .map((file) => [file, lineNumbers[rule][file].length]),
    );
    for (const [file, count] of Object.entries(list[rule])) {
      const before = baseline[rule]?.[file] ?? 0;
      if (count > before) {
        lines.push(`${file}: ${description} rise from ${before} to ${count}.`);
      }
    }
    const total = (counts) =>
      Object.values(counts).reduce((sum, count) => sum + count, 0);
    lines.push(
      `Total ${description}: ${total(baseline[rule] ?? {})} listed before, ${total(list[rule])} now.`,
    );
  }
  return { list, text: lines.join("\n") };
}

/** What the check prints. The advice is only for something newly written. */
function report(text, { lineNumbers, badExceptions, exceptions }) {
  const baseline = JSON.parse(text);
  const failures = [
    ...layoutFailures(text),
    ...baselineFailures(baseline, lineNumbers),
    ...badExceptions,
  ];
  if (failures.length === 0) {
    return {
      passed: true,
      text: `Test table facts: nothing new. ${EXCEPTION_MARKER} exceptions: ${exceptions}.`,
    };
  }
  const added = Object.keys(RULES).some((rule) =>
    Object.entries(lineNumbers[rule]).some(
      ([file, lines]) => lines.length > (baseline[rule]?.[file] ?? 0),
    ),
  );
  return {
    passed: false,
    text: [
      ...failures,
      ...(added || badExceptions.length > 0 ? ["", ADVICE] : []),
    ].join("\n"),
  };
}

function isScanned(file) {
  const packageName = file.split("/")[1];
  if (file.endsWith(MBT_SUFFIX)) return true;
  return file.endsWith(SUPPORT_SUFFIX)
    ? packageName !== "mcp"
    : file.endsWith(".test.ts") && TEST_PACKAGES.includes(packageName);
}

function scannedFiles(directory) {
  return fs
    .readdirSync(path.join(ROOT, directory), { withFileTypes: true })
    .flatMap((entry) => {
      const file = `${directory}/${entry.name}`;
      if (entry.isDirectory()) {
        return entry.name === "node_modules" || entry.name === "dist"
          ? []
          : scannedFiles(file);
      }
      return isScanned(file) ? [file] : [];
    });
}

function scan() {
  const shapes = requiredFactShapes(
    fs.readFileSync(path.join(ROOT, FACT_TYPES_PATH), "utf8"),
  );
  const lineNumbers = { handWrittenFacts: {}, directEngineImports: {} };
  const badExceptions = [];
  let exceptions = 0;
  for (const file of scannedFiles("packages")) {
    const source = fs.readFileSync(path.join(ROOT, file), "utf8");
    const result = inspect(file, source, shapes);
    for (const rule of Object.keys(RULES)) {
      if (result[rule].length > 0) lineNumbers[rule][file] = result[rule];
    }
    badExceptions.push(...result.badExceptions);
    exceptions += result.exceptions;
  }
  return { lineNumbers, badExceptions, exceptions };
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

  // A renamed type takes its kind with it.
  const types = (distanceName) =>
    KNOWN_KINDS.map(
      (kind, index) =>
        `type ${index === 0 ? distanceName : `T${index}Fact`} = { readonly kind: "${kind}" };`,
    ).join("\n");
  assert.equal(requiredFactShapes(types("T0Fact")).size, KNOWN_KINDS.length);
  assert.throws(
    () => requiredFactShapes(types("T0Report")),
    /attackTargetDistance/,
  );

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

  // Every element of a fact list is a fact, however it is written.
  for (const list of ["spatialFacts", "relationshipFacts"]) {
    assert.deepEqual(
      facts(`fill({ ${list}: [{ ...near, feet: 5 }, { kind: reach }, {}] });`),
      [1, 1, 1],
    );
  }
  assert.deepEqual(
    facts(
      "const spatialFacts = far ? [] : ([...(near ? [{ ...a }] : []), { ...b } as const] satisfies F);",
    ),
    [1, 1],
  );
  assert.deepEqual(
    facts(
      'fill({ spatialFacts: [{ kind: "cover", by: { kind: "cover" }, at: { x } }] });',
    ),
    [1],
  );

  // What an assertion expects is not a fact the test tells the engine.
  assert.deepEqual(
    facts(
      [
        'expect(r).toMatchObject({ kind: "cover" });',
        "expect(r).toEqual({ spatialFacts: [{ targetId }] });",
        'expect(r).toContainEqual(expect.objectContaining({ kind: "cover" }));',
        'expect(resolve({ spatialFacts: [{ kind: "cover" }] })).toEqual(x);',
      ].join("\n"),
    ),
    [4],
  );

  // A literal that only answers the question's own request passes.
  const answers = (source) => assert.deepEqual(facts(source), [], source);
  const counts = (source) => assert.deepEqual(facts(source), [1], source);
  for (const source of [
    "fill({ spatialFacts: [{ ...hole.targetSpatialFactRequest, targetId }] });",
    "fill({ spatialFacts: [{ ...(sphere.sphereFactRequest as Json)!, targetIds }] });",
    "fill({ spatialFacts: [{ ...hole.reactionRangeFactRequests?.[0], targetId }] });",
    "fill({ spatialFacts: [{ ...Schema.decodeUnknownSync(S)(hole.sightRequest), targetId }] });",
    "fill({ spatialFacts: [{ ...hole.sightRequest, ...(far ? { feet: 5 } : {}) }] });",
    "const asked = hole.sightRequest; fill({ spatialFacts: [{ ...asked, targetId }] });",
    'fill({ spatialFacts: [{ kind: "near", ...hole.sightRequest, targetId }] });',
    "const { sightRequest: asked } = hole; fill({ spatialFacts: [{ ...asked }] });",
    "const { feet, ...rest } = hole.sightRequest; fill({ spatialFacts: [{ ...rest }] });",
    "const [first] = hole.rangeRequests; fill({ spatialFacts: [{ ...first }] });",
    "for (const one of hole.rangeRequests) fill({ spatialFacts: [{ ...one }] });",
    "hole.rangeRequests.map((one) => ({ spatialFacts: [{ ...one, targetId }] }));",
    "hole.questions.slice(1).map(({ id, ...rest }) => fill({ relationshipFacts: [{ ...rest }] }));",
  ]) {
    answers(source);
  }
  for (const source of [
    // Another fact, or something a variable merely calls a request.
    "fill({ spatialFacts: [{ ...near, targetId }] });",
    "fill({ spatialFacts: [{ ...request, targetId }] });",
    "const request = nearRequest(); fill({ spatialFacts: [{ ...request }] });",
    "const help = (request) => fill({ spatialFacts: [{ ...request }] });",
    "others.map((request) => ({ spatialFacts: [{ ...request }] }));",
    "const { sight: sightRequest } = hole; fill({ spatialFacts: [{ ...sightRequest }] });",
    "fill({ spatialFacts: [{ ...hole.attack.selection, targetId }] });",
    "fill({ spatialFacts: [{ ...attackFact(hole.sightRequest), targetId }] });",
    // A request with a fact spread beside it, or with a `kind` written anew.
    "fill({ spatialFacts: [{ ...hole.sightRequest, ...near }] });",
    'fill({ spatialFacts: [{ ...hole.sightRequest, kind: "cover" }] });',
    'fill({ spatialFacts: [{ kind: "cover", ...near, ...hole.sightRequest }] });',
    'fill({ spatialFacts: [{ ...hole.sightRequest, ...(far ? { kind: "cover" } : {}) }] });',
    'const { kind, ...rest } = hole.sightRequest; const a = { ...rest, kind: "cover" };',
    // The binding in scope decides, not another one of the same name.
    "const one = hole.sightRequest; { const one = near; fill({ spatialFacts: [{ ...one }] }); }",
  ]) {
    counts(source);
  }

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
    /covers no table fact\. It belongs on the line directly above/,
  );
  assert.equal(excepted.exceptions, 1);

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
  assert.equal(
    imports('export { resolveBattleSubject } from "@dnd/battle-runtime";'),
    1,
  );
  // An MBT driver or its support gets no resolver through test support either.
  for (const name of ["a.mbt.test.ts", "a.test-support.ts"]) {
    const driver = `packages/battle-runtime/src/${name}`;
    const from = '"./battle-runtime.test-support.ts";';
    assert.equal(
      imports(`import { resolveBattleSubject as r } from ${from}`, driver),
      1,
    );
    assert.equal(
      imports(`export { resolveBattleInterrupt as r } from ${from}`, driver),
      1,
    );
    assert.equal(
      imports(`import type { resolveBattleSubject } from ${from}`, driver),
      0,
    );
    assert.equal(
      imports(`import { settleBattleRuntimeTransaction } from ${from}`, driver),
      0,
    );
    assert.deepEqual(
      inspect(driver, 'const a = { kind: "cover" };', shapes).handWrittenFacts,
      [1],
    );
  }

  const scanned = {
    "packages/battle-runtime/src/a.mbt.test.ts": true,
    "packages/character-sheet-runtime/src/a.mbt.test.ts": true,
    "packages/battle-runtime/src/a.test-support.ts": true,
    "packages/battle-runtime/src/a.qnt-replay.test-support.ts": true,
    "packages/mcp/src/a.test.ts": true,
    "packages/mcp/src/a.test-support.ts": false,
    "packages/character-sheet-runtime/src/a.test.ts": false,
    "packages/battle-runtime/src/a.ts": false,
  };
  for (const [name, expected] of Object.entries(scanned)) {
    assert.equal(isScanned(name), expected, name);
  }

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
  // A stale entry names the line to edit and its file.
  const stale = baselineFailures(baseline, found({ a: [1] }));
  assert.equal(stale.length, 2);
  for (const [index, edit] of [
    'Lower the line "a": 2',
    'Delete the line "gone": 1',
  ].entries()) {
    assert.ok(
      stale[index].includes(
        `${edit} under "handWrittenFacts" in ${BASELINE_PATH}, or run`,
      ),
    );
  }

  assert.deepEqual(layoutFailures(baselineText(baseline)), []);
  assert.equal(
    baselineText({ handWrittenFacts: { b: 1, a: 2 } }),
    baselineText({ handWrittenFacts: { a: 2, b: 1 } }),
  );
  for (const broken of [
    baselineText(baseline).replace('"gone"', '"a"'),
    baselineText(baseline).replace('"gone"', '"Gone"'),
    JSON.stringify(baseline),
  ]) {
    assert.match(
      layoutFailures(broken)[0],
      /baseline\.json must hold one line/,
    );
  }

  assert.deepEqual(
    shrunk(baseline, found({ a: [1, 2, 3], new: [1] })).handWrittenFacts,
    { a: 2 },
  );

  const refresh = refreshed(baseline, found({ new: [1], a: [1, 2, 3] }));
  assert.deepEqual(refresh.list.handWrittenFacts, { a: 3, new: 1 });
  assert.match(refresh.text, /^a: .* rise from 2 to 3\.$/m);
  assert.match(refresh.text, /^new: .* rise from 0 to 1\.$/m);
  assert.doesNotMatch(refresh.text, /^gone:/m);
  assert.match(refresh.text, /by hand: 3 listed before, 4 now\./);

  const said = (counts) =>
    report(baselineText(baseline), {
      lineNumbers: found(counts),
      badExceptions: [],
      exceptions: 3,
    });
  const added = said({ a: [1, 2, 3], gone: [3] }).text;
  assert.match(added, /attackSubject .*reportsAsAsked /);
  assert.match(added, /Renamed a file\? Rename its entry/);
  assert.doesNotMatch(added, /--refresh/);
  assert.doesNotMatch(said({ a: [1], gone: [3] }).text, /attackSubject/);
  assert.match(said({ a: [1, 2], gone: [3] }).text, /exceptions: 3\./);
}

function main(args) {
  runSelfTest();
  const [option, ...extra] = args;
  if (option === "--help") return console.log(USAGE);
  if (![undefined, "--shrink", "--refresh"].includes(option) || extra.length) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }
  const baselinePath = path.join(ROOT, BASELINE_PATH);
  let text = fs.readFileSync(baselinePath, "utf8");
  const baseline = JSON.parse(text);
  // Throws when a named fact type is gone, before either option writes.
  const scanned = scan();
  const write = (list) => {
    text = baselineText(list);
    fs.writeFileSync(baselinePath, text);
  };
  if (option === "--shrink") write(shrunk(baseline, scanned.lineNumbers));
  if (option === "--refresh") {
    const refresh = refreshed(baseline, scanned.lineNumbers);
    write(refresh.list);
    console.log(refresh.text);
  }
  const result = report(text, scanned);
  if (result.passed) {
    console.log(result.text);
  } else {
    console.error(result.text);
    process.exitCode = 1;
  }
}

main(process.argv.slice(2));
