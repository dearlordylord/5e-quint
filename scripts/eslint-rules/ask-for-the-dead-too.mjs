// A creature that dies instantly has neither Unconscious nor Incapacitated
// (playing-the-game.md, "Falling Unconscious"), so code that asks for one of
// them alone overlooks the dead. packages/battle-runtime/src/zero-hp-lifecycle.ts
// has the four questions to ask instead.
const CONDITIONS = new Set(["incapacitated", "unconscious"]);
const FIELDS = new Set(["directIncapacitated", "unconscious"]);

export default {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      conditionAlone:
        "A dead creature may lack this condition. Ask incapacitatedOrDead or unconsciousOrDead, or incapacitatedByCondition or unconsciousByCondition where the dead don't count (zero-hp-lifecycle.ts).",
    },
  },
  create(context) {
    const report = (node) =>
      context.report({ node, messageId: "conditionAlone" });
    return {
      ImportSpecifier(node) {
        if (node.imported.name === "isIncapacitated") report(node);
      },
      CallExpression(node) {
        if (
          node.callee.type === "Identifier" &&
          node.callee.name === "hasCondition" &&
          CONDITIONS.has(node.arguments[1]?.value)
        )
          report(node);
      },
      MemberExpression(node) {
        if (!node.computed && FIELDS.has(node.property.name)) report(node);
      },
    };
  },
};
