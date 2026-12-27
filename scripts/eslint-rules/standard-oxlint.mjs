export default {
  meta: { name: "standard-policy" },
  rules: {
    "double-assertion": {
      meta: {
        type: "problem",
        schema: [],
        messages: {
          forbidden: "Double type assertion (as A as B) is forbidden.",
        },
      },
      create(context) {
        return {
          "TSAsExpression > TSAsExpression"(node) {
            context.report({ node, messageId: "forbidden" });
          },
        };
      },
    },
    "no-suppression": {
      meta: {
        type: "problem",
        schema: [],
        messages: {
          forbidden: "MCP and Surface checks cannot be suppressed inline.",
        },
      },
      create(context) {
        return {
          Program() {
            for (const comment of context.sourceCode.getAllComments()) {
              if (
                /^\s*(?:eslint|oxlint)-(?:disable|enable)(?:-next-line|-line)?\b/.test(
                  comment.value,
                )
              )
                context.report({ loc: comment.loc, messageId: "forbidden" });
            }
          },
        };
      },
    },
  },
};
