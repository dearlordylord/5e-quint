import askForTheDeadToo from "./ask-for-the-dead-too.mjs";
import typeOnlyUnused from "./type-only-unused.mjs";
import assertedMembership from "./asserted-membership.mjs";
import conditionalAssignment from "./conditional-assignment.mjs";
import sharedFixedValues from "./shared-fixed-values.mjs";
import switchDefaults from "./switch-defaults.mjs";
import workspaceImportDirection from "./workspace-import-direction.mjs";

export default {
  meta: { name: "dnd" },
  rules: {
    "ask-for-the-dead-too": askForTheDeadToo,
    "type-only-unused": typeOnlyUnused,
    "asserted-membership": assertedMembership,
    "conditional-assignment": conditionalAssignment,
    "shared-fixed-values": sharedFixedValues,
    "switch-defaults": switchDefaults,
    "workspace-import-direction": workspaceImportDirection,
    "typed-discards": {
      meta: {
        type: "problem",
        schema: [],
        messages: {
          untyped:
            "An explicit discard must be a const binding with a type annotation.",
        },
      },
      create(context) {
        return {
          VariableDeclarator(node) {
            if (
              node.id.type !== "Identifier" ||
              !node.id.name.startsWith("_") ||
              !node.init
            )
              return;
            if (node.parent.kind !== "const" || !node.id.typeAnnotation) {
              context.report({ node: node.id, messageId: "untyped" });
            }
          },
        };
      },
    },
  },
};
