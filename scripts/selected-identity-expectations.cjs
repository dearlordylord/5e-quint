// Reads a selected-identity owner's syntax tree for two mistakes: a disabled
// test, and an expected value that code computes or production code defines.
//
// An expected value is written out when it is made of literals, test constants,
// test helpers that return such values, array and string methods, and brand
// constructors called with raw literals, such as Hp(5).
//
// An expected or initial value may use a constant imported from production code
// only when the constant's name, or the member read from it, ends in Id or Kind.
// Such a name is a label; any other may hold a rule number that the runtime
// returns itself, so the test writes the literal. Constants that test support
// re-exports or copies follow the same rule.
//
// Limits: this follows the shapes these files use, not every way to defeat it.
// It does not see a renamed describe, it or test, a condition around a test, a
// brand constructor that computes, a value changed after it was built, a
// callback parameter it can't trace, a getter, a loop variable, a namespace
// import of test support, or a replay table whose rows have no
// expected value. It reads only replay tables and witnesses, not other
// assertions in the file. It can't see a fixture that copies a number from the
// engine's own question into its answer: the expected value is then a literal,
// but the runtime result can't disagree with the engine.
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const testFunctions = new Set(["describe", "it", "suite", "test"]);
const disablingModifiers = new Set([
  "fails",
  "only",
  "runIf",
  "skip",
  "skipIf",
  "todo",
]);
const expectationNames = new Set([
  "expected",
  "expectedInitialProjection",
  "projectionAfter",
]);
const runtimeCallbackNames = new Set(["discover", "project"]);
const comparingMatchers = new Set(["toEqual", "toStrictEqual"]);
const valueMethods = new Set([
  "concat",
  "filter",
  "flat",
  "flatMap",
  "fromEntries",
  "join",
  "map",
  "slice",
  "toReversed",
  "toSorted",
]);
const callbackMethods = new Set(["filter", "flatMap", "map", "toSorted"]);
const valueGlobals = new Set([
  "Array",
  "BigInt",
  "Boolean",
  "Map",
  "Number",
  "Object",
  "Set",
  "String",
]);
const labelNamePattern = /(?:^id|^kind|Id|_ID|Kind|_KIND)$/;
const testCodePattern = /\.test(?:-support)?\.ts$/;
const replayTitle = "replays selected Unit identities deterministically";

function parse(text, filePath) {
  return ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true);
}

function descendants(root, matches) {
  const found = [];
  const visit = (node) => {
    if (matches(node)) found.push(node);
    ts.forEachChild(node, visit);
  };
  visit(root);
  return found;
}

// `a.b` and `a["b"]` both name the member b.
function memberName(node) {
  if (ts.isPropertyAccessExpression(node)) return node.name.text;
  return ts.isElementAccessExpression(node) &&
    ts.isStringLiteralLike(node.argumentExpression)
    ? node.argumentExpression.text
    : undefined;
}

