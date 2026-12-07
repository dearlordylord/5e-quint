import { createHash } from "node:crypto";
import { relative, sep } from "node:path";
import existing from "./switch-defaults-existing.json" with { type: "json" };

function switchDefaultFingerprint(sourceCode, node) {
  const owners = sourceCode.getAncestors(node).flatMap((ancestor) => {
    if (ancestor.type === "FunctionDeclaration" && ancestor.id)
      return [ancestor.id.name];
    if (
      ancestor.type === "VariableDeclarator" &&
      ancestor.id.type === "Identifier" &&
      ["ArrowFunctionExpression", "FunctionExpression"].includes(
        ancestor.init?.type,
      )
    )
      return [ancestor.id.name];
    if (ancestor.type === "MethodDefinition")
      return [sourceCode.getText(ancestor.key)];
    return [];
  });
  const tokens = [node.parent.discriminant, node].map((part) =>
    sourceCode.getTokens(part).map(({ type, value }) => [type, value]),
  );
  return createHash("sha256")
    .update(JSON.stringify([owners, tokens]))
    .digest("hex");
}

export function createSwitchDefaultsRule(allowances) {
  return {
    meta: {
      type: "problem",
      schema: [],
      messages: {
        newDefault:
          "Replace this switch default with explicit cases or an exhaustive match. Existing switch exceptions do not admit new branches ({{fingerprint}}).",
        unusedException:
          "Remove or reduce the stale switch exception {{fingerprint}}: {{observed}} default branches remain, but {{allowed}} are allowed.",
      },
    },
    create(context) {
      const path = relative(context.cwd, context.filename).split(sep).join("/");
      const counts = new Map();
      return {
        "Program:exit"(node) {
          for (const [fingerprint, allowed] of Object.entries(
            allowances[path] ?? {},
          )) {
            const observed = counts.get(fingerprint) ?? 0;
            if (observed < allowed)
              context.report({
                node,
                messageId: "unusedException",
                data: { fingerprint, observed, allowed },
              });
          }
        },
        "SwitchCase[test=null]"(node) {
          const fingerprint = switchDefaultFingerprint(
            context.sourceCode,
            node,
          );
          const count = (counts.get(fingerprint) ?? 0) + 1;
          counts.set(fingerprint, count);
          if (count > (allowances[path]?.[fingerprint] ?? 0))
            context.report({
              node,
              messageId: "newDefault",
              data: { fingerprint },
            });
        },
      };
    },
  };
}

export default createSwitchDefaultsRule(existing);
