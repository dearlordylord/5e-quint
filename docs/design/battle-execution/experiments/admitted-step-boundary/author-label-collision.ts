import assert from "node:assert/strict";
import {
  applyDamage,
  resolveAttack,
  type Attack,
  type DamageResult,
  type FixtureOptions,
  type Hit,
  type Procedure,
  type Rules,
  type World,
} from "../ordered-hit/core";
import { suppliedAdjacentSight } from "../ordered-hit/fixture-observer-sight";
import { hellishRebuke } from "../ordered-hit/rules";
import {
  admit,
  answer,
  openBattle,
  revisit,
  type Admission,
  type Battle,
} from "./spark-admission/owner";

const initial: World = {
  creatures: {
    striker: { hp: 22, maxHp: 22, ac: 15 },
    target: { hp: 22, maxHp: 22, ac: 15, reaction: true, slot: true },
  },
  turn: 1,
  losses: {},
};
const spark = { id: "Spark", source: "striker", target: "target", amount: 4 };
const renamedSpark = { ...spark, id: "Sparkle" };
const sparkReceipt = { ...spark, hpLoss: 4 };
const ray: Attack = {
  id: "Ray",
  attacker: "striker",
  target: "target",
  bonus: 8,
  flatDamage: 0,
  baseDamage: { name: "Cold", dice: { count: 1, sides: 8 } },
};
const sameLabelRay = { ...ray, id: spark.id };
const rayReceipt = {
  ...sparkReceipt,
  hit: { attack: sameLabelRay, total: 16 },
};

function throughSave(battle: Battle): Battle {
  return JSON.parse(JSON.stringify(battle));
}

function watch() {
  const seen: DamageResult[] = [];
  const observer: Rules = {
    *damageTaken(result) {
      seen.push(result);
    },
  };
  return { seen, options: { rules: [observer] } };
}

function attack(shot: Attack) {
  return resolveAttack(shot, [], (hit) => hit);
}

/** Admits a procedure and answers it, loading a save before every answer. */
function playWithSaves<A>(
  start: Battle,
  procedure: () => Procedure<A>,
  answers: readonly (readonly [prompt: string, value: unknown, hp: number])[],
  options: FixtureOptions = {},
) {
  let turn = admit(start, procedure(), options);
  for (const [prompt, value, hp] of answers) {
    assert.equal(turn.kind, "waiting");
    turn = revisit(
      throughSave(turn.battle),
      turn.admission,
      procedure(),
      options,
    );
    assert.equal(turn.kind, "waiting");
    assert.equal(turn.question.prompt, prompt);
    assert.equal(turn.world.creatures.target.hp, hp, `HP at ${prompt}`);
    turn = answer(turn.battle, turn.question, value, procedure(), options);
  }
  assert.equal(turn.kind, "finished");
  return turn;
}

function settledSpark() {
  const { seen, options } = watch();
  const first = admit(openBattle(initial), applyDamage(spark), options);
  assert.equal(first.kind, "finished");
  assert.equal(first.world.creatures.target.hp, 18);
  assert.deepEqual(seen, [sparkReceipt]);
  return { first, seen, options };
}

function sameAdmissionNewLabel() {
  const { first, seen, options } = settledSpark();
  const again = revisit(
    throughSave(first.battle),
    first.admission,
    applyDamage(renamedSpark),
    options,
  );
  assert.equal(again.world.creatures.target.hp, 18);
  assert.equal(again.kind, "settled");
  assert.equal(seen.length, 1, "notifications after the revisit");
}

function newAdmissionSameLabel() {
  const { first } = settledSpark();
  for (const shot of [sameLabelRay, ray]) {
    const second = playWithSaves(first.battle, () => attack(shot), [
      [`${shot.id} attack`, [8], 18],
      [`${shot.id} damage Cold`, [4], 18],
    ]);
    assert.equal(second.world.creatures.target.hp, 14);
    assert.equal((second.result as Hit).total, 16);
  }
  // One uninterrupted run counts the notifications without a rebuilt prefix.
  const { seen, options } = watch();
  const roll = admit(first.battle, attack(sameLabelRay), options);
  assert.equal(roll.kind, "waiting");
  const damage = answer(
    roll.battle,
    roll.question,
    [8],
    attack(sameLabelRay),
    options,
  );
  assert.equal(damage.kind, "waiting");
  assert.deepEqual(seen, []);
  const hit = answer(
    damage.battle,
    damage.question,
    [4],
    attack(sameLabelRay),
    options,
  );
  assert.equal(hit.world.creatures.target.hp, 14);
  assert.deepEqual(seen, [rayReceipt]);
}

const rebuke = {
  rules: [hellishRebuke("target", { striker: suppliedAdjacentSight })],
};