function chainRoot(node) {
  let current = node;
  while (
    ts.isPropertyAccessExpression(current) ||
    ts.isElementAccessExpression(current) ||
    ts.isCallExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function isTestChain(node) {
  const root = chainRoot(node);
  return ts.isIdentifier(root) && testFunctions.has(root.text);
}

function contextSkips(callback) {
  const context = callback.parameters[0]?.name;
  if (context === undefined) return false;
  if (ts.isObjectBindingPattern(context)) {
    return context.elements.some(
      ({ name, propertyName }) => (propertyName ?? name).getText() === "skip",
    );
  }
  return descendants(
    callback.body,
    (node) =>
      memberName(node) === "skip" && chainRoot(node).getText() === context.text,
  ).some((node) => ts.isCallExpression(node.parent));
}

function disablesTests(text, filePath = "owner.test.ts") {
  const isDisabled = (node) => {
    if (disablingModifiers.has(memberName(node))) return isTestChain(node);
    if (!ts.isCallExpression(node) || !isTestChain(node)) return false;
    return node.arguments.some((argument) => {
      if (ts.isObjectLiteralExpression(argument)) {
        return argument.properties.some(
          (property) =>
            disablingModifiers.has(property.name?.text) &&
            property.initializer?.kind !== ts.SyntaxKind.FalseKeyword,
        );
      }
      return ts.isFunctionLike(argument) && contextSkips(argument);
    });
  };
  return descendants(parse(text, filePath), isDisabled).length > 0;
}

function boundName(pattern, name) {
  return ts.isIdentifier(pattern)
    ? pattern.text === name
    : pattern.elements.some(
        (element) =>
          !ts.isOmittedExpression(element) && boundName(element.name, name),
      );
}

function declarationInStatement(statement, name) {
  if (ts.isVariableStatement(statement)) {
    return statement.declarationList.declarations.find((declaration) =>
      boundName(declaration.name, name),
    );
  }
  if (ts.isFunctionDeclaration(statement) && statement.name?.text === name) {
    return statement;
  }
  const clause = ts.isImportDeclaration(statement)
    ? statement.importClause
    : undefined;
  if (clause?.name?.text === name) return clause;
  const bindings = clause?.namedBindings;
  if (bindings !== undefined && ts.isNamespaceImport(bindings)) {
    return bindings.name.text === name ? bindings : undefined;
  }
  return bindings !== undefined && ts.isNamedImports(bindings)
    ? bindings.elements.find((element) => element.name.text === name)
    : undefined;
}

function lexicalDeclaration(identifier) {
  for (let scope = identifier.parent; scope; scope = scope.parent) {
    const parameter = scope.parameters?.find(
      ({ name }) => name !== undefined && boundName(name, identifier.text),
    );
    if (parameter !== undefined) return parameter;
    for (const statement of scope.statements ?? []) {
      const declaration = declarationInStatement(statement, identifier.text);
      if (declaration !== undefined) return declaration;
    }
  }
  return undefined;
}

function unwrap(node) {
  let current = node;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isNonNullExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function returnedExpressions(callable) {
  if (!ts.isBlock(callable.body)) return [callable.body];
  const returned = [];
  const visit = (node) => {
    if (ts.isFunctionLike(node)) return;
    if (ts.isReturnStatement(node) && node.expression) {
      returned.push(node.expression);
    }
    ts.forEachChild(node, visit);
  };
  visit(callable.body);
  return returned;
}

const isCallable = (node) =>
  (ts.isFunctionDeclaration(node) ||
    ts.isArrowFunction(node) ||
    ts.isFunctionExpression(node)) &&
  node.body !== undefined;

function propertyValue(object, name) {
  if (object.properties.some(ts.isSpreadAssignment)) return undefined;
  const property = object.properties.find(
    (candidate) => candidate.name?.text === name,
  );
  if (property === undefined) return undefined;
  return ts.isShorthandPropertyAssignment(property)
    ? property.name
    : property.initializer;
}

function createReader(readText) {
  const sources = new Map();
  const sourceOf = (filePath) => {
    if (!sources.has(filePath)) {
      const text = readText(filePath);
      sources.set(
        filePath,
        text === undefined ? undefined : parse(text, filePath),
      );
    }
    return sources.get(filePath);
  };

  // What a name in test code stands for, or undefined when it isn't found there.
  function testCodeExport(moduleSpecifier, name, visited = new Set()) {
    const filePath = path.resolve(
      path.dirname(moduleSpecifier.getSourceFile().fileName),
      moduleSpecifier.text,
    );
    const source =
      moduleSpecifier.text.startsWith(".") && testCodePattern.test(filePath)
        ? sourceOf(filePath)
        : undefined;
    if (source === undefined || visited.has(filePath)) return undefined;
    const declared = (localName) => {
      for (const statement of source.statements) {
        const declaration = declarationInStatement(statement, localName);
        if (declaration !== undefined) return resolveDeclaration(declaration);
      }
      return undefined;
    };
    const exports = source.statements.filter(ts.isExportDeclaration);
    for (const { exportClause, moduleSpecifier: from } of exports) {
      if (exportClause === undefined || !ts.isNamedExports(exportClause)) {
        continue;
      }
      const element = exportClause.elements.find(
        (candidate) => candidate.name.text === name,
      );
      if (element === undefined) continue;
      const original = (element.propertyName ?? element.name).text;
      return from === undefined ? declared(original) : imported(from, original);
    }
    const own = declared(name);
    if (own !== undefined) return own;
    for (const { exportClause, moduleSpecifier: from } of exports) {
      const found =
        exportClause === undefined
          ? testCodeExport(from, name, new Set([...visited, filePath]))
          : undefined;
      if (found !== undefined) return found;
    }
    return undefined;
  }

  // Test code is followed; an import from anywhere else is `external`.
  const imported = (moduleSpecifier, name) =>
    testCodeExport(moduleSpecifier, name) ?? { kind: "external", name };

  function resolveDeclaration(declaration, bindings) {
    if (ts.isImportSpecifier(declaration)) {
      return imported(
        declaration.parent.parent.parent.moduleSpecifier,
        (declaration.propertyName ?? declaration.name).text,
      );
    }
    if (ts.isImportClause(declaration) || ts.isNamespaceImport(declaration)) {
      return { kind: "external", name: declaration.name.text };
    }
    if (ts.isParameter(declaration)) {
      const { initializer } = declaration;
      const fallback =
        initializer === undefined
          ? { kind: "parameter" }
          : { kind: "value", node: unwrap(initializer) };
      return bindings?.get(declaration) ?? fallback;
    }
    if (ts.isFunctionDeclaration(declaration)) {
      return { kind: "value", node: declaration };
    }
    const isConst =
      (declaration.parent.flags & ts.NodeFlags.Const) !== 0 &&
      declaration.initializer !== undefined;
    return isConst
      ? { kind: "value", node: unwrap(declaration.initializer), bindings }
      : { kind: "mutable" };
  }

  // Follows names and written-out object members to the node that defines them.
  function resolve(expression, bindings) {
    const node = unwrap(expression);
    if (ts.isIdentifier(node)) {
      const declaration = lexicalDeclaration(node);
      if (declaration === undefined) return { kind: "global" };
      const found = resolveDeclaration(declaration, bindings);
      return found.kind === "value" &&
        (ts.isIdentifier(found.node) || memberName(found.node) !== undefined)
        ? resolve(found.node, found.bindings)
        : found;
    }
    const member = memberName(node);
    if (member !== undefined) {
      const owner = resolve(node.expression, bindings);
      const value =
        owner.kind === "value" && ts.isObjectLiteralExpression(owner.node)
          ? propertyValue(owner.node, member)
          : undefined;
      if (value !== undefined) return resolve(value, owner.bindings);
      if (owner.kind === "external") return { ...owner, name: member };
      return owner.kind === "value" ? { ...owner, partial: true } : owner;
    }
    return { kind: "value", node, bindings };
  }

  function boundArguments(callable, call, bindings) {
    return new Map(
      callable.parameters.flatMap((parameter, index) => {
        const argument = call.arguments[index];
        return argument === undefined
          ? []
          : [[parameter, resolve(argument, bindings)]];
      }),
    );
  }

  // What the callbacks of a call such as `rows.map(...)` return, inline or named.
  const callbackResults = (call, bindings) =>
    call.arguments.flatMap((argument) => {
      const callback = resolve(argument, bindings);
      return callback.kind === "value" && isCallable(callback.node)
        ? returnedExpressions(callback.node)
        : [];
    });

  const isRawLiteral = (expression, bindings) => {
    const { kind, node, partial } = resolve(expression, bindings);
    return (
      kind === "value" &&
      partial !== true &&
      (ts.isLiteralExpression(node) || ts.isPrefixUnaryExpression(node))
    );
  };

  // The code or production constant that supplies the value, or undefined when it is written out.
  function computedPart(expression, bindings, active = new Set()) {
    const node = unwrap(expression);
    if (active.has(node)) return undefined;
    const nested = new Set([...active, node]);
    const first = (nodes, scope = bindings) => {
      for (const child of nodes) {
        const part = computedPart(child, scope, nested);
        if (part !== undefined) return part;
      }
      return undefined;
    };
    if (ts.isFunctionLike(node)) return undefined;
    if (ts.isIdentifier(node) || memberName(node) !== undefined) {
      const found = resolve(node, bindings);
      if (found.kind === "mutable") return node.getText();
      if (found.kind === "external" && !labelNamePattern.test(found.name)) {
        return found.name;
      }
      return found.kind === "value"
        ? first([found.node], found.bindings)
        : undefined;
    }
    if (ts.isCallExpression(node)) return computedCall(node, bindings, nested);
    if (ts.isNewExpression(node)) {
      return valueGlobals.has(node.expression.getText())
        ? first(node.arguments ?? [])
        : node.expression.getText();
    }
    if (ts.isPropertyAssignment(node)) {
      return first(
        ts.isComputedPropertyName(node.name)
          ? [node.name, node.initializer]
          : [node.initializer],
      );
    }
    if (ts.isShorthandPropertyAssignment(node)) return first([node.name]);
    const children = [];
    ts.forEachChild(node, (child) => {
      if (!ts.isTypeNode(child)) children.push(child);
    });
    return first(children);
  }

  function computedCall(call, bindings, active) {
    const name = call.expression.getText();
    const firstOf = (nodes, scope) => {
      for (const node of nodes) {
        const part = computedPart(node, scope, active);
        if (part !== undefined) return part;
      }
      return undefined;
    };
    const method = memberName(call.expression);
    if (valueMethods.has(method)) {
      const importedCallback = callbackMethods.has(method)
        ? call.arguments.find(
            (argument) => resolve(argument, bindings).kind === "external",
          )
        : undefined;
      if (importedCallback !== undefined) return importedCallback.getText();
      return firstOf(
        [
          call.expression.expression,
          ...call.arguments,
          ...callbackResults(call, bindings),
        ],
        bindings,
      );
    }
    const callee = resolve(call.expression, bindings);
    if (callee.kind === "value" && isCallable(callee.node)) {
      return firstOf(
        returnedExpressions(callee.node),
        new Map([
          ...(callee.bindings ?? []),
          ...boundArguments(callee.node, call, bindings),
        ]),
      );
    }
    if (callee.kind === "global" && valueGlobals.has(name)) {
      return firstOf(call.arguments, bindings);
    }
    const isBrand =
      method === undefined &&
      callee.kind === "external" &&
      call.arguments.length > 0 &&
      call.arguments.every((argument) => isRawLiteral(argument, bindings));
    return isBrand ? undefined : name;
  }

  // Computed parts of every expectation in a replay table or witness.
  function computedExpectations(root) {
    const found = [];
    const visited = new Set();
    const visit = (node, bindings) => {
      if (ts.isTypeNode(node)) return;
      if (
        ts.isPropertyAssignment(node) ||
        ts.isShorthandPropertyAssignment(node)
      ) {
        const name = node.name.text;
        if (runtimeCallbackNames.has(name)) return;
        const value = node.initializer ?? node.name;
        if (expectationNames.has(name)) {
          const part = computedPart(value, bindings);
          if (part !== undefined) found.push(part);
        } else {
          visit(value, bindings);
        }
        return;
      }
      if (ts.isFunctionLike(node)) return;
      if (ts.isIdentifier(node)) {
        const target = resolve(node, bindings);
        if (target.kind !== "value" || visited.has(target.node)) return;
        visited.add(target.node);
        visit(target.node, target.bindings);
        return;
      }
      if (ts.isCallExpression(node)) {
        const callee = resolve(node.expression, bindings);
        if (callee.kind === "value" && isCallable(callee.node)) {
          const scope = boundArguments(callee.node, node, bindings);
          for (const returned of returnedExpressions(callee.node)) {
            visit(returned, scope);
          }
          return;
        }
        for (const returned of callbackResults(node, bindings)) {
          visit(returned, bindings);
        }
      }
      ts.forEachChild(node, (child) => visit(child, bindings));
    };
    visit(root);
    return found;
  }

  return { computedExpectations, computedPart, resolve, sourceOf };
}

const readsOrStatesExpected = (node) =>
  descendants(
    node,
    (child) =>
      memberName(child) === "expected" ||
      (ts.isPropertyAssignment(child) && child.name.getText() === "expected"),
  ).length > 0;

// `defineSelectedIdentityReplayWitness` compares every projectionAfter with the
// runtime itself, so a table whose rows it maps to `projectionAfter:
// sequence.expected` is compared there.
function witnessComparesTable(source) {
  return descendants(
    source,
    (node) =>
      ts.isCallExpression(node) &&
      node.expression.getText() === "defineSelectedIdentityReplayWitness",
  ).some(
    ({ arguments: [witness] }) =>
      witness !== undefined &&
      descendants(
        witness,
        (node) =>
          ts.isIdentifier(node) && node.text === "selectedUnitIdentityReplays",
      ).length > 0 &&
      descendants(
        witness,
        (node) =>
          ts.isPropertyAssignment(node) &&
          node.name.getText() === "projectionAfter" &&
          memberName(unwrap(node.initializer)) === "expected",
      ).length > 0,
  );
}

function tableIsCompared(source) {
  if (witnessComparesTable(source)) return true;
  const replay = descendants(
    source,
    (node) =>
      ts.isCallExpression(node) &&
      isTestChain(node) &&
      node.arguments[0]?.text === replayTitle,
  );
  return replay
    .flatMap((test) => descendants(test, ts.isCallExpression))
    .some(({ expression, arguments: [expected] }) => {
      if (!comparingMatchers.has(memberName(expression))) return false;
      const actual = expression.expression;
      return (
        ts.isCallExpression(actual) &&
        !readsOrStatesExpected(actual) &&
        expected !== undefined &&
        readsOrStatesExpected(expected)
      );
    });
}

function readTextFile(filePath) {
  return fs.existsSync(filePath)
    ? fs.readFileSync(filePath, "utf8")
    : undefined;
}

// Reasons why the owner's replay does not compare the runtime with written-out
// values. Each reason completes "<owner> ...".
function selectedIdentityExpectationReasons(filePath, readText = readTextFile) {
  const reader = createReader(readText);
  const source = reader.sourceOf(filePath);
  const tables = descendants(
    source,
    (node) =>
      ts.isVariableDeclaration(node) &&
      node.name.getText() === "selectedUnitIdentityReplays",
  ).map((table) => table.initializer);
  const witnesses = descendants(
    source,
    (node) =>
      ts.isCallExpression(node) &&
      node.expression.getText() === "defineSelectedIdentityReplayWitness",
  ).map((call) => call.arguments[0]);
  const computed = [...tables, ...witnesses].flatMap((root) =>
    reader.computedExpectations(root),
  );
  const unpinnedInitialStates = witnesses.flatMap((witness) => {
    const { node, bindings } = reader.resolve(witness);
    if (node === undefined || !ts.isObjectLiteralExpression(node)) return [];
    const initial = propertyValue(node, "initialProjection");
    const isPinned = node.properties.some(
      (property) => property.name?.text === "expectedInitialProjection",
    );
    if (initial === undefined || isPinned) return [];
    return reader.computedPart(initial, bindings) ?? [];
  });
  return [
    ...[...new Set(computed)].map(
      (part) =>
        `takes a selected identity expectation from ${part}, which is not a written-out value.`,
    ),
    ...unpinnedInitialStates.map(
      (part) =>
        `takes its initial projection from ${part}; write the expected values in expectedInitialProjection.`,
    ),
    ...(tables.some(readsOrStatesExpected) && !tableIsCompared(source)
      ? [
          "never compares the runtime projection with sequence.expected through toEqual or toStrictEqual.",
        ]
      : []),
  ];
}

module.exports = { disablesTests, selectedIdentityExpectationReasons };
