const loops = new Set([
  "DoWhileStatement",
  "ForInStatement",
  "ForOfStatement",
  "ForStatement",
  "WhileStatement",
]);

const switchExits = new Set([
  "BreakStatement",
  "ContinueStatement",
  "ReturnStatement",
  "ThrowStatement",
]);

function exitsSwitch(statement) {
  if (switchExits.has(statement.type)) return true;
  if (statement.type === "BlockStatement") {
    return statement.body.some(exitsSwitch);
  }
  if (statement.type === "IfStatement" && statement.alternate) {
    return (
      exitsSwitch(statement.consequent) && exitsSwitch(statement.alternate)
    );
  }
  return false;
}

function enclosingArms(assignment, declaration) {
  const arms = new Map();
  for (
    let child = assignment;
    child.parent && child.parent.range[0] >= declaration.range[1];
    child = child.parent
  ) {
    const parent = child.parent;
    // A branch outside a loop can execute several writes in the same arm.
    if (loops.has(parent.type)) return new Map();
    // Case tests are evaluated during dispatch, before any case body runs.
    if (parent.type === "SwitchCase" && child === parent.test) break;
    if (parent.type === "IfStatement" && child !== parent.test) {
      arms.set(parent, child);
    }
    if (parent.type === "SwitchStatement" && child.type === "SwitchCase") {
      arms.set(parent, child);
    }
  }
  return arms;
}

function distinctAlternatives(branch, first, second) {
  if (!first || !second || first === second) return false;
  if (branch.type === "IfStatement") return true;

  // Writes are visited in source order. A switch can reach the second
  // case from the first unless an intervening consequent forces an exit.
  const start = branch.cases.indexOf(first);
  const end = branch.cases.indexOf(second);
  return branch.cases
    .slice(start, end)
    .some((arm) => arm.consequent.some(exitsSwitch));
}

function areExclusive(first, second) {
  return [...first].some(([branch, arm]) =>
    distinctAlternatives(branch, arm, second.get(branch)),
  );
}

export default {
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Prefer expressions or returned values to branch-assigned placeholders.",
    },
    schema: [],
    messages: {
      placeholder:
        "Use an expression or return a value (or a record of values) from each branch instead of assigning '{{name}}' as a placeholder.",
    },
  },

  create(context) {
    return {
      "VariableDeclaration[kind='let'] > VariableDeclarator"(declaration) {
        if (declaration.id.type !== "Identifier") return;
        if (
          declaration.init &&
          (declaration.init.type !== "Literal" || declaration.init.regex)
        )
          return;
        if (declaration.parent.parent.type === "ExportNamedDeclaration") return;

        const [variable] = context.sourceCode.getDeclaredVariables(declaration);
        if (!variable || variable.scope.type === "global") return;

        const writes = variable.references.filter(
          (ref) => ref.isWrite() && ref.identifier !== declaration.id,
        );
        if (writes.length < 2) return;
        if (
          writes.some(({ identifier, from }) => {
            const assignment = identifier.parent;
            return (
              from.variableScope !== variable.scope.variableScope ||
              assignment.type !== "AssignmentExpression" ||
              assignment.operator !== "=" ||
              assignment.left !== identifier
            );
          })
        ) {
          return;
        }

        const arms = writes
          .map(({ identifier }) => identifier.parent)
          .sort((first, second) => first.range[0] - second.range[0])
          .map((assignment) => enclosingArms(assignment, declaration));

        const commonBranch = [...arms[0]].find(
          ([branch, firstArm]) =>
            arms.every((path) => path.has(branch)) &&
            arms.some((path) => path.get(branch) !== firstArm),
        )?.[0];
        if (!commonBranch) return;

        const reads = variable.references.filter(
          (ref) => ref.isRead() && ref.isValueReference !== false,
        );
        if (
          !reads.length ||
          reads.some(
            ({ identifier }) =>
              identifier.range[0] < commonBranch.range[1] ||
              identifier.parent.type === "ExportSpecifier",
          )
        ) {
          return;
        }

        if (
          arms.every((first, index) =>
            arms
              .slice(index + 1)
              .every((second) => areExclusive(first, second)),
          )
        ) {
          context.report({
            node: declaration.id,
            messageId: "placeholder",
            data: { name: declaration.id.name },
          });
        }
      },
    };
  },
};
