// Two ratcheting gates over covered parity witnesses.
//
// Production Import Gate: the witness, or a test-support declaration it uses,
// must call engine code. The walk is per declaration, not per module, so
// importing the shared driver kit is not enough.
//
// Engine code is a production function that takes more than raw scalars and that
// compares, calculates, loops or switches, itself or in a repository function it
// calls. Making, decoding or branding a value does none of that.
//
// QNT Owner Reachability Gate: the spec of a witness, of whatever kind, must
// import, transitively, a declared qntOwner other than itself. Runtime and
// contract tests that name no spec have none to check.
//
// Both gates are static. They do not show that the call runs, that its result
// is used or compared with the owner's state, or that it is the obligation's own
// runtime owner. A helper or catalog loader that computes also counts, unless
// its file is named as test-only. An engine function passed as a value, called as
// a method of an imported object, or built by a library call does not count:
// call it directly.

const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const { importClosure, toRepoPath } = require("./qnt-import-closure.cjs");
const {
  NON_PRODUCTION_TYPESCRIPT_GLOBS,
} = require("./workspace-source-policy.mjs");

const engineGatedKinds = new Set(["focused-mbt", "deterministic-qnt-replay"]);
const testOnlyGlobs = [
  ...NON_PRODUCTION_TYPESCRIPT_GLOBS,
  "**/test-support/**",
  "**/*-test-support.ts",
];
const repositorySpecifier = /^(\.|#|@dnd\/)/;
const compilerOptions = {
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  allowImportingTsExtensions: true,
};

const rawTypeKinds = new Set([
  ts.SyntaxKind.StringKeyword,
  ts.SyntaxKind.NumberKeyword,
  ts.SyntaxKind.BooleanKeyword,
  ts.SyntaxKind.UnknownKeyword,
  ts.SyntaxKind.UndefinedKeyword,
  ts.SyntaxKind.LiteralType,
]);
const equalityOperators = new Set([
  ts.SyntaxKind.EqualsEqualsToken,
  ts.SyntaxKind.EqualsEqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsToken,
  ts.SyntaxKind.ExclamationEqualsEqualsToken,
]);
const computingOperators = new Set([
  ...equalityOperators,
  ts.SyntaxKind.LessThanToken,
  ts.SyntaxKind.LessThanEqualsToken,
  ts.SyntaxKind.GreaterThanToken,
  ts.SyntaxKind.GreaterThanEqualsToken,
  ts.SyntaxKind.PlusToken,
  ts.SyntaxKind.MinusToken,
  ts.SyntaxKind.AsteriskToken,
  ts.SyntaxKind.SlashToken,
  ts.SyntaxKind.PercentToken,
  ts.SyntaxKind.PlusEqualsToken,
  ts.SyntaxKind.MinusEqualsToken,
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
]);

const computingObjects = new Set(["Match", "Math"]);

function boundNames(name) {
  if (ts.isIdentifier(name)) return [name.text];
  return name.elements.flatMap((element) =>
    ts.isOmittedExpression(element) ? [] : boundNames(element.name),
  );
}

// Declared names of one statement, each with the node that defines it.
function declarationsOf(statement) {
  if (ts.isVariableStatement(statement)) {
    return statement.declarationList.declarations.flatMap((declaration) =>
      boundNames(declaration.name).map((name) => [name, declaration]),
    );
  }
  const isNamed =
    ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement);
  return isNamed && statement.name ? [[statement.name.text, statement]] : [];
}

function namesBoundBy(scope) {
  const bindings = [
    ...(scope.parameters ?? []),
    ...(scope.initializer?.declarations ?? []),
  ];
  return [
    ...bindings.flatMap((binding) => boundNames(binding.name)),
    ...(scope.statements ?? []).flatMap(declarationsOf).map(([name]) => name),
  ];
}

// `f` as { name: "f" } and `ns.f` as { name: "ns", member: "f" }.
function valueUse(identifier) {
  const { parent } = identifier;
  const isObject =
    ts.isPropertyAccessExpression(parent) && parent.expression === identifier;
  const used = isObject ? parent : identifier;
  const call = used.parent;
  return {
    name: identifier.text,
    member: isObject ? parent.name.text : undefined,
    called:
      (ts.isCallExpression(call) || ts.isNewExpression(call)) &&
      call.expression === used,
  };
}

