// Counts the tokens of each rule that both versions express. Comments and
// formatting do not count.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

function tokensByName(...files: readonly string[]) {
  const sizes = new Map<string, number>();
  for (const file of files) {
    const text = readFileSync(join(__dirname, file), "utf8");
    const source = ts.createSourceFile(
      file,
      text,
      ts.ScriptTarget.Latest,
      true,
    );
    for (const statement of source.statements) {
      const name = ts.isVariableStatement(statement)
        ? statement.declarationList.declarations[0].name.getText()
        : ts.isFunctionDeclaration(statement) && statement.name?.text;
      if (!name) continue;
      let tokens = 0;
      const visit = (node: ts.Node) => {
        const children = node.getChildren(source);
        if (children.length === 0 && node.getText(source) !== "") tokens += 1;
        children.forEach(visit);
      };
      visit(statement);
      sizes.set(name, tokens);
    }
  }
  return sizes;
}

const before = tokensByName(
  "../ordered-hit/rules.ts",
  "../ordered-hit/sneak-attack.ts",
  "../ordered-hit/cunning-strike-trip.ts",
  "../ordered-hit/fires-burn.ts",
  "../composition-series/mastery-and-miss/mechanics.ts",
);
const after = tokensByName("rules.ts");
for (const [name, tokens] of after) {
  const old = before.get(name);
  if (old !== undefined) console.log(`${name}: ${old} → ${tokens}`);
}
