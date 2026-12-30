import assert from "node:assert/strict";
import { test } from "node:test";
import { lintLive } from "./live-oxlint-test-support.mjs";
import { lintRuleWithOxlint } from "./oxlint-rule-test-support.mjs";

const lint = (code) => lintRuleWithOxlint(code, "ask-for-the-dead-too");

for (const code of [
  'import { isIncapacitated } from "@dnd/shared-algebras/conditions-algebra";',
  'const down = hasCondition(conditions, "incapacitated");',
  'const down = hasCondition(conditions, "unconscious");',
  "const down = conditions.unconscious;",
  "const down = conditions.directIncapacitated;",
])
  test(`rejects ${code}`, () => {
    assert.deepEqual(
      lint(code).map(({ messageId }) => messageId),
      ["conditionAlone"],
    );
  });

test("accepts the shared questions and the other conditions", () => {
  assert.deepEqual(
    lint(
      'import { incapacitatedOrDead } from "../zero-hp-lifecycle.ts"; const down = incapacitatedOrDead(creature, conditions) || hasCondition(conditions, "prone") || hasCondition(conditions, condition);',
    ),
    [],
  );
});

const QUESTION =
  'import { hasCondition } from "@dnd/shared-algebras/conditions-algebra"; import type { ConditionState } from "@dnd/shared-algebras/conditions-algebra"; export const down = (state: ConditionState) => hasCondition(state, "unconscious");';
for (const [path, count] of [
  ["packages/battle-runtime/src/battle-reducer/dead-control.ts", 1],
  ["packages/battle-runtime/src/dead-control.test-support.ts", 0],
])
  test(`the root config finds ${count} in ${path}`, () => {
    const { diagnostics } = lintLive(QUESTION, path);
    assert.equal(
      diagnostics.filter(({ code }) => code === "dnd(ask-for-the-dead-too)")
        .length,
      count,
    );
  });