// Module-level names that a node uses as values. Types, property keys, declared
// names and names bound in an inner scope are not uses.
function valueUses(root) {
  const uses = [];
  const visit = (node, outerBound) => {
    if (ts.isTypeNode(node)) return;
    if (ts.isIdentifier(node)) {
      if (!outerBound.has(node.text)) uses.push(valueUse(node));
      return;
    }
    const names = namesBoundBy(node);
    const bound =
      names.length === 0 ? outerBound : new Set([...outerBound, ...names]);
    ts.forEachChild(node, (child) => {
      const isKey =
        child === node.name &&
        ts.isIdentifier(child) &&
        !ts.isShorthandPropertyAssignment(node);
      if (!isKey) visit(child, bound);
    });
  };
  visit(root, new Set());
  return uses;
}

function computes(node) {
  if (ts.isSwitchStatement(node) || ts.isIterationStatement(node, false)) {
    return true;
  }
  // Effect's Match is the repository's expression form of a switch.
  if (ts.isIdentifier(node) && computingObjects.has(node.text)) return true;
  if (ts.isBinaryExpression(node)) {
    const operator = node.operatorToken.kind;
    // An optional field is `x === undefined ? {} : { x }`: still only a value.
    const isPresenceTest =
      equalityOperators.has(operator) && node.right.getText() === "undefined";
    if (computingOperators.has(operator) && !isPresenceTest) return true;
  }
  return ts.forEachChild(node, computes) ?? false;
}

function isRawType(type) {
  return ts.isUnionTypeNode(type)
    ? type.types.every(isRawType)
    : rawTypeKinds.has(type.kind);
}

function takesOnlyRawValues(node) {
  return (
    ts.isFunctionLike(node) &&
    node.parameters.every(({ type }) => type !== undefined && isRawType(type))
  );
}

function addImport(module, statement, target) {
  const bindings = statement.importClause?.namedBindings;
  if (bindings === undefined) return;
  if (ts.isNamespaceImport(bindings)) {
    module.imports.set(bindings.name.text, { target, name: "*" });
    return;
  }
  for (const element of bindings.elements) {
    const name = (element.propertyName ?? element.name).text;
    module.imports.set(element.name.text, { target, name });
  }
}

function addExportDeclaration(module, statement, target) {
  const clause = statement.exportClause;
  if (clause === undefined) {
    if (target !== undefined) module.stars.push(target);
    return;
  }
  if (!ts.isNamedExports(clause)) return;
  for (const element of clause.elements) {
    const name = (element.propertyName ?? element.name).text;
    if (statement.moduleSpecifier === undefined) {
      module.aliases.set(element.name.text, name);
    } else if (target !== undefined) {
      module.imports.set(element.name.text, { target, name });
    }
  }
}

function parseModule(rootPath, file, resolve) {
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(file, "utf8"),
    {
      languageVersion: ts.ScriptTarget.Latest,
      jsDocParsingMode: ts.JSDocParsingMode.ParseNone,
    },
    true,
  );
  const repoPath = toRepoPath(rootPath, file);
  const module = {
    file,
    source,
    isTestOnly: testOnlyGlobs.some((glob) => path.matchesGlob(repoPath, glob)),
    imports: new Map(),
    declarations: new Map(),
    aliases: new Map(),
    stars: [],
  };
  for (const statement of source.statements) {
    const target = resolve(statement.moduleSpecifier?.text, file);
    if (ts.isImportDeclaration(statement)) {
      if (target !== undefined) addImport(module, statement, target);
    } else if (ts.isExportDeclaration(statement)) {
      addExportDeclaration(module, statement, target);
    } else {
      for (const [name, declaration] of declarationsOf(statement)) {
        module.declarations.set(name, declaration);
      }
    }
  }
  return module;
}

function createModuleLoader(rootPath) {
  const cache = ts.createModuleResolutionCache(
    rootPath,
    (name) => name,
    compilerOptions,
  );
  const resolve = (specifier, fromFile) =>
    specifier !== undefined && repositorySpecifier.test(specifier)
      ? ts.resolveModuleName(
          specifier,
          fromFile,
          compilerOptions,
          ts.sys,
          cache,
        ).resolvedModule?.resolvedFileName
      : undefined;
  const modules = new Map();
  return (file) => {
    if (!modules.has(file)) {
      modules.set(file, parseModule(rootPath, file, resolve));
    }
    return modules.get(file);
  };
}

// Steps of the walk: a name in a file, and whether the code that led here called
// it.
function stepsFrom(module, node) {
  return valueUses(node).map(({ name, member, called }) => {
    const imported = module.imports.get(name);
    if (imported?.name === "*") {
      return { file: imported.target, name: member, called };
    }
    return { file: module.file, name, called: called && member === undefined };
  });
}

