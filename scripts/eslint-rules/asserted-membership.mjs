export default {
  meta: {
    type: "suggestion",
    schema: [],
    messages: {
      unchecked:
        "Validate the candidate without an assertion; for a supported-value array, use an explicit some predicate.",
    },
  },
  create(context) {
    return {
      TSAsExpression(node) {
        if (
          node.typeAnnotation.type === "TSTypeReference" &&
          node.typeAnnotation.typeName.type === "Identifier" &&
          node.typeAnnotation.typeName.name === "const"
        )
          return;
        const call = node.parent;
        if (call.type !== "CallExpression" || !call.arguments.includes(node))
          return;
        const member = call.callee;
        if (member.type !== "MemberExpression") return;
        const includes = member.computed
          ? member.property.type === "Literal" &&
            member.property.value === "includes"
          : member.property.type === "Identifier" &&
            member.property.name === "includes";
        if (!includes) return;
        const predicate = context.sourceCode
          .getAncestors(node)
          .some(
            (ancestor) =>
              ancestor.returnType?.typeAnnotation.type === "TSTypePredicate",
          );
        if (predicate) context.report({ node, messageId: "unchecked" });
      },
    };
  },
};
