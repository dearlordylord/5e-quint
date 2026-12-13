const scalar = (node) => {
  if (node?.type === "Literal") {
    const value = node.value;
    return value === null ||
      ["string", "number", "boolean"].includes(typeof value)
      ? JSON.stringify([typeof value, value])
      : undefined;
  }
  if (
    node?.type === "UnaryExpression" &&
    node.operator === "-" &&
    node.argument.type === "Literal" &&
    typeof node.argument.value === "number"
  ) {
    return JSON.stringify(["number", -node.argument.value]);
  }
  return undefined;
};

const signature = (nodes) => {
  const values = nodes.map(scalar);
  return values.some((value) => value === undefined)
    ? undefined
    : JSON.stringify([...new Set(values)].sort());
};

const words = (name) =>
  name
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) => word.replace(/(ss)es$/, "$1").replace(/(?<!s)s$/, ""));

const subsequence = (shorter, longer) => {
  let index = 0;
  for (const word of longer) if (word === shorter[index]) index += 1;
  return index === shorter.length;
};

const relatedNames = (typeName, valueName) => {
  const typeWords = words(typeName);
  const valueWords = words(valueName);
  return (
    subsequence(typeWords, valueWords) || subsequence(valueWords, typeWords)
  );
};

export default {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      duplicate:
        "{{name}} repeats {{values}}. Put the fixed values in their shared scope and derive the union with typeof {{values}}[number]; use distinct branded contracts if the domains differ.",
    },
  },
  create(context) {
    const arrays = new Map();
    const aliases = [];
    return {
      VariableDeclarator(node) {
        if (node.id.type !== "Identifier") return;
        const initializer =
          node.init?.type === "TSSatisfiesExpression"
            ? node.init.expression
            : node.init;
        if (
          initializer?.type !== "TSAsExpression" ||
          initializer.typeAnnotation.type !== "TSTypeReference" ||
          initializer.typeAnnotation.typeName.type !== "Identifier" ||
          initializer.typeAnnotation.typeName.name !== "const" ||
          initializer.expression.type !== "ArrayExpression" ||
          initializer.expression.elements.length < 2
        )
          return;
        const key = signature(initializer.expression.elements);
        if (key !== undefined)
          arrays.set(key, [...(arrays.get(key) ?? []), node.id.name]);
      },
      TSTypeAliasDeclaration(node) {
        if (
          node.typeAnnotation.type !== "TSUnionType" ||
          node.typeAnnotation.types.some(
            (type) => type.type !== "TSLiteralType",
          )
        )
          return;
        const key = signature(
          node.typeAnnotation.types.map((type) => type.literal),
        );
        if (key !== undefined) aliases.push({ node, key });
      },
      "Program:exit"() {
        for (const { node, key } of aliases) {
          const values = arrays
            .get(key)
            ?.find((name) => relatedNames(node.id.name, name));
          if (values !== undefined)
            context.report({
              node,
              messageId: "duplicate",
              data: { name: node.id.name, values },
            });
        }
      },
    };
  },
};
