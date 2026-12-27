import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { API } from "@typescript/native/sync";
import * as ts from "@typescript/native/ast";

function normalizedText(node, sourceFile) {
  return node.getText(sourceFile).replaceAll(/\s+/gu, " ").trim();
}

function shortHash(value) {
  return createHash("sha256").update(value).digest("hex").slice(0, 12);
}

function declaredName(node, sourceFile) {
  if (node.name !== undefined) return normalizedText(node.name, sourceFile);
  let parent = node.parent;
  while (
    parent !== undefined &&
    (ts.isParenthesizedExpression(parent) ||
      ts.isAsExpression(parent) ||
      ts.isSatisfiesExpression(parent))
  ) {
    parent = parent.parent;
  }
  if (parent !== undefined && ts.isVariableDeclaration(parent)) {
    return normalizedText(parent.name, sourceFile);
  }
  if (
    parent !== undefined &&
    (ts.isPropertyAssignment(parent) || ts.isPropertyDeclaration(parent))
  ) {
    return normalizedText(parent.name, sourceFile);
  }
  return null;
}

function enclosingFunction(node) {
  let parent = node.parent;
  while (parent !== undefined) {
    if (ts.isFunctionLike(parent)) return parent;
    parent = parent.parent;
  }
  return null;
}

function callExpressionIdentity(call, node, sourceFile) {
  const expressionContainsNode =
    call.expression.pos <= node.pos && node.end <= call.expression.end;
  const operation = expressionContainsNode
    ? "iife"
    : normalizedText(call.expression, sourceFile);
  const argumentIndex = call.arguments.findIndex(
    (argument) => argument.pos <= node.pos && node.end <= argument.end,
  );
  const selectors = call.arguments
    .filter((_, index) => index !== argumentIndex)
    .map((argument) => normalizedText(argument, sourceFile))
    .join("|");
  const selectorSuffix =
    selectors === "" ? "" : `:selector-${shortHash(selectors)}`;
  return `call:${operation}:argument-${argumentIndex}${selectorSuffix}`;
}

function expressionOwnershipSite(parent, child, sourceFile) {
  if (ts.isPropertyAssignment(parent) || ts.isPropertyDeclaration(parent)) {
    return `property:${normalizedText(parent.name, sourceFile)}`;
  }
  if (ts.isVariableDeclaration(parent)) {
    return `variable:${normalizedText(parent.name, sourceFile)}`;
  }
  if (ts.isCallExpression(parent)) {
    return callExpressionIdentity(parent, child, sourceFile);
  }
  if (ts.isArrayLiteralExpression(parent)) {
    return `array-element:${parent.elements.findIndex(
      (element) => element.pos <= child.pos && child.end <= element.end,
    )}`;
  }
  if (ts.isConditionalExpression(parent)) {
    if (parent.whenTrue.pos <= child.pos && child.end <= parent.whenTrue.end) {
      return "conditional:true";
    }
    if (
      parent.whenFalse.pos <= child.pos &&
      child.end <= parent.whenFalse.end
    ) {
      return "conditional:false";
    }
  }
  return null;
}

function lexicalOwners(node, sourceFile) {
  const owners = [];
  let child = node;
  let parent = node.parent;
  let ownsExpression = ts.isFunctionExpression(node) && node.name !== undefined;
  while (parent !== undefined && !ts.isFunctionLike(parent)) {
    if (ts.isClassLikeDeclaration(parent)) {
      const name = declaredName(parent, sourceFile);
      owners.push(`class:${name ?? "anonymous"}`);
      ownsExpression = ts.isClassExpression(parent);
    } else if (ts.isObjectLiteralExpression(parent)) {
      const name = declaredName(parent, sourceFile);
      owners.push(`object:${name ?? "anonymous"}`);
      ownsExpression = true;
    } else if (ownsExpression) {
      const site = expressionOwnershipSite(parent, child, sourceFile);
      if (site !== null) owners.push(site);
    }
    child = parent;
    parent = parent.parent;
  }
  return owners.reverse();
}

function immediateCall(node) {
  let parent = node.parent;
  while (parent !== undefined && !ts.isFunctionLike(parent)) {
    if (ts.isCallExpression(parent)) return parent;
    parent = parent.parent;
  }
  return null;
}

function callIdentity(node, sourceFile) {
  const context = immediateCall(node);
  if (context === null) return "anonymous";
  return callExpressionIdentity(context, node, sourceFile);
}

function functionIdentity(node, sourceFile) {
  const enclosing = enclosingFunction(node);
  const functionPrefix =
    enclosing === null ? "module" : functionIdentity(enclosing, sourceFile);
  const prefix = lexicalOwners(node, sourceFile).reduce(
    (identity, owner) => `${identity}/owner:${owner}`,
    functionPrefix,
  );
  const name = declaredName(node, sourceFile);
  return name === null
    ? `${prefix}/${callIdentity(node, sourceFile)}`
    : `${prefix}/binding:${name}`;
}

export function complexityIdentityResolver() {
  const sources = new Map();
  return (filename, diagnostic) => {
    let source = sources.get(filename);
    if (source === undefined) {
      const api = new API();
      try {
        const lease = api.createSourceFile(
          filename,
          readFileSync(filename, "utf8"),
        );
        try {
          const functions = [];
          function visit(node) {
            if (ts.isFunctionLike(node)) {
              functions.push({
                pos: node.pos,
                end: node.end,
                identity: functionIdentity(node, lease.sourceFile),
              });
            }
            node.forEachChild(visit);
          }
          visit(lease.sourceFile);
          source = { text: lease.sourceFile.text, functions };
          sources.set(filename, source);
        } finally {
          lease.dispose();
        }
      } finally {
        api.close();
      }
    }
    const lines = source.text.split("\n");
    const position =
      lines
        .slice(0, diagnostic.line - 1)
        .reduce((offset, line) => offset + line.length + 1, 0) +
      diagnostic.column -
      1;
    const match = source.functions.findLast(
      (node) => node.pos <= position && position < node.end,
    );
    if (match === undefined)
      throw new Error(
        `No function syntax contains complexity diagnostic at ${filename}:${diagnostic.line}:${diagnostic.column}.`,
      );
    return match.identity;
  };
}