function stepsFromDeclaration(module, declaration, called) {
  const code = ts.isVariableDeclaration(declaration)
    ? declaration.initializer
    : declaration;
  if (code === undefined) return [];
  if (ts.isIdentifier(code)) {
    return [{ file: module.file, name: code.text, called }];
  }
  if (!module.isTestOnly) {
    const isCode = ts.isFunctionLike(code) || ts.isClassLike(code);
    if (!called || !isCode || takesOnlyRawValues(code)) return [];
    if (computes(code)) return "engine";
  }
  return stepsFrom(module, code);
}

function nextSteps(module, { name, called }) {
  const local = module.aliases.get(name) ?? name;
  const imported = module.imports.get(local);
  if (imported !== undefined) {
    return [{ file: imported.target, name: imported.name, called }];
  }
  const declaration = module.declarations.get(local);
  if (declaration !== undefined) {
    return stepsFromDeclaration(module, declaration, called);
  }
  return module.stars.map((file) => ({ file, name, called }));
}

function createEngineProbe(rootPath) {
  const load = createModuleLoader(rootPath);
  return function callsEngine(witnessPath) {
    const witness = load(path.join(rootPath, witnessPath));
    const stack = stepsFrom(witness, witness.source);
    const seen = new Set();
    while (stack.length > 0) {
      const step = stack.pop();
      const key = `${step.file}\0${step.name}\0${step.called}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const next = nextSteps(load(step.file), step);
      if (next === "engine") return true;
      stack.push(...next);
    }
    return false;
  };
}

function reachesQntOwner(rootPath, specPath, qntOwners) {
  const specFile = path.join(rootPath, specPath);
  const imported = new Set(
    [...importClosure(specFile)].map((file) => toRepoPath(rootPath, file)),
  );
  imported.delete(specPath);
  return qntOwners.some((owner) => imported.has(owner));
}

function fileExists(rootPath, filePath) {
  return (
    typeof filePath === "string" &&
    fs
      .statSync(path.join(rootPath, filePath), {
        throwIfNoEntry: false,
      })
      ?.isFile() === true
  );
}

function findViolations(rootPath, obligations) {
  const callsEngine = createEngineProbe(rootPath);
  const engineLess = new Set();
  const disconnected = new Set();
  for (const obligation of obligations) {
    for (const witness of obligation.parityWitnesses ?? []) {
      if (!fileExists(rootPath, witness.ownerPath)) continue;
      const claim = `${obligation.id} ${witness.ownerPath}`;
      if (
        engineGatedKinds.has(witness.kind) &&
        !callsEngine(witness.ownerPath)
      ) {
        engineLess.add(claim);
      }
      if (!fileExists(rootPath, witness.qntSpecPath)) continue;
      const owners = obligation.qntOwners ?? [];
      if (!reachesQntOwner(rootPath, witness.qntSpecPath, owners)) {
        disconnected.add(`${claim} ${witness.qntSpecPath}`);
      }
    }
  }
  return { engineLess, disconnected };
}

// A legacy list may only shrink: new violations fail, and so do entries that no
// longer describe a violation.
function ratchetIssues({ listName, legacy, violations, describe }) {
  const listed = new Set(legacy);
  const sorted = [...listed].sort();
  const issues = [];
  if (sorted.join("\n") !== legacy.join("\n")) {
    issues.push(`${listName} must be sorted and free of duplicates.`);
  }
  for (const entry of [...violations].sort()) {
    if (!listed.has(entry)) issues.push(describe(entry));
  }
  for (const entry of sorted) {
    if (!violations.has(entry)) {
      issues.push(
        `${listName} entry "${entry}" is stale: it is fixed, or its file or claim is gone. Remove the entry from scripts/rules-kernel-coverage-witness-legacy.cjs.`,
      );
    }
  }
  return issues;
}

function validateWitnessGates({ rootPath, obligations, legacy }) {
  const violations = findViolations(rootPath, obligations);
  return [
    ...ratchetIssues({
      listName: "LEGACY_ENGINE_LESS_WITNESSES",
      legacy: legacy.engineLess,
      violations: violations.engineLess,
      describe: (entry) =>
        `Production Import Gate: "${entry}" calls no engine code, neither directly nor through the test-support declarations it uses. Drive the rule through the reducer or runtime entry point that uses it. The header of scripts/rules-kernel-coverage-witness-gates.cjs defines engine code.`,
    }),
    ...ratchetIssues({
      listName: "LEGACY_DISCONNECTED_QNT_WITNESSES",
      legacy: legacy.disconnected,
      violations: violations.disconnected,
      describe: (entry) =>
        `QNT Owner Reachability Gate: "${entry}" has a spec that imports none of the obligation's qntOwners; a spec can't be its own owner.`,
    }),
  ];
}

module.exports = { findViolations, validateWitnessGates };
