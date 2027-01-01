import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { start, experiment } from "../bedr-authoring-resume/trial.mjs";
import { experiment as extended } from "./bridge.mjs";
const plans = JSON.parse(
  execFileSync("dhall-to-json", [
    "--file",
    fileURLToPath(new URL("plans.dhall", import.meta.url)),
  ]),
);
function setup(name) {
  const op = plans[name];
  if (!op) throw Error(name);
  if (op.kind !== "save") return start(op);
  const save = start({ ...plans.delegated, ...plans.charged });
  const id = "synthetic_response";
  save.rules.push({
    id,
    name: "Synthetic response",
    srd: [{ at: "synthetic", quote: "Test only" }],
    omits: [],
    statements: [
      {
        kind: "after",
        event: { kind: "damage_dealt", dealer: "me", target: "anyone" },
        do: [op],
      },
    ],
  });
  save.world.rules[0].response = id;
  return save;
}
function play(name, roll, nested = false) {
  const core = (plans[name].kind === "save" ? extended : experiment)();
  let save = setup(name);
  const answer = (about, value) => {
    const q = core.open(save).question;
    assert.equal(q?.about, about);
    save = JSON.parse(JSON.stringify(core.submit(save, q.id, value)));
  };
  answer("attack roll", [13]);
  answer("pay for this hit", true);
  answer("insert another attack", nested);
  if (nested) {
    answer("attack roll", [13]);
    answer("Uncanny Dodge", false);
    answer("damage roll", [4]);
  }
  answer("Uncanny Dodge", false);
  answer("damage roll", [6]);
  const before = core.open(save);
  assert.equal(before.world.creatures.B.hp, nested ? 20 : 24);
  assert.equal(before.world.creatures.B.reaction, true);
  answer("dex save", [roll]);
  const after = core.open(save);
  const asks = after.state === "asks";
  if (asks) {
    assert.equal(after.question.decider, "B");
    assert.equal(after.world.creatures.B.reaction, false);
    answer("push how many feet", "5");
  }
  const end = core.open(save);
  assert.equal(end.state, "settled");
  assert.equal(end.world.creatures.A.uses.synthetic_rider, 0);
  assert.equal(end.world.creatures.B.hp, nested ? 20 : 24);
  assert.equal(end.world.creatures.B.reaction, !asks);
  assert.deepEqual(end.world.creatures.B.at, asks ? [10, 0] : [5, 0]);
  const saves = end.facts.filter(
    (f) => f.kind === "rolled" && f.what === "save",
  );
  assert.equal(saves.length, 1);
  assert.equal(saves[0].outcome, roll >= 13 ? "success" : "failure");
  return asks;
}
for (const [name, expected] of Object.entries({
  flat: [true, true],
  stop: [false, false],
  onFailure: [true, false],
  onSuccess: [false, true],
})) {
  const pair = [12, 13].map((n) => play(name, n));
  assert.deepEqual(pair, expected);
  assert.deepEqual(
    [12, 13].map((n) => play(name, n, true)),
    expected,
  );
  console.log(
    name,
    "push offered after 12 / 13:",
    ...pair,
    "(direct and nested)",
  );
}

function priceProbe(dodge, price) {
  const save = setup("onFailure");
  const ordinary = price === "standalone";
  save.world.rules[0].plan = { ...plans.regardless, ...plans[price] };
  if (ordinary) {
    const grant = save.world.rules[0];
    save.world.rules[0] = { id: "free", rule: grant.response, at: "", on: "A" };
  }
  const core = (ordinary ? experiment : extended)();
  let cursor = save;
  const answer = (about, value) => {
    const q = core.open(cursor).question;
    assert.equal(q?.about, about);
    cursor = core.submit(cursor, q.id, value);
  };
  answer("attack roll", [13]);
  if (!ordinary) {
    answer("pay for this hit", true);
    answer("insert another attack", false);
  }
  answer("Uncanny Dodge", dodge);
  answer("damage roll", [6]);
  answer("dex save", [12]);
  if (dodge && price === "charged") {
    assert.throws(() => core.open(cursor), /Reaction already spent/);
    return "blocked";
  }
  const result = core.open(cursor);
  assert.equal(result.question.about, "push how many feet");
  return result.world.creatures.B.reaction ? "available" : "spent";
}
for (const price of ["standalone", "charged", "free"]) {
  const pair = [false, true].map((dodge) => priceProbe(dodge, price));
  assert.deepEqual(
    pair,
    price === "charged" ? ["spent", "blocked"] : ["available", "spent"],
  );
  console.log(price, "Reaction at push after decline / Dodge:", ...pair);
}
