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
import { hellishRebuke, holyAura } from "../ordered-hit/rules";
import {
  admit,
  answer,
  openBattle,
  revisit,
  type Admission,
  type Battle,
  type Turn,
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
  let turn: Turn<A> = admit(start, procedure(), options);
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
    assert.equal(turn.battle.world.creatures.target.hp, hp, `HP at ${prompt}`);
    turn = answer(turn.battle, turn.question, value, procedure(), options);
  }
  assert.equal(turn.kind, "finished");
  return turn;
}

function settledSpark() {
  const { seen, options } = watch();
  const first = admit(openBattle(initial), applyDamage(spark), options);
  assert.equal(first.kind, "finished");
  assert.equal(first.battle.world.creatures.target.hp, 18);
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
  assert.equal(again.battle.world.creatures.target.hp, 18);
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
    assert.equal(second.battle.world.creatures.target.hp, 14);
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
  assert.equal(hit.battle.world.creatures.target.hp, 14);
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
  assert.equal(offered.battle.world.creatures.target.hp, 18);
  assert.deepEqual(seen, [sparkReceipt]);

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
  assert.deepEqual(restored.battle.world, {
    ...offered.battle.world,
    losses: { Sparkle: 4 },
  });
  // Each run holds one application. This array lies outside the world, so the
  // rebuilt run tells it again.
  assert.deepEqual(seen, [sparkReceipt, { ...sparkReceipt, id: "Sparkle" }]);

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
  const { striker, target } = ended.battle.world.creatures;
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
    assert.equal(ended.battle.world.creatures.target.hp, 14);
    assert.deepEqual(ended.battle.world.losses, { Spark: 8 });
    const again = revisit(
      throughSave(ended.battle),
      ended.admission,
      parent(),
      options,
    );
    assert.equal(again.battle.world.creatures.target.hp, 14);
  }
  assert.equal(seen.length, 2, "notifications after both revisits");

  seen.length = 0;
  let turn: Turn<void> = admit(openBattle(initial), sparkThenRay(), options);
  assert.equal(turn.kind, "waiting");
  assert.deepEqual(seen, [sparkReceipt]);
  turn = answer(turn.battle, turn.question, [8], sparkThenRay(), options);
  assert.equal(turn.kind, "waiting");
  assert.deepEqual(seen, [sparkReceipt, sparkReceipt]);
  turn = answer(turn.battle, turn.question, [4], sparkThenRay(), options);
  assert.equal(turn.kind, "finished");
  assert.equal(turn.battle.world.creatures.target.hp, 14);
  assert.deepEqual(seen, [
    sparkReceipt,
    sparkReceipt,
    sparkReceipt,
    rayReceipt,
  ]);
}

/** Accepts an answer once and submits it again, before and after a save. */
function answerTwice(
  turn: Turn<DamageResult>,
  value: unknown,
): Turn<DamageResult> {
  const procedure = () => applyDamage(spark);
  assert.equal(turn.kind, "waiting");
  const { question } = turn;
  const accepted = answer(turn.battle, question, value, procedure(), rebuke);
  for (const battle of [accepted.battle, throughSave(accepted.battle)]) {
    const second = answer(battle, question, value, procedure(), rebuke);
    assert.equal(second.kind, "refused", `second ${question.prompt}`);
    const { target } = second.battle.world.creatures;
    assert.equal(target.hp, 18, "HP shown with the refusal");
    assert.deepEqual(second.battle, accepted.battle);
  }
  return accepted;
}

function sameAnswerTwice() {
  let turn: Turn<DamageResult> = admit(
    openBattle(initial),
    applyDamage(spark),
    rebuke,
  );
  for (const value of [true, true, [7, 5]]) turn = answerTwice(turn, value);
  assert.equal(turn.kind, "finished");
  assert.equal(turn.battle.world.creatures.target.hp, 18);
  assert.equal(turn.battle.world.creatures.striker.hp, 16);
}

function neverIssued() {
  const { first } = settledSpark();
  for (const number of [0, -1, 0.5, first.admission + 1]) {
    assert.throws(
      () => revisit(first.battle, number as Admission, applyDamage(spark)),
      { message: `Admission ${number} was never issued` },
    );
  }
}

/** Admits Spark and stops at the target's Hellish Rebuke question. */
function sparkOffersRebuke(battle = openBattle(initial)) {
  const offered = admit(battle, applyDamage(spark), rebuke);
  assert.equal(offered.kind, "waiting");
  assert.equal(offered.question.prompt, "Spark Hellish Rebuke?");
  return offered;
}

