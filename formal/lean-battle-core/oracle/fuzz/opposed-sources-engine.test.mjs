import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

process.env.ORACLE_REAL_ENGINE = process.env.ORACLE_ENGINE;
process.env.ORACLE_ENGINE = fileURLToPath(new URL("./test-support/opposed-sources-engine.mjs", import.meta.url));
const { configureDodgeOmission, sdk } = await import("./test-support/opposed-sources-engine.mjs");
const { Battle, play, Rejected } = await import("../adapters/ts.mjs");
const { acceptExpectedAttack } = await import("./test-support/opposed-sources-check.mjs");
const { LawViolation } = await import("./laws.mjs");
const fixture = JSON.parse(fs.readFileSync(new URL("./test-support/opposed-dodge-reckless.json", import.meta.url), "utf8"));

function observe(battle, accepted = []) {
  battle.onAccepted = (_before, _after, operation) => accepted.push(operation);
  return { battle, accepted };
}

function acceptedPlay(battle, input) {
  const line = play(battle, input);
  assert.equal(line.result, "accepted", `${input}: ${line.raw}`);
  return line;
}

function prepare(dodge, reckless, omit = false) {
  const audit = configureDodgeOmission(omit);
  const context = { ...observe(new Battle(fixture)), audit };
  const { battle, accepted } = context;
  const actor = battle.session.state.combatants.get("barbarian");
  assert.deepEqual(actor.origin.classLevels, [{ className: "barbarian", level: 2 }]);
  if (dodge) {
    assert.ok(battle.acts().some((act) => act.subject.action === "dodge"));
    acceptedPlay(battle, "dodge");
  }
  acceptedPlay(battle, "end");
  assert.equal(battle.actor, "barbarian");
  assert.ok(battle.acts().some((act) => act.subject.action === "attack" && act.subject.attackAbility === "str"));
  acceptedPlay(battle, "attack fighter");
  const hole = battle.hole;
  assert.equal(hole.kind, "attackRoll");
  assert.equal(hole.attack.ability, "str");
  assert.equal(hole.attack.weapon.weaponUnitId, "weapon_longsword");
  assert.equal(hole.attackBonus, 5);
  assert.equal(hole.rollMode, dodge && !omit ? "disadvantage" : undefined, "the engine's question has Disadvantage exactly when the target Dodges");
  const binding = actor.origin.execution.procedureBindings.find((entry) =>
    entry.procedure.kind === "unitFeature" && entry.procedure.execution.kind === "ongoingFeature"
    && entry.procedure.execution.activationTrigger === "firstAttackRoll");
  assert.ok(binding, "real level2 progression admitted the first-attack feature");
  assert.ok(hole.ongoingFeatureActivations.some((entry) => entry.procedureRef === binding.procedureRef));
  context.activation = reckless ? binding.procedureRef : undefined;
  const acceptedDodge = accepted.some((operation) => operation.subject?.action === "dodge" && operation.subject.actorId === "fighter");
  assert.equal(acceptedDodge, dodge);
  // SRD playing-the-game.md:409; classes.md:272; rules-glossary.md:752.
  context.expectedMode = acceptedDodge ? (reckless ? "normal" : "disadvantage") : (reckless ? "advantage" : "normal");
  return context;
}

function attackFill({ battle, activation }, mode) {
  const naturalD20 = mode === "normal" ? 12 : mode === "advantage" ? 18 : 2;
  const d20TestRoll = mode === "normal" ? { tag: "single", naturalD20 }
    : { tag: "multiple", first: 2, second: 18, rollMode: mode };
  const fill = sdk.attackRollFill(battle.hole, { naturalD20, total: naturalD20 + 5 });
  return { ...fill, value: { ...fill.value, d20TestRoll,
    ...(activation && { activatedOngoingFeatureProcedureRef: activation }),
  } };
}

function fork(context) {
  return { ...context, ...observe(context.battle.fork(), [...context.accepted]) };
}