function pauseInsideResponse() {
  const { seen, options } = watch();
  const rules = { rules: [...options.rules, ...rebuke.rules] };
  const offered = admit(openBattle(initial), applyDamage(spark), rules);
  assert.equal(offered.kind, "waiting");
  assert.equal(offered.question.prompt, "Spark Hellish Rebuke?");
  assert.equal(offered.world.creatures.target.hp, 18);
  assert.deepEqual(seen, [sparkReceipt]);

  seen.length = 0;
  const restored = revisit(
    throughSave(offered.battle),
    offered.admission,
    applyDamage(renamedSpark),
    rules,
  );
  assert.equal(restored.kind, "waiting");
  assert.deepEqual(restored.question, {
    ...offered.question,
    prompt: "Sparkle Hellish Rebuke?",
  });
  assert.deepEqual(restored.world, {
    ...offered.world,
    losses: { Sparkle: 4 },
  });
  // The rebuilt run holds one application in total, not a second one.
  assert.deepEqual(seen, [{ ...sparkReceipt, id: "Sparkle" }]);

  const ended = playWithSaves(
    openBattle(initial),
    () => applyDamage(spark),
    [
      ["Spark Hellish Rebuke?", true, 18],
      ["Spark Hellish Rebuke save succeeds", true, 18],
      ["Spark Hellish Rebuke damage", [7, 5], 18],
    ],
    rebuke,
  );
  const { striker, target } = ended.world.creatures;
  assert.equal(striker.hp, 16);
  assert.deepEqual(target, {
    ...initial.creatures.target,
    hp: 18,
    dead: false,
    reaction: false,
    slot: false,
  });
}

function twoApplicationsInOneParent() {
  function* sparkThenRay() {
    yield* applyDamage(spark);
    yield* attack(sameLabelRay);
  }
  function* sparkTwice() {
    yield* applyDamage(spark);
    yield* applyDamage(spark);
  }
  const mixed = playWithSaves(openBattle(initial), sparkThenRay, [
    ["Spark attack", [8], 18],
    ["Spark damage Cold", [4], 18],
  ]);
  const { seen, options } = watch();
  const twins = admit(openBattle(initial), sparkTwice(), options);
  assert.equal(twins.kind, "finished");
  assert.deepEqual(seen, [sparkReceipt, sparkReceipt]);
  for (const [parent, ended] of [
    [sparkThenRay, mixed],
    [sparkTwice, twins],
  ] as const) {
    assert.equal(ended.world.creatures.target.hp, 14);
    assert.deepEqual(ended.world.losses, { Spark: 8 });
    const again = revisit(
      throughSave(ended.battle),
      ended.admission,
      parent(),
      options,
    );
    assert.equal(again.world.creatures.target.hp, 14);
  }
  assert.equal(seen.length, 2, "notifications after both revisits");

  seen.length = 0;
  let turn = admit(openBattle(initial), sparkThenRay(), options);
  assert.equal(turn.kind, "waiting");
  assert.deepEqual(seen, [sparkReceipt]);
  turn = answer(turn.battle, turn.question, [8], sparkThenRay(), options);
  assert.equal(turn.kind, "waiting");
  seen.length = 0;
  turn = answer(turn.battle, turn.question, [4], sparkThenRay(), options);
  assert.equal(turn.kind, "finished");
  assert.deepEqual(seen, [sparkReceipt, rayReceipt]);
}

function sameAnswerTwice() {
  const procedure = () => applyDamage(spark);
  let turn = admit(openBattle(initial), procedure(), rebuke);
  for (const value of [true, true, [7, 5]]) {
    assert.equal(turn.kind, "waiting");
    const { question } = turn;
    const accepted = answer(turn.battle, question, value, procedure(), rebuke);
    for (const battle of [accepted.battle, throughSave(accepted.battle)]) {
      const second = answer(battle, question, value, procedure(), rebuke);
      assert.equal(second.kind, "refused", `second ${question.prompt}`);
      assert.deepEqual(second.battle, accepted.battle);
    }
    turn = accepted;
  }
  assert.equal(turn.kind, "finished");
  assert.equal(turn.world.creatures.target.hp, 18);
  assert.equal(turn.world.creatures.striker.hp, 16);
}

function neverIssued() {
  const { first } = settledSpark();
  assert.throws(
    () =>
      revisit(
        first.battle,
        (first.admission + 1) as Admission,
        applyDamage(spark),
      ),
    { message: "Admission 2 was never issued" },
  );
}

const rows = {
  "1 same admission, new label": sameAdmissionNewLabel,
  "2 new admission, same label": newAdmissionSameLabel,
  "3 pause inside the response": pauseInsideResponse,
  "4 two applications in one parent": twoApplicationsInOneParent,
  "5 same answer twice": sameAnswerTwice,
  "6 admission never issued": neverIssued,
};
for (const [name, row] of Object.entries(rows)) {
  try {
    row();
    console.log(`PASS ${name}`);
  } catch (error) {
    process.exitCode = 1;
    const reason = error instanceof Error ? error.message : String(error);
    console.log(`FAIL ${name}: ${reason.replaceAll(/\s+/g, " ")}`);
  }
}
