import assert from "node:assert/strict";
import fs from "node:fs";
import { Battle, play } from "../adapters/ts.mjs";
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
console.log(`Real engine wiring: ${accepted} accepted transitions and ${rolls} attack rolls checked; corrupt engine-result HP rejected.`);