function finish(context, mode = context.expectedMode) {
  const { battle, accepted, activation } = context;
  const rolls = accepted.flatMap((operation) => operation.fills ?? []).filter((fill) => fill.kind === "attackRoll");
  assert.equal(rolls.length, 1, "one real accepted roll, excluding refused candidates");
  assert.deepEqual(rolls[0], context.submitted);
  if (activation) {
    assert.equal(rolls[0].value.activatedOngoingFeatureProcedureRef, activation);
  }
  if (mode === "disadvantage") assert.equal(battle.pending, null, "2+5 misses AC16");
  else {
    assert.equal(battle.hole.kind, "rolledDice", "12+5 or18+5 hits AC16");
    acceptedPlay(battle, "dice 1");
  }
  assert.equal(battle.pending, null);
  if (activation) assert.ok(battle.session.state.combatants.get("barbarian").activeOngoingFeatureOccurrences.has(activation), "selected Reckless occurrence commits with the completed attack");
  assert.equal(Number(battle.session.state.combatants.get("fighter").hp), mode === "disadvantage" ? 12 : 8);
  acceptedPlay(battle, "end");
  assert.equal(battle.actor, "fighter");
  return { accepted, state: battle.observe() };
}

function accept(context) {
  context.submitted = attackFill(context, context.expectedMode);
  acceptExpectedAttack(context.battle, context.submitted, context.expectedMode);
  return finish(context);
}

const refusals = [];
const controls = [];
for (const [name, dodge, reckless] of [["plain", false, false], ["Dodge", true, false], ["Reckless", false, true], ["opposed", true, true]]) {
  const context = prepare(dodge, reckless);
  const invalidModes = name === "plain" ? [] : ["normal", "advantage", "disadvantage"].filter((mode) => mode !== context.expectedMode);
  for (const mode of invalidModes) {
    const retry = fork(context), session = retry.battle.session, pending = retry.battle.pending;
    assert.throws(() => retry.battle.answer(attackFill(retry, mode)), (error) => {
      assert.ok(error instanceof Rejected, "real engine refusal, bypassing Battle.d20 prevalidation");
      assert.doesNotMatch(error.raw, /^adapter:/);
      refusals.push({ control: name, mode, reason: error.raw });
      return true;
    }, `${name}: the engine must refuse an attack roll in ${mode} mode, the rules give ${context.expectedMode}`);
    assert.equal(retry.battle.session, session);
    assert.equal(retry.battle.pending, pending);
    accept(retry);
    assert.equal(context.battle.session, session, "recovery on a fork cannot spend the original action");
  }
  controls.push({ name, mode: context.expectedMode, ...accept(context) });
}
assert.equal(refusals.length, 6);

const first = accept(prepare(true, true));
const second = accept(prepare(true, true));
assert.deepEqual(second, first, "healthy direct-fill replay retains accepted operations and final state");

const faulty = prepare(true, true, true);
assert.equal(faulty.audit.injections, 1);
assert.deepEqual(faulty.audit.dodges, [{ actorId: "fighter", beforePlant: true, afterPlant: false }]);
const checked = fork(faulty);
let finding;
assert.throws(() => accept(checked), (error) => {
  assert.ok(error instanceof LawViolation);
  assert.equal(error.law, "advantage-cancellation");
  assert.match(error.message, /independently expected normal attack was refused/);
  finding = error.message;
  return true;
});
assert.equal(faulty.audit.refusedRolls.length, 1, "the source omission changed real engine acceptance");
const corrupted = fork(faulty);
corrupted.submitted = attackFill(corrupted, "advantage");
corrupted.battle.answer(corrupted.submitted);
finish(corrupted, "advantage");
assert.equal(faulty.audit.acceptedRolls.at(-1).value.d20TestRoll.rollMode, "advantage", "the faulty engine actually accepted an unopposed pair");
assert.deepEqual(accept(prepare(true, true)), first, "a later healthy battle has no fault or replay contamination");

console.log(JSON.stringify({ controls, nativeWrongShapeRefusals: refusals, healthyDirectFillReplay: first,
  omission: { dodges: faulty.audit.dodges, injections: faulty.audit.injections, finding,
    refusedRolls: faulty.audit.refusedRolls, acceptedRolls: faulty.audit.acceptedRolls },
  corruptedPairAccepted: true }));
