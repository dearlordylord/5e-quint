// Which names hand the engine's resolver whatever facts their caller wrote, and
// which files import them. The names are read from the source, not listed here:
// the engine's own entry points, then every export of a test support file that
// takes the caller's fills and calls one of them, directly or through other
// functions of its file. An export under another name counts as well.
//
// Not followed: an entry point in an engine module that is not named below, a
// function that a helper returns under a type of its own, and fills whose type is
// imported under a name that does not end in Fill, Fills, Facts or ResolutionInput.
// Nor are fills hidden in a type parameter, as in withHitOrder, or an entry point
// whose result type has another name, as resolveFlySpeedGrantEndFallCleanup's has.
// Nor are an exported object or class that holds such a function, a helper in a file
// without one of the two test suffixes, and `await import()`.

const path = require("node:path");
const assert = require("node:assert/strict");
const ts = require("typescript");

const MBT_SUFFIX = ".mbt.test.ts";
const SUPPORT_SUFFIX = ".test-support.ts";
const ENGINE_PACKAGE = "@dnd/battle-runtime";
const ENGINE_DIRECTORY = "packages/battle-runtime/";
const ENGINE_SOURCE = `${ENGINE_DIRECTORY}src/`;
const ENTRY_MODULES = [
  `${ENGINE_SOURCE}battle-session-execution.ts`,
  `${ENGINE_SOURCE}battle-execution-composition.ts`,
];
// All of them: one that is moved or renamed would otherwise stop counting, and the
// check would advise --shrink.
const KNOWN_ENTRY_POINTS = [
  "resolveBattleSubject",
  "resolveBattleInterrupt",
  "endTurn",
  "resolveBattleRuntimeSubject",
  "resolveBattleRuntimeSubjectForReplay",
  "resolveBattleRuntimeSubjectWithTableD20TestCircumstances",
  "resolveBattleRuntimeInterrupt",
  "endBattleRuntimeTurn",
  "endBattleRuntimeTurnWithTableD20TestCircumstances",
  "openCreatureFallsRuntimeInterruptWindow",
  "resolveAdmittedBattleSubject",
  "completeContinuedBattleSubject",
  "resolveBattleInterruptForRuntimeSession",
  "resolveAdmittedCompanionReappearanceSubject",
  "deliverTouchSpellThroughSpawnedCompanion",
  "shareSpawnedCompanionSenses",
  "openCreatureFallsInterruptWindow",
  "resolveReplayContinuationFromState",
];
const TAKES_FILLS = /\b(?:\w*Fills?|fills?|[A-Z]\w*Facts|\w*ResolutionInput)\b/;
// The input of a resolver, but not one property of it, such as [0]["actorId"].
const RESOLVER_INPUT =
  /Parameters<\s*typeof (\w+)\s*>(?!\s*\[\s*\d+\s*\]\s*\[)/g;

function visit(node, visitor) {
  visitor(node);
  ts.forEachChild(node, (child) => visit(child, visitor));
}

function isExported(statement) {
  return (
    statement.modifiers?.some(
      ({ kind }) => kind === ts.SyntaxKind.ExportKeyword,
    ) ?? false
  );
}

/** The exported functions of an engine module that return a resolution. */
function entryPoints(sourceFile) {
  return sourceFile.statements
    .filter(
      (statement) =>
        ts.isFunctionDeclaration(statement) &&
        isExported(statement) &&
        /ResolutionResult\b/.test(statement.type?.getText(sourceFile) ?? ""),
    )
    .map(({ name }) => name.text);
}

/** The entry points, unless one that this guard relies on has gone. */
function requiredEntryPoints(sourceFiles) {
  const names = new Set(sourceFiles.flatMap(entryPoints));
  const missing = KNOWN_ENTRY_POINTS.filter((name) => !names.has(name));
  assert.equal(
    missing.length,
    0,
    `No longer exported from ${ENTRY_MODULES.join(" or ")}: ${missing.join(", ")}. ` +
      "Was an entry point renamed or moved? Point this guard at it; do not shrink the list.",
  );
  return names;
}

/** The names that a statement takes from another module, unless only as types. */
function namesTaken(statement) {
  const clause = ts.isImportDeclaration(statement)
    ? statement.importClause?.namedBindings
    : statement.exportClause;
  const typeOnly = ts.isImportDeclaration(statement)
    ? statement.importClause?.isTypeOnly
    : statement.isTypeOnly;
  return !typeOnly &&
    clause !== undefined &&
    (ts.isNamedImports(clause) || ts.isNamedExports(clause))
    ? clause.elements.filter((element) => !element.isTypeOnly)
    : [];
}

function originalName(element) {
  return (element.propertyName ?? element.name).text;
}

/** Whether a statement takes the whole module: `import * as` or `export *`. */
function takesWholeModule(statement) {
  if (ts.isExportDeclaration(statement)) {
    return (
      !statement.isTypeOnly &&
      (statement.exportClause === undefined ||
        ts.isNamespaceExport(statement.exportClause))
    );
  }
  const clause = statement.importClause;
  return (
    !clause?.isTypeOnly &&
    clause?.namedBindings !== undefined &&
    ts.isNamespaceImport(clause.namedBindings)
  );
}

/** What a module imports, declares and exports, by name. */
function moduleNames(sourceFile) {
  const imported = new Map();
  const declared = new Map();
  const types = new Map();
  const exported = new Map();
  const wholeModules = [];
  const declare = (name, node, statement) => {
    declared.set(name, node);
    if (isExported(statement)) exported.set(name, { name });
  };
  for (const statement of sourceFile.statements) {
    if (ts.isImportDeclaration(statement)) {
      for (const element of namesTaken(statement)) {
        imported.set(element.name.text, {
          name: originalName(element),
          specifier: statement.moduleSpecifier.text,
        });
      }
    } else if (ts.isExportDeclaration(statement)) {
      const specifier = statement.moduleSpecifier?.text;
      if (takesWholeModule(statement)) wholeModules.push(specifier);
      for (const element of namesTaken(statement)) {
        exported.set(element.name.text, {
          name: originalName(element),
          specifier,
        });
      }
    } else if (ts.isFunctionDeclaration(statement) && statement.body) {
      if (statement.name) declare(statement.name.text, statement, statement);
    } else if (ts.isVariableStatement(statement)) {
      for (const { name, initializer } of statement.declarationList
        .declarations) {
        if (ts.isIdentifier(name) && initializer !== undefined) {
          declare(name.text, initializer, statement);
        }
      }
    } else if (
      ts.isTypeAliasDeclaration(statement) ||
      ts.isInterfaceDeclaration(statement)
    ) {
      types.set(statement.name.text, statement.getText(sourceFile));
    }
  }
  return { imported, declared, types, exported, wholeModules };
}

/**
 * Finds the resolvers a file takes. `supportFiles` maps the path of each test
 * support file to its parsed source; `readModule` parses an engine module that a
 * file takes whole, and `packageExports` is the engine's `exports` map.
 */
function resolverIndex({
  engineNames,
  supportFiles,
  readModule,
  packageExports,
}) {
  const modules = new Map();
  const known = new Map();

  function namesOf(file) {
    if (!modules.has(file)) {
      const sourceFile = supportFiles.get(file) ?? readModule(file);
      modules.set(file, sourceFile && moduleNames(sourceFile));
    }
    return modules.get(file);
  }

  function targetOf(from, specifier) {
    if (specifier.startsWith(".")) {
      return path.posix.join(path.posix.dirname(from), specifier);
    }
    if (specifier.startsWith("#/")) {
      return `${from.split("/").slice(0, 2).join("/")}/src/${specifier.slice(2)}`;
    }
    const entry =
      specifier === ENGINE_PACKAGE || specifier.startsWith(`${ENGINE_PACKAGE}/`)
        ? packageExports[`.${specifier.slice(ENGINE_PACKAGE.length)}`]
        : undefined;
    return entry && path.posix.join(ENGINE_DIRECTORY, entry);
  }

  const isEngineModule = (file) =>
    file !== undefined &&
    file.startsWith(ENGINE_SOURCE) &&
    !file.includes(".test-support");

  /** Whether `name`, taken from `file`, reaches a resolver. */
  function exportReaches(file, name) {
    return supportFiles.has(file)
      ? exposed(file).has(name)
      : engineNames.has(name);
  }

  function callsResolver(file, node, seen = new Set()) {
    if (seen.has(node)) return false;
    seen.add(node);
    const { imported, declared } = namesOf(file);
    let found = false;
    visit(node, (child) => {
      if (
        found ||
        !ts.isCallExpression(child) ||
        !ts.isIdentifier(child.expression)
      ) {
        return;
      }
      const name = child.expression.text;
      const source = imported.get(name);
      found =
        source === undefined
          ? declared.has(name) && callsResolver(file, declared.get(name), seen)
          : exportReaches(targetOf(file, source.specifier), source.name);
    });
    return found;
  }

  /**
   * Whether the type of a parameter names fills, itself or through a local type.
   * The parameters of a function that the helper returns count as its own.
   */
  function takesFills(file, node) {
    const { types } = namesOf(file);
    const parameters = [...node.parameters];
    if (node.type !== undefined) {
      visit(node.type, (child) => {
        if (ts.isFunctionTypeNode(child)) {
          parameters.push(...child.parameters);
        }
      });
    }
    const text = parameters.map(({ type }) => type?.getText() ?? "").join(" ");
    const texts = [
      text,
      ...[...text.matchAll(/\w+/g)].map(([word]) => types.get(word) ?? ""),
    ];
    return texts.some(
      (candidate) =>
        TAKES_FILLS.test(candidate) ||
        [...candidate.matchAll(RESOLVER_INPUT)].some(([, name]) =>
          localReaches(file, name),
        ),
    );
  }

  function localReaches(file, name) {
    const key = `${file}#${name}`;
    if (known.has(key)) return known.get(key);
    known.set(key, false);
    const { imported, declared } = namesOf(file);
    const source = imported.get(name);
    const node = declared.get(name);
    let reaches = false;
    if (source !== undefined) {
      reaches = exportReaches(targetOf(file, source.specifier), source.name);
    } else if (node !== undefined && ts.isIdentifier(node)) {
      reaches = localReaches(file, node.text);
    } else if (node !== undefined && ts.isFunctionLike(node)) {
      reaches = takesFills(file, node) && callsResolver(file, node);
    }
    known.set(key, reaches);
    return reaches;
  }

  const exposures = new Map();
  /** The exports of a module that reach a resolver. */
  function exposed(file) {
    if (exposures.has(file)) return exposures.get(file);
    const names = new Set();
    exposures.set(file, names);
    const module = namesOf(file);
    if (module === undefined) return names;
    const isSupport = supportFiles.has(file);
    for (const [name, source] of module.exported) {
      const reaches =
        source.specifier !== undefined
          ? exportReaches(targetOf(file, source.specifier), source.name)
          : isSupport
            ? localReaches(file, source.name)
            : engineNames.has(name);
      if (reaches) names.add(name);
    }
    for (const specifier of module.wholeModules) {
      const target = targetOf(file, specifier);
      if (target === undefined) continue;
      for (const name of exposed(target)) names.add(name);
    }
    return names;
  }

  /**
   * The resolvers a file imports as values, or exports again: from the engine,
   * and in MBT and test support files from any module.
   */
  function taken(relativePath, sourceFile) {
    const countsAnyModule =
      relativePath.endsWith(MBT_SUFFIX) ||
      relativePath.endsWith(SUPPORT_SUFFIX);
    return sourceFile.statements.flatMap((statement) => {
      if (
        !ts.isImportDeclaration(statement) &&
        !ts.isExportDeclaration(statement)
      ) {
        return [];
      }
      const specifier = statement.moduleSpecifier?.text;
      if (specifier === undefined) return [];
      const target = targetOf(relativePath, specifier);
      if (!countsAnyModule && !isEngineModule(target)) return [];
      if (takesWholeModule(statement)) {
        const canExpose = supportFiles.has(target) || isEngineModule(target);
        return canExpose && exposed(target).size > 0 ? [statement] : [];
      }
      return namesTaken(statement).filter((element) =>
        exportReaches(target, originalName(element)),
      );
    });
  }

  return { exposed, taken };
}

function runSelfTest(parse) {
  const engine = `${ENGINE_SOURCE}battle-session-execution.ts`;
  assert.deepEqual(
    entryPoints(
      parse(
        engine,
        `export function play(input: Input): BattleRuntimeResolutionResult {}
         function hidden(input: Input): BattleResolutionResult {}
         export function holes(state: State): readonly BattleHole[] {}`,
      ),
    ),
    ["play"],
  );
  const known = KNOWN_ENTRY_POINTS.map(
    (name) => `export function ${name}(): BattleResolutionResult {}`,
  );
  assert.equal(
    requiredEntryPoints([parse(engine, known.join("\n"))]).size,
    KNOWN_ENTRY_POINTS.length,
  );
  for (const [index, name] of KNOWN_ENTRY_POINTS.entries()) {
    assert.throws(
      () =>
        requiredEntryPoints([
          parse(engine, known.toSpliced(index, 1).join("\n")),
        ]),
      new RegExp(`: ${name}\\. Was an entry point renamed`),
    );
  }

  const support = {
    base: `
      import { resolveBattleSubject as runtime, resolveBattleInterrupt } from "./index.ts";
      type Input = Omit<Parameters<typeof runtime>[0], "state">;
      function inner(input: Input) { return runtime(input); }
      export const unchecked = (input: Input) => inner(input);
      export function answered(fills: readonly BattleFill[]) { return inner({ fills }); }
      export function prepared(state: BattleState) { return inner({ state, fills: [] }); }
      export function route(input: { readonly fill: Fill }) { return { kind: "resolveBattleSubject", ...input }; }
      export { inner as renamed, resolveBattleInterrupt };`,
    again: `
      import { unchecked } from "./base.test-support.ts";
      export * from "./base.test-support.ts";
      export const alias = unchecked;
      export function endTurn(fills: Fills) { return settle(fills); }`,
    shapes: `
      import { resolveBattleSubject, endTurn } from "./index.ts";
      export function recorder(state: State): { readonly submit: (fills: readonly BattleFill[]) => void } {
        return { submit: (fills) => { resolveBattleSubject({ state, fills }); } };
      }
      export function reporter(state: State): { readonly fills: Fills; readonly next: () => Fills } {
        return resolveBattleSubject({ state, fills: [] });
      }
      export function trigger(state: State, facts?: SightFacts) { return resolveBattleSubject({ state, facts }); }
      export function ready(input: { readonly actorId: Parameters<typeof endTurn>[0]["actorId"] }) { return endTurn(input); }
      export function whole(input: Parameters<typeof endTurn>[0]) { return endTurn(input); }`,
    honest: `export const settle = (fills: Fills) => settleBattleRuntimeTransaction(fills);`,
  };
  const engineModules = {
    [`${ENGINE_SOURCE}index.ts`]:
      'export { resolveBattleSubject } from "./battle-session-execution.ts";',
    [`${ENGINE_SOURCE}identity.ts`]: "export const combatantId = 1;",
  };
  const index = resolverIndex({
    engineNames: new Set(KNOWN_ENTRY_POINTS),
    supportFiles: new Map(
      Object.entries(support).map(([name, source]) => {
        const file = `${ENGINE_SOURCE}${name}.test-support.ts`;
        return [file, parse(file, source)];
      }),
    ),
    readModule: (file) =>
      engineModules[file] && parse(file, engineModules[file]),
    packageExports: {
      ".": "./src/index.ts",
      "./test-support": "./src/base.test-support.ts",
    },
  });
  const reached = ["answered", "renamed", "resolveBattleInterrupt"];
  assert.deepEqual(
    [...index.exposed(`${ENGINE_SOURCE}base.test-support.ts`)].sort(),
    [...reached, "unchecked"],
  );
  assert.deepEqual(
    [...index.exposed(`${ENGINE_SOURCE}again.test-support.ts`)].sort(),
    ["alias", ...reached, "unchecked"],
  );
  assert.deepEqual(
    [...index.exposed(`${ENGINE_SOURCE}shapes.test-support.ts`)].sort(),
    ["recorder", "trigger", "whole"],
  );

  const count = (source, name) => {
    const file = name.startsWith("packages/")
      ? name
      : `${ENGINE_SOURCE}${name}`;
    return index.taken(file, parse(file, source)).length;
  };
  const counts = (expected, source, ...names) => {
    for (const name of names) {
      assert.equal(count(source, name), expected, `${name}: ${source}`);
    }
  };
  const drivers = ["a.mbt.test.ts", "a.test-support.ts"];
  const mcp = "packages/mcp/src/a.test.ts";
  counts(
    2,
    'import { resolveBattleSubject, resolveBattleInterrupt as r } from "@dnd/battle-runtime";',
    mcp,
    ...drivers,
  );
  counts(
    1,
    'import { resolveBattleSubject } from "../index.ts";',
    "battle-reducer/a.test.ts",
  );
  counts(0, 'import { resolveBattleSubject } from "./index.ts";', mcp);
  for (const name of KNOWN_ENTRY_POINTS) {
    counts(
      1,
      `import { ${name} } from "./battle-session-execution.ts";`,
      "a.test.ts",
      ...drivers,
    );
  }

  // An MBT driver or its support gets no resolver through test support either;
  // a plain test may.
  const from = 'from "./base.test-support.ts";';
  for (const statement of [
    `import { unchecked as play } ${from}`,
    `export { renamed } ${from}`,
    `import * as kit ${from}`,
    `export * ${from}`,
    `export * as kit ${from}`,
    'import { unchecked } from "@dnd/battle-runtime/test-support";',
    'import { alias } from "#/again.test-support.ts";',
    'import { resolveBattleSubject } from "./unread.test-support.ts";',
  ]) {
    counts(1, statement, ...drivers);
    counts(0, statement, "a.test.ts");
  }
  counts(1, 'import * as rt from "./index.ts";', "a.test.ts", ...drivers);
  counts(1, 'export * from "@dnd/battle-runtime";', "a.test.ts", ...drivers);

  // Types, and modules or helpers that reach no resolver.
  for (const statement of [
    'import type { resolveBattleSubject } from "./index.ts";',
    'import { type resolveBattleSubject } from "./index.ts";',
    'import type * as rt from "./index.ts";',
    'export type { resolveBattleSubject } from "./index.ts";',
    'export { type resolveBattleSubject } from "./index.ts";',
    'export type * from "./index.ts";',
    'import * as identity from "./identity.ts";',
    'import * as Result from "effect/Result";',
    'export * from "./honest.test-support.ts";',
    'import { settle } from "./honest.test-support.ts";',
    'import { endTurn } from "./again.test-support.ts";',
    `import { prepared, route } ${from}`,
  ]) {
    counts(0, statement, "a.test.ts", ...drivers);
  }
}

module.exports = {
  ENGINE_DIRECTORY,
  ENGINE_SOURCE,
  ENTRY_MODULES,
  MBT_SUFFIX,
  SUPPORT_SUFFIX,
  requiredEntryPoints,
  resolverIndex,
  runSelfTest,
  visit,
};
