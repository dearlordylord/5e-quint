// A creature loses Hit Points only through the shared damage procedure. A
// procedure that writes them itself leaves out what the loss asks: the choice
// at 0 Hit Points, the save to keep Concentration, a bond that shares the
// damage. The type AnsweredHitPointDamageApplication holds the callers of the
// procedure to those questions; this test finds the code that goes around it.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import ts from "typescript";
import { describe, expect, test } from "vitest";

/** The functions that set the Hit Points of a creature already in the battle. */
const WRITERS = new Set([
  "battleCreatureStateWithDamageProjection",
  "battleCreatureStateWithoutKnockOut",
  "nonKnockOutLifecycleFields",
]);

const OWNERS = [
  "battle-reducer/creature-hit-point-state.ts",
  "battle-reducer/damage-apply.ts",
];
/** They settle the Hit Points with which a creature enters the battle. */
const ADMISSION = [
  "battle-reducer/stat-block-combatant-execution.ts",
  "stat-block-combatant-admission.ts",
  "summonable-creature-mechanics.ts",
  "summonable-creature-projection.ts",
];

/** Whether a property gives a copied object Hit Points other than a creature's. */
const setsHitPoints = (property: ts.ObjectLiteralElementLike): boolean =>
  property.name !== undefined &&
  !ts.isComputedPropertyName(property.name) &&
  property.name.text === "hp" &&
  !(
    ts.isPropertyAssignment(property) &&
    ts.isPropertyAccessExpression(property.initializer) &&
    property.initializer.name.text === "hp"
  );

/** Whether a call ends a creature's knock-out and leaves its Hit Points as they are. */
const keepsHitPoints = ({ arguments: given }: ts.CallExpression): boolean => {
  const [creature, hitPoints] = given;
  return (
    creature !== undefined &&
    hitPoints !== undefined &&
    ts.isIdentifier(creature) &&
    ts.isPropertyAccessExpression(hitPoints) &&
    hitPoints.name.text === "hp" &&
    ts.isIdentifier(hitPoints.expression) &&
    hitPoints.expression.text === creature.text
  );
};

/** Whether the code copies a creature with other Hit Points, or has it done. */
function writesHitPoints(code: string): boolean {
  let writes = false;
  const visit = (node: ts.Node): void => {
    if (
      (ts.isObjectLiteralExpression(node) &&
        node.properties.some(ts.isSpreadAssignment) &&
        node.properties.some(setsHitPoints)) ||
      (ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        WRITERS.has(node.expression.text) &&
        !keepsHitPoints(node)) ||
      (ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        ts.isPropertyAccessExpression(node.left) &&
        node.left.name.text === "hp")
    )
      writes = true;
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile("code.ts", code, ts.ScriptTarget.Latest, true));
  return writes;
}

const productionFiles = readdirSync(import.meta.dirname, {
  recursive: true,
  encoding: "utf8",
})
  .map((file) => file.split(path.sep).join("/"))
  .filter(
    (file) =>
      file.endsWith(".ts") &&
      !/\.test(-support)?\.ts$/u.test(file) &&
      !file.startsWith("lab1349"),
  );

describe("who changes a creature's Hit Points", () => {
  test("only the shared damage procedure, once the creature is in the battle", () => {
    expect(
      productionFiles
        .filter((file) =>
          writesHitPoints(
            readFileSync(path.join(import.meta.dirname, file), "utf8"),
          ),
        )
        .sort(),
    ).toEqual([...OWNERS, ...ADMISSION].sort());
  });

  test.each([
    "const hurt = { ...target, hp: Hp(Number(target.hp) - damage) };",
    "const hp = Hp(0); const hurt = { ...target, hp };",
    "const hurt = battleCreatureStateWithDamageProjection(target, loss);",
    "const awake = battleCreatureStateWithoutKnockOut(target, Hp(0), conditions);",
    "const awake = battleCreatureStateWithoutKnockOut(target, other.hp, conditions);",
    "target.hp = Hp(0);",
  ])("control: it finds %s", (code) => {
    expect(writesHitPoints(code)).toBe(true);
  });

  // First aid wakes a knocked-out creature at the 1 Hit Point it has.
  test("control: ending a knock-out at the same Hit Points isn't a change", () => {
    expect(
      writesHitPoints(
        "const awake = battleCreatureStateWithoutKnockOut(target, target.hp, conditions);",
      ),
    ).toBe(false);
  });

  test("control: showing Hit Points isn't a change", () => {
    expect(
      writesHitPoints(
        "const left = { ...shown, hp: target.hp }; const same = { ...target };",
      ),
    ).toBe(false);
  });
});
