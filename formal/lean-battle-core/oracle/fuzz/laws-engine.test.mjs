import assert from "node:assert/strict";
import fs from "node:fs";
import { Battle, play } from "../adapters/ts.mjs";
import { Duel } from "./duel.mjs";
import { checkTransition, checkRoll, checkQuestionCount, LawViolation } from "./laws.mjs";

const fixture = JSON.parse(fs.readFileSync(new URL("../cases/attack-hit.json", import.meta.url), "utf8"));
let accepted = 0, rolls = 0;
const battle = new Battle(fixture);
battle.onAccepted = (...args) => { accepted++; checkTransition(...args); };
battle.onRoll = (...args) => { rolls++; checkRoll(...args); };
battle.onQuestionCount = checkQuestionCount;
for (const input of fixture.inputs) {
  const line = play(battle, input);
  assert.equal(line.result, "accepted", line.raw);
}
assert.ok(accepted >= fixture.inputs.length, "accepted engine transitions reach independent laws");
assert.equal(rolls, 2, "both real attack rolls reach independent laws");

const faulty = new Battle(fixture);
let reached = false;
faulty.onAccepted = (before, after, operation, oldSnap, newSnap) => {
  reached = true;
  const id = fixture.roster[0].id, creature = after.combatants.get(id);
  const combatants = new Map(after.combatants);
  combatants.set(id, { ...creature, hp: Number(creature.maxHp) + 1 });
  checkTransition(before, { ...after, combatants }, operation, oldSnap, newSnap);
};
assert.throws(() => play(faulty, fixture.inputs[0]), (error) => error instanceof LawViolation && error.law === "hp-bounds");
assert.equal(reached, true);

function syntheticLeanEcho(log) {
  return { log: log.map((line) => ({ ...line, state: { ...line.state,
    creatures: Object.fromEntries(Object.entries(line.state.creatures).map(([id, creature]) => [id, {
      ...creature, concentrating: creature.effects.includes("concentrating"),
      effects: creature.effects.filter((effect) => effect !== "concentrating"),
    }])),
  } })) };
}

let duel;
const agreeing = { ask: async () => syntheticLeanEcho(duel.log) };
duel = new Duel(agreeing, fixture, {});
assert.equal((await duel.open()).status, "ok");
duel.battle.onAccepted = faulty.onAccepted;
const failure = await duel.step(fixture.roster[0].id, fixture.inputs[0], () => []);
assert.equal(failure.status, "crash");
assert.equal(failure.diffs[0].independentLaw, true, "law findings bypass differential known-pattern suppression");
assert.deepEqual(failure.diffs[0].lines, [fixture.inputs[0]], "law finding retains the attempted input for replay");

// The hooks that `Duel` sets itself: a fault that is already in the engine's state, with nothing overridden.
let wired;
wired = new Duel({ ask: async () => syntheticLeanEcho(wired.log) }, fixture, {});
await wired.open();
const { state } = wired.battle.session, victim = fixture.roster[1].id, broken = state.combatants.get(victim);
wired.battle.session = { ...wired.battle.session, state: { ...state, combatants: new Map(state.combatants).set(victim, { ...broken, hp: Number(broken.maxHp) + 1 }) } };
const seen = await wired.step(fixture.roster[0].id, fixture.inputs[0], () => []);
assert.match(seen.text, /hp-bounds/, `Duel checks what the engine answers: ${seen.status} ${seen.text}`);

console.log(`Real engine wiring: ${accepted} accepted transitions and ${rolls} attack rolls checked; corrupt engine-result HP rejected.`);