function olderStepWhileAnotherWaits() {
  const older = sparkOffersRebuke();
  const declined = answer(
    older.battle,
    older.question,
    false,
    applyDamage(spark),
    rebuke,
  );
  assert.equal(declined.kind, "finished");
  const waiting = sparkOffersRebuke(declined.battle);
  assert.deepEqual(waiting.battle.world.creatures, {
    ...initial.creatures,
    target: { ...initial.creatures.target, hp: 14, dead: false },
  });

  const saved = throughSave(waiting.battle);
  const late = answer(saved, older.question, true, applyDamage(spark), rebuke);
  assert.equal(late.kind, "refused", "an older admission's answer");
  const again = revisit(saved, older.admission, applyDamage(spark), rebuke);
  assert.equal(again.kind, "settled", "the older admission");
  assert.throws(() => admit(saved, applyDamage(spark), rebuke), {
    message: "An earlier admission is still waiting",
  });
  for (const turn of [late, again])
    assert.deepEqual(turn.battle, waiting.battle);
  const owed = revisit(saved, waiting.admission, applyDamage(spark), rebuke);
  assert.equal(owed.kind, "waiting");
  assert.deepEqual(owed.question, waiting.question);
}

function differentProcedureOnReturn() {
  const offered = sparkOffersRebuke();
  const saved = throughSave(offered.battle);
  function* nothing() {}
  function* twoSparks() {
    yield* applyDamage(spark);
    yield* applyDamage(spark);
  }
  // Rebuke answers only the second Spark.
  const [damageTaken] = rebuke.rules.map((rule) => rule.damageTaken!);
  let sparks = 0;
  const secondOnly: Rules = {
    *damageTaken(result) {
      sparks++;
      if (sparks % 2 === 0) yield* damageTaken(result);
    },
  };
  const lost = /did not return to its question|Unused fixture answers/;
  const substitutes: Record<
    string,
    readonly [procedure: () => Procedure<unknown>, options: FixtureOptions]
  > = {
    "no damage": [nothing, rebuke],
    "20 damage": [() => applyDamage({ ...spark, amount: 20 }), rebuke],
    "another Spark": [twoSparks, { rules: [secondOnly] }],
    "no Rebuke": [() => applyDamage(spark), {}],
  };
  for (const [name, [procedure, options]] of Object.entries(substitutes)) {
    assert.throws(
      () => revisit(saved, offered.admission, procedure(), options),
      lost,
      `revisit with ${name}`,
    );
    assert.throws(
      () => answer(saved, offered.question, true, procedure(), options),
      lost,
      `answer with ${name}`,
    );
  }
  assert.deepEqual(saved, throughSave(offered.battle));
  const again = revisit(saved, offered.admission, applyDamage(spark), rebuke);
  assert.equal(again.kind, "waiting");
  assert.equal(again.battle.world.creatures.target.hp, 18);
}

function labelIsNotTheQuestion() {
  const offered = sparkOffersRebuke();
  const renamed = revisit(
    throughSave(offered.battle),
    offered.admission,
    applyDamage(renamedSpark),
    rebuke,
  );
  assert.equal(renamed.kind, "waiting");
  assert.equal(renamed.question.prompt, "Sparkle Hellish Rebuke?");
  const accepted = answer(
    renamed.battle,
    offered.question,
    true,
    applyDamage(renamedSpark),
    rebuke,
  );
  assert.equal(accepted.kind, "waiting");
  assert.equal(
    accepted.question.prompt,
    "Sparkle Hellish Rebuke save succeeds",
  );
  assert.equal(accepted.battle.world.creatures.target.hp, 18);
}

function pauseAfterAnEffectEnds() {
  const concentrating: World = {
    ...initial,
    creatures: {
      ...initial.creatures,
      target: { ...initial.creatures.target, aura: { id: "E1", dc: 17 } },
    },
  };
  const ended = playWithSaves(
    openBattle(concentrating),
    () => applyDamage(spark),
    [
      ["Spark Concentration DC 10 at Advantage fails?", true, 18],
      ["Spark Hellish Rebuke?", false, 18],
    ],
    { rules: [holyAura, ...rebuke.rules] },
  );
  const { striker, target } = ended.battle.world.creatures;
  assert.equal(striker.hp, 22);
  assert.equal(target.hp, 18);
  assert.equal(target.aura, undefined);
}

const rows = {
  "1 same admission, new label": sameAdmissionNewLabel,
  "2 new admission, same label": newAdmissionSameLabel,
  "3 pause inside the response": pauseInsideResponse,
  "4 two applications in one parent": twoApplicationsInOneParent,
  "5 same answer twice": sameAnswerTwice,
  "6 admission never issued": neverIssued,
  "7 older step while another waits": olderStepWhileAnotherWaits,
  "8 different procedure on return": differentProcedureOnReturn,
  "9 label is not the question": labelIsNotTheQuestion,
  "10 pause after an effect ends": pauseAfterAnEffectEnds,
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
