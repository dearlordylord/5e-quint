import { API, TypeFlags } from "@typescript/native/sync";
import { SyntaxKind } from "@typescript/native/ast";
import { resolve } from "node:path";

const arrayMutators = new Set([
  "copyWithin",
  "fill",
  "pop",
  "push",
  "reverse",
  "shift",
  "sort",
  "splice",
  "unshift",
]);
const freshMethods = new Set([
  "concat",
  "slice",
  "filter",
  "map",
  "reduce",
  "reduceRight",
  "difference",
  "intersection",
  "union",
  "symmetricDifference",
]);

function builtin(type, name) {
  if (type.isUnionType())
    return type.getTypes().some((part) => builtin(part, name));
  const symbol = type.getSymbol();
  return (
    symbol?.name === name &&
    symbol.declarations.some((declaration) =>
      /[/\\]lib\.[^/\\]+\.d\.ts$/.test(declaration.path),
    )
  );
}

function fresh(node, checker) {
  if (node.kind === SyntaxKind.AsExpression)
    return fresh(node.expression, checker);
  if (node.kind === SyntaxKind.ArrayLiteralExpression) return true;
  if (node.kind === SyntaxKind.NewExpression)
    return ["ArrayConstructor", "MapConstructor", "SetConstructor"].some(
      (name) => builtin(checker.getTypeAtLocation(node.expression), name),
    );
  if (
    node.kind !== SyntaxKind.CallExpression ||
    node.expression.kind !== SyntaxKind.PropertyAccessExpression
  )
    return false;
  const name = node.expression.name.getText();
  const receiver = node.expression.expression;
  const type = checker.getTypeAtLocation(receiver);
  return (
    (freshMethods.has(name) &&
      (builtin(type, "Array") || builtin(type, "Set"))) ||
    (builtin(type, "ArrayConstructor") && ["from", "of"].includes(name)) ||
    (builtin(type, "ObjectConstructor") &&
      [
        "create",
        "entries",
        "fromEntries",
        "getOwnPropertyDescriptor",
        "getOwnPropertyDescriptors",
        "getOwnPropertyNames",
        "getOwnPropertySymbols",
        "groupBy",
        "keys",
        "values",
      ].includes(name)) ||
    (name === "split" && (type.flags & TypeFlags.StringLiteral) !== 0)
  );
}

export function mutationDiagnostics(program, filenames) {
  const checker = program.getProject().checker;
  const diagnostics = [];
  for (const filename of filenames) {
    const source = program.getSourceFile(filename);
    if (!source) throw new Error(`Missing mutation policy source ${filename}`);
    const visit = (node) => {
      let violation = false;
      if (
        node.kind === SyntaxKind.BinaryExpression &&
        node.operatorToken.kind >= SyntaxKind.FirstAssignment &&
        node.operatorToken.kind <= SyntaxKind.LastAssignment
      )
        violation = [
          SyntaxKind.PropertyAccessExpression,
          SyntaxKind.ElementAccessExpression,
        ].includes(node.left.kind);
      if (
        [
          SyntaxKind.PrefixUnaryExpression,
          SyntaxKind.PostfixUnaryExpression,
        ].includes(node.kind) &&
        [SyntaxKind.PlusPlusToken, SyntaxKind.MinusMinusToken].includes(
          node.operator,
        )
      )
        violation = [
          SyntaxKind.PropertyAccessExpression,
          SyntaxKind.ElementAccessExpression,
        ].includes(node.operand.kind);
      if (node.kind === SyntaxKind.DeleteExpression) violation = true;
      if (
        node.kind === SyntaxKind.CallExpression &&
        node.expression.kind === SyntaxKind.PropertyAccessExpression
      ) {
        const receiver = node.expression.expression;
        const name = node.expression.name.getText();
        const type = checker.getTypeAtLocation(receiver);

        violation =
          !fresh(receiver, checker) &&
          ((arrayMutators.has(name) && builtin(type, "Array")) ||
            (builtin(type, "Map") &&
              ["set", "delete", "clear"].includes(name)) ||
            (builtin(type, "Set") &&
              ["add", "delete", "clear"].includes(name)));
        if (
          builtin(type, "ObjectConstructor") &&
          [
            "assign",
            "defineProperty",
            "defineProperties",
            "setPrototypeOf",
          ].includes(name) &&
          node.arguments.length >= 2
        )
          violation = [
            SyntaxKind.Identifier,
            SyntaxKind.PropertyAccessExpression,
            SyntaxKind.ElementAccessExpression,
          ].includes(node.arguments[0].kind);
      }
      if (violation)
        diagnostics.push({
          filename,
          offset: node.getStart(),
          length: node.end - node.getStart(),
          message: "Modifying existing data is not allowed.",
        });
      node.forEachChild(visit);
    };
    visit(source);
  }
  return diagnostics;
}

export function checkMutationFiles(configPath, filenames) {
  const api = new API();
  let program;
  try {
    const config = api.parseConfigFile(resolve(configPath));
    program = api.createProgram(
      [...new Set([...config.fileNames, ...filenames.map((f) => resolve(f))])],
      config.options,
    );
    return mutationDiagnostics(
      program,
      filenames.map((f) => resolve(f)),
    );
  } finally {
    program?.dispose();
    api.close();
  }
}

export function mutationPolicyFiles(root, files) {
  return files.filter((file) => {
    const relative = file.slice(root.length + 1).replaceAll("\\", "/");
    return (
      /^packages\/app\/src\/.*\.(ts|tsx)$/.test(relative) &&
      !/(\.test\.tsx?|\.spec\.ts|\/mbt-shared\.ts|\.gen\.[^/]+)$/.test(relative)
    );
  });
}
