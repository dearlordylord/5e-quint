export default {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      newDefault:
        "Replace this switch default with explicit cases and a compiler-checked exhaustive result.",
    },
  },
  create(context) {
    return {
      "SwitchCase[test=null]"(node) {
        context.report({ node, messageId: "newDefault" });
      },
    };
  },
};
