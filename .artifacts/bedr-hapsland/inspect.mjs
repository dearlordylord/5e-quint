import ts from "typescript";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";

export const here = fileURLToPath(new URL(".", import.meta.url));
export const expected = JSON.parse(
  readFileSync(new URL("./cases/expected.json", import.meta.url)),
);
export const files = Object.keys(expected).map(
  (group) => here + "cases/" + group + ".ts",
);
const program = ts.createProgram(files, { noLib: true, noResolve: true });
const symbols = program.getTypeChecker();

function symbol(expression) {
  return expression && ts.isIdentifier(expression)
    ? symbols.getSymbolAtLocation(expression)
    : undefined;
}

function callName(call) {
  const callee = call.expression;
  if (ts.isIdentifier(callee)) return callee.text;
  if (ts.isPropertyAccessExpression(callee)) return callee.name.text;
}

function statements(statement) {
  return ts.isBlock(statement) ? statement.statements : [statement];
}

function paymentDiagnostics(fn) {
  // This checker follows a single obligation passed as a parameter. There is
  // no interprocedural analysis for functions that create their own obligations.
  const formal = fn.parameters.find(
    (p) =>
      p.type &&
      ts.isTypeReferenceNode(p.type) &&
      ["Payment", "Reaction"].includes(p.type.typeName.getText()),
  );
  if (!formal) return [];

  const findings = new Set();
  function walk(body, initial) {
    let paths = initial;
    for (const statement of body) {
      paths = paths.flatMap((path) => {
        if (ts.isIfStatement(statement)) {
          return [
            ...walk(statements(statement.thenStatement), [path]),
            ...(statement.elseStatement
              ? walk(statements(statement.elseStatement), [path])
              : [path]),
          ];
        }
        if (ts.isVariableStatement(statement)) {
          const aliases = new Set(path.aliases);
          for (const decl of statement.declarationList.declarations) {
            if (aliases.has(symbol(decl.initializer)))
              aliases.add(symbol(decl.name));
          }
          return [{ ...path, aliases }];
        }
        if (ts.isReturnStatement(statement)) {
          const text = statement.expression?.getText();
          if (text === '"Retry"' && path.uses !== 0)
            findings.add("retry-settled");
          if (text === '"Done"' && path.uses === 0)
            findings.add("unsettled-path");
          return [];
        }
        if (
          !ts.isExpressionStatement(statement) ||
          !ts.isCallExpression(statement.expression)
        )
          return [path];
        const call = statement.expression;
        const name = callName(call);
        const argument =
          name === "spendReaction" ? call.arguments[1] : call.arguments[2];
        if (
          !["spend", "release", "spendReaction"].includes(name) ||
          !path.aliases.has(symbol(argument))
        )
          return [path];
        if (path.uses > 0) findings.add("duplicate-settlement");
        return [{ ...path, uses: path.uses + 1 }];
      });
    }
    return paths;
  }
  walk(fn.body.statements, [
    { uses: 0, aliases: new Set([symbol(formal.name)]) },
  ]);
  return [...findings];
}

function lifetimeDiagnostics(fn) {
  const findings = new Set();
  const samples = new Map();
  let revision = 0;

  function contains(node, watched) {
    return (
      symbol(node) === watched ||
      Boolean(
        ts.forEachChild(node, (child) => contains(child, watched) || undefined),
      )
    );
  }

  function inspectCallback(node, watched) {
    if (ts.isCallExpression(node) && callName(node) !== "runNow") {
      for (const arg of node.arguments) {
        if (
          (ts.isArrowFunction(arg) || ts.isFunctionExpression(arg)) &&
          contains(arg.body, watched)
        ) {
          findings.add(
            callName(node) === "defer"
              ? "deferred-view"
              : "callback-timing-unproven",
          );
        }
      }
    }
    ts.forEachChild(node, (child) => inspectCallback(child, watched));
  }

  for (const statement of fn.body.statements) {
    if (ts.isVariableStatement(statement)) {
      for (const decl of statement.declarationList.declarations) {
        if (
          decl.initializer &&
          ts.isCallExpression(decl.initializer) &&
          callName(decl.initializer) === "readAC"
        ) {
          samples.set(symbol(decl.name), revision);
        }
      }
    }
    if (
      !ts.isExpressionStatement(statement) ||
      !ts.isCallExpression(statement.expression)
    )
      continue;
    const call = statement.expression;
    switch (callName(call)) {
      case "applyShield":
        revision++;
        break;
      case "damage": {
        const sampledAt = samples.get(symbol(call.arguments[1]));
        if (sampledAt !== undefined && sampledAt !== revision)
          findings.add("stale-ac");
        break;
      }
      case "withAC": {
        const callback = call.arguments[0];
        if (
          callback &&
          ts.isArrowFunction(callback) &&
          callback.parameters[0]
        ) {
          inspectCallback(callback.body, symbol(callback.parameters[0].name));
        }
        break;
      }
    }
  }
  return [...findings];
}

export function inspect() {
  const results = [];
  for (const [index, file] of files.entries()) {
    const source = program.getSourceFile(file);
    const group = Object.keys(expected)[index];
    const check =
      group === "payment" ? paymentDiagnostics : lifetimeDiagnostics;
    for (const fn of source.statements) {
      if (!ts.isFunctionDeclaration(fn) || !fn.name || !fn.body) continue;
      const name = fn.name.text;
      if (!Object.hasOwn(expected[group], name))
        throw new Error("Unlabeled function: " + name);
      const line =
        source.getLineAndCharacterOfPosition(fn.name.getStart(source)).line + 1;
      results.push({
        group,
        name,
        line,
        bug: expected[group][name],
        findings: check(fn),
      });
    }
  }
  return results;
}
