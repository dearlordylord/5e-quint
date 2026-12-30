import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { run } from "../../ordered-hit/core";
import { cases } from "./cases";
import type { Case } from "./cases";
import type { Being } from "./rules";

const show = (value: unknown) => JSON.stringify(value) ?? "none";

function outcome({
  start,
  rules,
  attempt,
  questions,
  end,
  losses,
}: Case): string {
  let step = "before any question";
  try {
    const { world } = run(
      attempt(),
      { creatures: start, turn: 1, losses: {} },
      questions.map(([, answer]) => answer),
      {
        rules,
        observeQuestion(prompt, _world, index) {
          const expected = questions[index]?.[0] ?? "nothing more";
          assert(
            prompt === expected,
            `expected "${expected}", asked "${prompt}"`,
          );
          step = `after "${prompt}"`;
        },
      },
    );
    step = "at the end";
    for (const [id, facts] of Object.entries(end)) {
      const actual = world.creatures[id] as Being;
      const seen = {
        ...actual,
        tempHp: actual.tempHp ?? 0,
        dead: actual.dead ?? false,
        prone: actual.prone ?? false,
        deathFailures: actual.deathFailures ?? 0,
        effects: Object.keys(actual.effects ?? {}).toSorted(),
      };
      const wrong = Object.entries(facts).flatMap(([name, value]) => {
        const found = seen[name as keyof typeof seen];
        return show(found) === show(value)
          ? []
          : [`${name} ${show(found)} instead of ${show(value)}`];
      });
      assert(wrong.length === 0, `${id} ${wrong.join(", ")}`);
    }
    if (losses)
      assert(
        show(world.losses) === show(losses),
        `HP lost ${show(world.losses)} instead of ${show(losses)}`,
      );
    return "pass";
  } catch (error) {
    return `${step}: ${(error as Error).message}`;
  }
}

const { values } = parseArgs({
  options: { record: { type: "boolean" }, only: { type: "string" } },
});
const retained = join(__dirname, "first-divergences.json");
const selected = cases.filter(({ id }) => id.startsWith(values.only ?? ""));
const observed = Object.fromEntries(
  selected.map((entry) => [entry.id, outcome(entry)]),
);
for (const { id, kind } of selected)
  console.log(`${kind.padEnd(12)} ${id}\n             ${observed[id]}`);
for (const { id, kind } of selected) {
  if (kind === "without") assert.equal(observed[id], "pass", id);
  if (kind === "removal") assert.notEqual(observed[id], "pass", id);
}
if (values.record)
  writeFileSync(retained, `${JSON.stringify(observed, null, 2)}\n`);
else {
  const expected = JSON.parse(readFileSync(retained, "utf8")) as object;
  for (const [id, result] of Object.entries(observed))
    assert.equal(result, expected[id as never], id);
}
