import {
  SignatureKind,
  TypeFlags,
  TypePredicateKind,
} from "@typescript/native/sync";
import { NodeFlags, SyntaxKind as K } from "@typescript/native/ast";

const wrappers = new Set([
  K.ParenthesizedExpression,
  K.AwaitExpression,
  K.AsExpression,
  K.TypeAssertionExpression,
  K.NonNullExpression,
  K.SatisfiesExpression,
]);
const calls = new Set([
  K.CallExpression,
  K.NewExpression,
  K.TaggedTemplateExpression,
]);
const functions = new Set([
  K.ArrowFunction,
  K.FunctionExpression,
  K.FunctionDeclaration,
]);

/** Inspect a native source file using its owning TypeScript 7.1 checker. */
export function explicitCallResults(source, checker) {
  const diagnostics = [];
  const reported = new Set();
  const report = (node, messageId) => {
    const start = node.getStart(source);
    if (reported.has(start)) return;
    reported.add(start);
    diagnostics.push({
      ruleId: "dnd/explicit-call-results",
      messageId,
      fileName: source.fileName,
      start,
      end: node.end,
    });
  };
  const controlsFlow = (node) => {
    if (node.kind !== K.CallExpression) return false;
    const signature = checker.getResolvedSignature(node);
    if (checker.isUnknownSignature(signature)) return false;
    const predicate = checker.getTypePredicateOfSignature(signature);
    return (
      predicate?.kind === TypePredicateKind.AssertsIdentifier ||
      predicate?.kind === TypePredicateKind.AssertsThis ||
      (checker.getReturnTypeOfSignature(signature).flags & TypeFlags.Never) !==
        0
    );
  };
  const checkDiscard = (node) => {
    if (wrappers.has(node.kind)) return checkDiscard(node.expression);
    if (node.kind === K.VoidExpression) return checkDiscard(node.expression);
    if (calls.has(node.kind)) {
      if (!controlsFlow(node)) report(node, "discarded");
    } else if (node.kind === K.ConditionalExpression) {
      checkDiscard(node.whenTrue);
      checkDiscard(node.whenFalse);
    } else if (node.kind === K.BinaryExpression) {
      const operator = node.operatorToken.kind;
      if (
        [
          K.AmpersandAmpersandToken,
          K.BarBarToken,
          K.QuestionQuestionToken,
        ].includes(operator)
      )
        checkDiscard(node.right);
      if (operator === K.CommaToken) {
        checkDiscard(node.left);
        checkDiscard(node.right);
      }
    }
  };
  const contextDiscardsReturn = (node) => {
    const type = checker.getContextualType(node);
    return type
      ? checker
          .getSignaturesOfType(type, SignatureKind.Call)
          .some(
            (signature) =>
              (checker.getReturnTypeOfSignature(signature).flags &
                TypeFlags.Void) !==
              0,
          )
      : false;
  };
  const visit = (node, ancestors) => {
    if (node.kind === K.ExpressionStatement) checkDiscard(node.expression);
    if (node.kind === K.VoidExpression) checkDiscard(node.expression);
    if (node.kind === K.ForStatement) {
      if (
        node.initializer &&
        node.initializer.kind !== K.VariableDeclarationList
      )
        checkDiscard(node.initializer);
      if (node.incrementor) checkDiscard(node.incrementor);
    }
    if (
      node.kind === K.BinaryExpression &&
      node.operatorToken.kind === K.CommaToken
    )
      checkDiscard(node.left);
    if (
      node.kind === K.ArrowFunction &&
      node.body.kind !== K.Block &&
      contextDiscardsReturn(node)
    )
      checkDiscard(node.body);
    if (node.kind === K.ReturnStatement && node.expression) {
      const owner = ancestors.findLast((ancestor) =>
        functions.has(ancestor.kind),
      );
      if (
        owner &&
        owner.kind !== K.FunctionDeclaration &&
        contextDiscardsReturn(owner)
      )
        checkDiscard(node.expression);
    }
    node.forEachChild((child) => {
      visit(child, [...ancestors, node]);
    });
  };
  visit(source, []);
  return diagnostics;
}

/** Approve only explicitly typed const identifiers, never destructuring or untyped bindings. */
export function typedDiscardExemptions(source) {
  const exemptions = [];
  const visit = (node, parent) => {
    if (
      node.kind === K.VariableDeclaration &&
      node.name.kind === K.Identifier &&
      node.name.text.startsWith("_") &&
      node.type &&
      node.initializer &&
      parent.kind === K.VariableDeclarationList &&
      (parent.flags & NodeFlags.Const) !== 0
    ) {
      const offset = node.name.getStart(source);
      exemptions.push({
        filename: source.fileName,
        offset: Buffer.byteLength(source.text.slice(0, offset)),
        length: Buffer.byteLength(source.text.slice(offset, node.name.end)),
      });
    }
    node.forEachChild((child) => {
      visit(child, node);
    });
  };
  visit(source, undefined);
  return exemptions;
}
