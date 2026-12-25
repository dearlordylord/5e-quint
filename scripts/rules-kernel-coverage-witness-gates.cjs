// Two ratcheting gates over covered parity witnesses.
//
// Production Import Gate: the witness, or a test-support declaration it uses,
// must call a function imported from a non-test module. The walk is per
// declaration, not per module, so importing the shared driver kit is not enough.
// Reading a production constant is not enough either: a toy model can decode its
// trace with production vocabulary tables.
//
// QNT Owner Reachability Gate: a focused-mbt spec must import, transitively, a
// declared qntOwner other than itself.
//
// Both gates are static. They show that a path exists, not that the witness
// compares the production result with the owner's state.

const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const { importClosure, toRepoPath } = require("./qnt-import-closure.cjs");

const engineGatedKinds = new Set(["focused-mbt", "deterministic-qnt-replay"]);
const testModulePattern =
  /(\.(test|test-support)\.[cm]?tsx?$)|\/test-support\//;
const sourceModulePattern = /\.[cm]?tsx?$/;

function isProductionModule(file) {
  return sourceModulePattern.test(file) && !testModulePattern.test(file);
}

function existingFile(candidates) {
  return candidates.find((candidate) =>
    fs.statSync(candidate, { throwIfNoEntry: false })?.isFile(),
  );
}

function workspaceTarget(rootPath, specifier) {
  const match = /^@dnd\/([^/]+)(\/.*)?$/.exec(specifier);
  if (match === null) return undefined;
  const packageDir = path.join(rootPath, "packages", match[1]);
  const manifest = existingFile([path.join(packageDir, "package.json")]);
  if (manifest === undefined) return undefined;
  const { exports: entries } = JSON.parse(fs.readFileSync(manifest, "utf8"));
  const target = entries?.[`.${match[2] ?? ""}`];
  return typeof target === "string" ? path.join(packageDir, target) : undefined;
}

function resolveModule(rootPath, fromFile, specifier) {
  if (!specifier.startsWith(".")) {
    const target = workspaceTarget(rootPath, specifier);
    return target === undefined ? undefined : existingFile([target]);
  }
  const base = path.resolve(path.dirname(fromFile), specifier);
  return existingFile([base, `${base}.ts`, path.join(base, "index.ts")]);
}

// `f()` and `new F()` record "f"; `ns.f()` records "ns.", which counts only when
// ns is a namespace import.
function calleeName(node) {
  if (!ts.isCallExpression(node) && !ts.isNewExpression(node)) return undefined;
  const callee = node.expression;
  if (ts.isIdentifier(callee)) return callee.text;
  const isMember =
    ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression);
  return isMember ? `${callee.expression.text}.` : undefined;
}

// Names used as values: type positions and property keys are not uses.
function valueUses(node) {
  const names = new Set();
  const calls = new Set();
  const visit = (child) => {
    if (ts.isExpressionWithTypeArguments(child)) return visit(child.expression);
    if (ts.isTypeNode(child)) return;
    if (ts.isInterfaceDeclaration(child)) return;
    if (ts.isTypeAliasDeclaration(child)) return;
    if (ts.isImportDeclaration(child)) return;
    if (ts.isExportDeclaration(child)) return;
    if (ts.isPropertyAccessExpression(child)) return visit(child.expression);
    if (ts.isPropertyAssignment(child)) {
      if (ts.isComputedPropertyName(child.name)) visit(child.name);
      return visit(child.initializer);
    }
    const callee = calleeName(child);
    if (callee !== undefined) calls.add(callee);
    if (ts.isIdentifier(child)) names.add(child.text);
    ts.forEachChild(child, visit);
  };
  visit(node);
  return { names, calls };
}

function boundNames(name) {
  if (ts.isIdentifier(name)) return [name.text];
  return name.elements.flatMap((element) =>
    ts.isOmittedExpression(element) ? [] : boundNames(element.name),
  );
}

function declaredNames(statement) {
  if (ts.isVariableStatement(statement)) {
    return statement.declarationList.declarations.flatMap((declaration) =>
      boundNames(declaration.name),
    );
  }
  const declaresValue =
    ts.isFunctionDeclaration(statement) ||
    ts.isClassDeclaration(statement) ||
    ts.isEnumDeclaration(statement);
  return declaresValue && statement.name ? [statement.name.text] : [];
}

function addImport(module, statement, resolve) {
  const clause = statement.importClause;
  if (clause === undefined || clause.isTypeOnly) return;
  const target = resolve(statement.moduleSpecifier.text);
  if (target === undefined) return;
  if (clause.name) {
    module.imports.set(clause.name.text, { target, name: "default" });
  }
  const bindings = clause.namedBindings;
  if (bindings === undefined) return;
  if (ts.isNamespaceImport(bindings)) {
    module.imports.set(bindings.name.text, { target, name: "*" });
    return;
  }
  for (const element of bindings.elements) {
    if (element.isTypeOnly) continue;
    const name = (element.propertyName ?? element.name).text;
    module.imports.set(element.name.text, { target, name });
  }
}

