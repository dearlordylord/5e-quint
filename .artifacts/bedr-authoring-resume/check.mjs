import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { start, experiment } from "./trial.mjs";

const cwd = fileURLToPath(new URL(".", import.meta.url));
const compile = (file) =>
  JSON.parse(execFileSync("dhall-to-json", ["--file", file], { cwd }));
const exact = compile("../bedr-authoring-survey/tables.dhall").synthetic;
const variant = compile("variant.dhall");
const core = experiment();
const fresh = (job) =>
  JSON.parse(
    execFileSync(
      process.execPath,
      ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "resume.mjs"],
      { cwd, input: JSON.stringify(job), stdio: ["pipe", "pipe", "pipe"] },
    ),
  );
const attack = ["attack roll", [13]];
const pay = ["pay for this hit", true];
const nest = ["insert another attack", true];
const direct = ["insert another attack", false];
const dodge = ["Uncanny Dodge", true];
const decline = ["Uncanny Dodge", false];
const damage = ["damage roll", [6]];
const outer = ["damage roll", [4]];
const saveRoll = ["dex save", [12]];
const push = ["push how many feet", "5"];

function run(label, plan, inputs, expected, extend = false) {
  const core = experiment(undefined, extend);
  let save = start(plan);
  let opened = core.open(save);
  const checkpoints = [];
  for (const [about, answer] of inputs) {
    assert.equal(opened.question?.about, about);
    const to = opened.question.id;
    checkpoints.push({ save, opened, to });
    const resumed = fresh({ save, to, answer, extend });
    save = core.submit(save, to, answer);
    opened = core.open(save);
    assert.deepEqual(resumed, { save, opened });
  }
  assert.equal(opened.state, "settled");
  const { A, B } = opened.world.creatures;
  const outcome = [
    A.uses.synthetic_rider,
    B.hp,
    B.reaction,
    B.at[0],
    opened.facts.filter((f) => f.kind === "rolled" && f.what === "save").length,
  ];
  assert.deepEqual(outcome, expected);
  assert.equal(opened.world.settled, 1);
  assert.throws(
    () => core.submit(save, checkpoints.at(-1).to, [12]),
    /Nothing is asked/,
  );
  console.log(
    label,
    inputs.length,
    "restarts, [uses, hp, reaction, x, saves]",
    outcome,
  );
  return checkpoints;
}

const nested = run(
  "nested dodge",
  exact,
  [attack, pay, nest, attack, dodge, damage, outer, saveRoll],
  [0, 23, false, 5, 1],
);
run(
  "direct dodge",
  exact,
  [attack, pay, direct, dodge, damage, saveRoll],
  [0, 27, false, 5, 1],
);
run(
  "no payment",
  exact,
  [attack, ["pay for this hit", false], decline, damage],
  [1, 24, true, 5, 0],
);
run(
  "push variant",
  variant,
  [attack, pay, direct, decline, damage, push],
  [0, 24, false, 10, 0],
);

const child = nested[5],
  parent = nested[6],
  waiting = nested[7];
assert.equal(child.opened.question.about, parent.opened.question.about);
assert.notEqual(child.to, parent.to);
assert.throws(() => core.submit(parent.save, child.to, [6]), /open question/);
assert.throws(
  () => core.submit(waiting.save, waiting.to, [1.5]),
  /possible answer/,
);
assert.deepEqual(fresh({ save: waiting.save }).opened, waiting.opened);
assert.equal(experiment("anyHit").open(parent.save).question.about, "dex save");
assert.throws(
  () => experiment("stale").open(waiting.save),
  /Missing host operation: reaction movement/,
);
console.log(
  "stale child answer and fractional save refused, both broken readers detected",
);

let save = start(exact);
for (const [, answer] of [attack, pay, direct, decline, damage]) {
  save = core.submit(save, core.open(save).question.id, answer);
}
assert.throws(
  () => core.open(save),
  /Missing host operation: reaction movement/,
);
console.log(
  "exact rule, reaction available: blocked at voluntary reaction movement",
);

const extended = experiment(undefined, true);
const movement = run(
  "exact + movement",
  exact,
  [attack, pay, direct, decline, damage, ["move five feet", "[10,0]"]],
  [0, 24, false, 10, 0],
  true,
).at(-1);
assert.deepEqual(movement.save, save);
assert.equal(movement.opened.question.decider, "B");
assert.equal(movement.opened.world.creatures.B.reaction, false);
assert.deepEqual(movement.opened.world.creatures.B.at, [5, 0]);
assert.throws(
  () => extended.submit(save, movement.to, "[99,0]"),
  /possible answer/,
);
const other = fresh({
  save,
  to: movement.to,
  answer: "[5,5]",
  extend: true,
}).opened;
assert.deepEqual(other.world.creatures.B.at, [5, 5]);
assert.equal(other.world.moved, 0);
assert.equal(other.world.creatures.B.hp, 24);
assert.equal(other.world.creatures.A.uses.synthetic_rider, 0);
assert.equal(other.state, "settled");
console.log(
  "same save, alternative destination accepted, illegal destination refused",
);
