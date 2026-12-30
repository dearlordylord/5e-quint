import assert from "node:assert/strict";
import fs from "node:fs";
import { Battle, play } from "../adapters/ts.mjs";

const roster = JSON.parse(fs.readFileSync(new URL("./test-support/opposed-dodge-reckless.json", import.meta.url), "utf8"));
const traces = [];
function command(battle, input, expected = "accepted") {
  const result = play(battle, input);
  traces.push(result);
  console.log(JSON.stringify(result));
  assert.equal(result.result, expected, `${JSON.stringify(input)}: ${result.raw}`);
  return result;
}

function prepare(dodge, reckless) {
  const battle = new Battle(roster), accepted = [];
  battle.onAccepted = (_before, _after, operation) => accepted.push(operation);
  assert.deepEqual(battle.session.state.combatants.get("barbarian").origin.classLevels, [{ className: "barbarian", level: 2 }]);
  if (dodge) {
    assert.ok(battle.acts().some((act) => act.subject.action === "dodge"));
    command(battle, "dodge");
  }
  command(battle, "end");
  assert.ok(battle.acts().some((act) => act.subject.action === "attack" && act.subject.attackAbility === "str"));
  command(battle, "attack fighter");
  assert.equal(battle.hole.kind, "attackRoll");
  assert.equal(battle.hole.attack.weapon.weaponUnitId, "weapon_longsword");
  assert.equal(battle.hole.attackBonus, 5);
  assert.equal(battle.hole.rollMode, dodge ? "disadvantage" : undefined);
  const activation = battle.hole.ongoingFeatureActivations[0].procedureRef;
  if (reckless) command(battle, "reckless-attack");
  return { battle, accepted, activation, reckless };
}

function finish(context, input, hp) {
  const { battle, accepted, activation, reckless } = context;
  command(battle, input);
  const rolls = accepted.flatMap((operation) => operation.fills ?? []).filter((fill) => fill.kind === "attackRoll");
  assert.equal(rolls.length, 1);
  assert.equal(rolls[0].value.activatedOngoingFeatureProcedureRef, reckless ? activation : undefined);
  if (hp < 12) {
    assert.equal(battle.hole.kind, "rolledDice");
    command(battle, "dice 1");
  }
  assert.equal(battle.pending, null);
  assert.equal(Number(battle.session.state.combatants.get("fighter").hp), hp);
  assert.equal(battle.session.state.combatants.get("barbarian").activeOngoingFeatureOccurrences.has(activation), reckless);
  command(battle, "end");
  assert.equal(battle.actor, "fighter");
  console.log(JSON.stringify({ acceptedOperations: accepted, finalObservation: battle.observe() }));
  return { accepted, observation: battle.observe() };
}

// SRD playing-the-game.md:400–409, classes.md:272–274, rules-glossary.md:752–756.
// Real supported engine actors; this is normal adapter driving, not MCP/public creation.
const opposed = prepare(true, true);
const first = finish(opposed, "d20 12", 8);
const replay = finish(prepare(true, true), "d20 12", 8);
assert.deepEqual(replay, first, "normal-driver replay preserves accepted operations and final consequences");
const source = prepare(true, true), originalSession = source.battle.session, originalPending = source.battle.pending;
const forked = { ...source, battle: source.battle.fork(), accepted: [...source.accepted] };
forked.battle.onAccepted = (_before, _after, operation) => forked.accepted.push(operation);
assert.deepEqual(finish(forked, "d20 12", 8), first);
assert.equal(source.battle.session, originalSession);
assert.equal(source.battle.pending, originalPending);
assert.equal(Number(source.battle.session.state.combatants.get("fighter").hp), 12);

for (const [name, dodge, reckless, correct, wrong, hp] of [
  ["opposed", true, true, "d20 12", "d20 2 18", 8],
  ["plain", false, false, "d20 12", "d20 2 18", 8],
  ["Dodge", true, false, "d20 2 18", "d20 12", 12],
  ["Reckless", false, true, "d20 2 18", "d20 12", 8],
]) {
  const context = prepare(dodge, reckless), { battle } = context;
  const session = battle.session, pending = battle.pending, before = battle.observe(), acceptedCount = context.accepted.length;
  const refusal = command(battle, wrong, "rejected");
  assert.equal(refusal.reason, "bad-roll-shape", name);
  assert.match(refusal.raw, /^adapter:/);
  assert.equal(battle.session, session, "adapter refusal must not submit to the engine");
  assert.equal(battle.pending, pending);
  assert.deepEqual(battle.observe(), before);
  assert.equal(context.accepted.length, acceptedCount);
  finish(context, correct, hp);
}

// Isolated projection controls, NOT real accepted table circumstances or Brutal Strike.
// Explicit normal records already opposing mechanical sources; undefined records no source.
const projection = Object.create(Battle.prototype);
projection.pending = { targets: [] };
for (const [baseline, activation, brutal, targetModes, expected] of [
  [undefined, undefined, false, [], "normal"],
  ["normal", "advantage", false, [], "normal"],
  ["disadvantage", "advantage", false, [], "normal"],
  ["advantage", "advantage", false, [], "advantage"],
  [undefined, "advantage", true, [], "normal"],
  ["disadvantage", "advantage", true, [], "disadvantage"],
  ["advantage", undefined, false, ["disadvantage"], "normal"],
  [undefined, undefined, false, ["advantage"], "advantage"],
]) {
  projection.reckless = activation !== undefined;
  projection.brutal = brutal;
  const hole = { kind: "attackRoll", rollMode: baseline,
    ongoingFeatureActivations: activation ? [{ rollMode: activation }] : [],
    targetRollModes: targetModes.map((rollMode) => ({ rollMode })),
  };
  assert.equal(projection.rollShape(hole).mode, expected);
}
console.log(JSON.stringify({ scope: "normal adapter Dodge/Reckless cancellation", scenarios: 4, refusedAdapterShapes: 4,
  replay: true, projectionControls: 8, publicMcpPlay: false, acceptedTableCircumstanceAndBrutalPlay: false, traceEntries: traces.length }));