function addExportDeclaration(module, statement, resolve) {
  if (statement.isTypeOnly) return;
  const specifier = statement.moduleSpecifier?.text;
  const target = specifier === undefined ? undefined : resolve(specifier);
  if (specifier !== undefined && target === undefined) return;
  const clause = statement.exportClause;
  if (clause === undefined || !ts.isNamedExports(clause)) {
    if (target !== undefined) module.stars.push(target);
    return;
  }
  for (const element of clause.elements) {
    if (element.isTypeOnly) continue;
    const local = (element.propertyName ?? element.name).text;
    if (target === undefined) module.aliases.set(element.name.text, local);
    else {
      module.imports.set(element.name.text, { target, name: local });
    }
  }
}

function parseModule(rootPath, file) {
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const module = {
    source,
    imports: new Map(),
    declarations: new Map(),
    aliases: new Map(),
    stars: [],
  };
  const resolve = (specifier) => resolveModule(rootPath, file, specifier);
  for (const statement of source.statements) {
    if (ts.isImportDeclaration(statement)) {
      addImport(module, statement, resolve);
    } else if (ts.isExportDeclaration(statement)) {
      addExportDeclaration(module, statement, resolve);
    } else {
      for (const name of declaredNames(statement)) {
        module.declarations.set(name, statement);
      }
    }
  }
  return module;
}

// One step of the walk: a name in a file, and whether the code that led here
// called it.
function usesIn(module, file, node) {
  const { names, calls } = valueUses(node);
  return [...names].map((name) => {
    const isNamespace = module.imports.get(name)?.name === "*";
    const called = calls.has(name) || (isNamespace && calls.has(`${name}.`));
    return { file, name, called };
  });
}

// Where one name in one test-side module leads.
function successors(module, { file, name, called }) {
  if (name === "*") {
    return [
      ...allExportNames(module).map((exported) => ({
        file,
        name: exported,
        called,
      })),
      ...module.stars.map((target) => ({ file: target, name, called })),
    ];
  }
  const local = module.aliases.get(name) ?? name;
  const imported = module.imports.get(local);
  if (imported !== undefined) {
    return [{ file: imported.target, name: imported.name, called }];
  }
  const declaration = module.declarations.get(local);
  if (declaration !== undefined) return usesIn(module, file, declaration);
  return module.stars.map((target) => ({ file: target, name, called }));
}

function allExportNames(module) {
  return [
    ...module.declarations.keys(),
    ...module.imports.keys(),
    ...module.aliases.keys(),
  ];
}

function createProductionProbe(rootPath) {
  const modules = new Map();
  const load = (file) => {
    if (!modules.has(file)) modules.set(file, parseModule(rootPath, file));
    return modules.get(file);
  };
  return function callsProductionCode(witnessPath) {
    const witnessFile = path.join(rootPath, witnessPath);
    const witness = load(witnessFile);
    const stack = usesIn(witness, witnessFile, witness.source);
    const seen = new Set();
    while (stack.length > 0) {
      const step = stack.pop();
      const key = `${step.file}\0${step.name}\0${step.called}`;
      if (seen.has(key)) continue;
      seen.add(key);
      // Only an import leads out of the witness, so a production file here is
      // one that a used binding came from.
      if (isProductionModule(step.file)) {
        if (step.called) return true;
      } else if (sourceModulePattern.test(step.file)) {
        stack.push(...successors(load(step.file), step));
      }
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
    existingFile([path.join(rootPath, filePath)]) !== undefined
  );
}

function findViolations(rootPath, obligations) {
  const callsProductionCode = createProductionProbe(rootPath);
  const engineLess = new Set();
  const disconnected = new Set();
  for (const obligation of obligations) {
    for (const witness of obligation.parityWitnesses ?? []) {
      if (!engineGatedKinds.has(witness.kind)) continue;
      if (!fileExists(rootPath, witness.ownerPath)) continue;
      const claim = `${obligation.id} ${witness.ownerPath}`;
      if (!callsProductionCode(witness.ownerPath)) engineLess.add(claim);
      if (witness.kind !== "focused-mbt") continue;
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
        `${listName} entry "${entry}" is stale: it is fixed, or its file or claim is gone. Remove the entry.`,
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
        `Production Import Gate: "${entry}" calls no production function, neither directly nor through the test-support declarations it uses.`,
    }),
    ...ratchetIssues({
      listName: "LEGACY_DISCONNECTED_QNT_WITNESSES",
      legacy: legacy.disconnected,
      violations: violations.disconnected,
      describe: (entry) =>
        `QNT Owner Reachability Gate: "${entry}" has a spec that imports none of the obligation's qntOwners.`,
    }),
  ];
}

module.exports = { findViolations, validateWitnessGates };
