function parameterIndex(definition) {
  return definition.node.params.findIndex(
    (parameter) =>
      parameter.range[0] <= definition.name.range[0] &&
      parameter.range[1] >= definition.name.range[1],
  );
}

function inTypeQuery(identifier) {
  for (let node = identifier.parent; node; node = node.parent) {
    if (node.type === "TSTypeQuery") return true;
    if (node.type === "Program" || node.type.endsWith("Statement"))
      return false;
  }
  return false;
}

export default {
  meta: {
    type: "problem",
    schema: [
      {
        type: "object",
        properties: { argsIgnorePattern: { type: "string" } },
        additionalProperties: false,
      },
    ],
    messages: {
      unused: "'{{name}}' is assigned a value but only used as a type.",
    },
  },
  create(context) {
    const argsIgnorePattern = context.options[0]?.argsIgnorePattern;
    return {
      "Program:exit"() {
        for (const scope of context.sourceCode.scopeManager.scopes) {
          for (const variable of scope.variables) {
            const definition = variable.defs.find((def) =>
              ["Variable", "FunctionName", "ClassName", "Parameter"].includes(
                def.type,
              ),
            );
            if (!definition || variable.eslintUsed) continue;
            if (
              definition.type === "Parameter" &&
              definition.node.type.startsWith("TS")
            )
              continue;
            const declaration = definition.node;
            const statement = declaration.parent;
            if (
              definition.type !== "Parameter" &&
              (statement?.parent?.type === "ExportNamedDeclaration" ||
                declaration.parent?.type === "ExportNamedDeclaration")
            )
              continue;
            if (definition.type === "Parameter") {
              if (
                argsIgnorePattern &&
                new RegExp(argsIgnorePattern).test(variable.name)
              )
                continue;
              if (
                scope.variables.some(
                  (other) =>
                    other.defs.some(
                      (def) =>
                        def.type === "Parameter" &&
                        def.node === definition.node &&
                        parameterIndex(def) > parameterIndex(definition),
                    ) &&
                    other.references.some(
                      (ref) => ref.isRead() && !inTypeQuery(ref.identifier),
                    ),
                )
              )
                continue;
            }
            const reads = variable.references.filter((reference) =>
              reference.isRead(),
            );
            if (
              !reads.some((reference) => inTypeQuery(reference.identifier)) ||
              reads.some(
                (reference) =>
                  !inTypeQuery(reference.identifier) &&
                  (definition.type === "Parameter" ||
                    reference.identifier.range[0] < declaration.range[0] ||
                    reference.identifier.range[1] > declaration.range[1]),
              )
            )
              continue;
            context.report({
              node: definition.name,
              messageId: "unused",
              data: { name: variable.name },
            });
          }
        }
      },
    };
  },
};

export const legacySuppressionRules = {
  "@typescript-eslint/no-unused-vars": [
    "eslint/no-unused-vars",
    "dnd/type-only-unused",
  ],
};
