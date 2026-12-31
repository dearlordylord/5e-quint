import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync, readFileSync } from "node:fs";
import { format } from "prettier";
import * as first from "./first.mts";
import { second } from "./second.mts";
import { prepare, play } from "./core.mjs";

const dir = new URL(".", import.meta.url);
function dhall(file) {
  return JSON.parse(
    execFileSync("dhall-to-json", ["--file", file + ".dhall"], {
      cwd: dir,
      stdio: "pipe",
    }),
  );
}
assert.throws(
  () => dhall("negative"),
  (e) => e.stderr.toString().includes("Wrong type of function argument"),
);
const grant = (source, key, faces, count, spendable = false) => ({
  source,
  key,
  faces,
  count,
  spendable,
});
const ray = grant("ray", "R", 8, 3),
  aura = grant("aura", "E", 8, 2);
const rider = grant("rider", "S", 6, 3, true),
  echo = grant("echo", "X", 6, 4, true);
import { run } from "../../docs/design/battle-execution/experiments/ordered-hit/core.ts";
const step = (id, active = ["R", "E"], count = 0) => ({
  id,
  target: id,
  active,
  flatDamage: 0,
  baseDamage: { name: "base", dice: { count, sides: 6 } },
});
const outer = { id: "outer", budget: 1, attacks: [step("A"), step("B")] };
const inner = { id: "inner", budget: 1, attacks: [step("C"), step("D")] };
const nested = {
  ...outer,
  attacks: [{ ...step("A"), nested: inner }, step("B")],
};
const shot = { ...step("M", ["S", "F"], 1), flatDamage: 4 };
const once = (hit) => ({ id: "one", budget: 0, attacks: [hit] });
const fire = grant("fire", "F", 10, 1);
const initial = {
  turn: 1,
  losses: {},
  creatures: Object.fromEntries(
    [..."ABCDMPQ"].map((k) => [k, { hp: 40, maxHp: 40, ac: 12 }]),
  ),
};
function execute(plan, scene, answers) {
  const log = [];
  const result = run(play(plan, scene, log), initial, answers);
  return { ...result, log };
}
assert.throws(() => prepare(dhall("water"), [echo]), /options/);
console.log(
  "Dhall accepts Text water, publication refuses it. TS expects an error at the call.",
);
let previous;
for (const [name, value] of [
  ["dhall", { ...dhall("first"), second: dhall("second") }],
  ["ts", { ...first, second }],
]) {
  const file = new URL(name + ".json", dir);
  writeFileSync(
    file,
    await format(JSON.stringify(value, null, 2), { parser: "json" }),
  );
  const published = JSON.parse(readFileSync(file));
  if (previous) assert.deepEqual(published, previous);
  previous = published;
  const { spells, strike, second: other } = published;
  const magic = prepare(spells, [ray, aura]);
  const trick = prepare(strike, [rider, fire]);
  const combo = prepare(other, [echo]);
  console.log(
    name,
    "static dependencies",
    JSON.stringify(
      [magic, trick, combo].map((p) => ({
        choices: p.parts.map((t) => [t.scope, t.key]),
        repeat: p.repeat,
        costs: p.fees.map((f) => [f.key, f.cost, f.after]),
      })),
    ),
  );
  const trace = execute(magic, nested, [
    "fire",
    [15],
    "acid",
    [],
    [2, 2, 3],
    [4, 5],
    "cold",
    [15],
    "fire",
    [],
    [5, 5, 1],
    [2, 3],
    [15],
    "cold",
    [],
    [1, 2, 3],
    [4, 5],
    [15],
    "lightning",
    [],
    [1, 2, 3],
    [4, 4],
  ]);
  console.log("nested", trace.questions.join(" → "), trace.world.losses);
  assert.deepEqual(trace.world.losses, { A: 16, C: 16, D: 15, B: 14 });
  const colors = (key) =>
    trace.log
      .filter((e) => e[0] === "summary" && e[2] === key)
      .map((e) => [e[1], e[3]])
      .sort();
  assert.deepEqual(colors("R"), [
    ["A", "fire"],
    ["B", "fire"],
    ["C", "cold"],
    ["D", "cold"],
  ]);
  assert.deepEqual(colors("E"), [
    ["A", "acid"],
    ["B", "lightning"],
    ["C", "fire"],
    ["D", "cold"],
  ]);
  const miss = execute(magic, outer, ["fire", [2]]);
  assert.deepEqual(miss.questions, ["outer cast R", "A attack"]);
  assert.deepEqual(miss.world.losses, {});
  const falsePair = ["fire", [15], "acid", [], [1, 2, 3], [1, 1]];
  assert.deepEqual(execute(magic, outer, falsePair).world.losses, { A: 8 });
  assert.throws(
    () =>
      execute(magic, { ...outer, attacks: [step("A"), step("A")] }, [
        "fire",
        [15],
        "acid",
        [],
        [1, 1, 3],
        [1, 1],
      ]),
    /used target/,
  );
  const paid = execute(trick, once(shot), [
    [15],
    true,
    [4],
    [5, 3],
    [7],
    false,
  ]);
  console.log("paid", paid.questions.join(" → "), JSON.stringify(paid.log));
  assert.deepEqual(paid.questions, [
    "M attack",
    "M spend 1 S",
    "M damage base",
    "M damage S",
    "M damage F",
    "M save dex",
  ]);
  assert.deepEqual(paid.world.losses, { M: 23 });
  assert.equal(paid.world.creatures.M.prone, true);
  assert.deepEqual(paid.log.slice(0, 3), [
    ["pay", "M", "S", 1],
    ["save", "M", "dex", 17],
    ["response", "M", 23],
  ]);
  const declined = execute(trick, once({ ...shot, active: ["F"] }), [
    [15],
    [4],
    [7],
  ]);
  assert.deepEqual(declined.world.losses, { M: 15 });
  assert.deepEqual(declined.questions, [
    "M attack",
    "M damage base",
    "M damage F",
  ]);
  assert.deepEqual(
    execute(trick, once(shot), [[15], false, [4], [5, 3, 2], [7]]).world.losses,
    { M: 25 },
  );
  assert.deepEqual(
    execute(prepare({ ...strike, before: [] }, [rider, fire]), once(shot), [
      [15],
      [4],
      [5, 3, 2],
      [7],
    ]).world.losses,
    { M: 25 },
  );
  assert.throws(
    () => execute(trick, once(shot), [[15], true, [4], [5, 3, 2], [7], false]),
    /Invalid fixture answer: M damage S/,
  );
  const reordered = execute(prepare(strike, [fire, rider]), once(shot), [
    [15],
    true,
    [4],
    [7],
    [5, 3],
    true,
  ]);
  assert.deepEqual(reordered.world.losses, { M: 23 });
  assert.equal(reordered.world.creatures.M.prone, undefined);
  const noBudget = prepare(other, [{ ...echo, count: 1 }]);
  const cheap = execute(noBudget, once(step("P", ["X"])), [
    [15],
    "fire",
    [],
    [1],
  ]);
  assert.deepEqual(cheap.world.losses, { P: 1 });
  assert.ok(!cheap.questions.some((q) => q.includes("spend")));
  const result = execute(
    combo,
    { id: "echo", budget: 1, attacks: [step("P", ["X"]), step("Q", ["X"])] },
    [
      [15],
      "fire",
      true,
      [],
      [3, 3],
      true,
      false,
      [15],
      "cold",
      false,
      [],
      [1, 2, 3, 4],
    ],
  );
  console.log("second", result.questions.join(" → "), result.world.losses);
  assert.deepEqual(result.world.losses, { P: 6, Q: 10 });
  assert.deepEqual(
    result.questions.filter((q) => q.includes("save")),
    ["P save str", "P save dex"],
  );
  assert.equal(result.world.creatures.P.blinded, true);
  assert.equal(result.world.creatures.P.prone, undefined);
  assert.equal(result.world.creatures.Q.blinded, undefined);
  assert.throws(() => prepare(strike, [rider], "fall"), /attack required/);
  assert.throws(
    () => prepare(strike, [{ ...rider, spendable: false }]),
    /wrong pool role/,
  );
  assert.throws(
    () => prepare(strike, [rider, { ...rider, key: "other" }]),
    /ambiguous/,
  );
  assert.throws(
    () => prepare(strike, [{ ...rider, source: "other" }]),
    /missing/,
  );
  assert.throws(() => prepare({ ...strike, writeHP: 7 }, [rider]), /writeHP/);
  assert.throws(
    () =>
      prepare({ ...strike, before: [{ ...strike.before[0], cost: -1 }] }, [
        rider,
      ]),
    /bad offer/,
  );
  assert.throws(
    () =>
      prepare(
        {
          ...other,
          before: [
            {
              ...other.before[0],
              after: [
                ...other.before[0].after,
                { ability: "dex", onFailure: "teleport" },
              ],
            },
          ],
        },
        [echo],
      ),
    /onFailure/,
  );
  const unpaid = structuredClone(strike);
  unpaid.before[0].cost = 2;
  assert.throws(
    () =>
      execute(prepare(unpaid, [rider, fire]), once(shot), [
        [15],
        true,
        [4],
        [5, 3],
        [7],
        false,
      ]),
    /Invalid fixture answer: M damage S/,
  );
  const wrong = structuredClone(spells);
  wrong.repeatOn = wrong.parts[1].pool;
  assert.throws(
    () => execute(prepare(wrong, [ray, aura]), outer, falsePair),
    /Missing answer: B attack/,
  );
  const shifted = structuredClone(spells);
  shifted.parts[0].scope = "attack";
  assert.deepEqual(
    execute(prepare(shifted, [ray, aura]), outer, [[2]]).questions,
    ["A attack"],
  );
  console.log(
    "controls: cost 2 rejects M damage S, wrong source adds B attack, wrong scope loses cast on miss",
  );
}
