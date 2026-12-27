import assert from "node:assert/strict";
import { checkState, checkTransition, checkRoll, checkQuestionCount, checkCommand, checkAttackAction, attackCapacity, LawViolation } from "./laws.mjs";

const creature = () => ({ hp: 10, maxHp: 10, hitPointMaximumReduction: 0, tempHp: 0, activeEffects: [], reactionAvailable: false,
  concentration: null, origin: { kind: "character", resources: [{ usesRemaining: 1 }], spellcasting: { spellSlots: [{ count: 1, expended: 0 }] } } });
const state = () => ({ combatants: new Map([["hero", creature()]]), lightEmitters: [], objectOutlines: [] });
const snap = { currentActorId: "other", round: 1 };
const cases = [
  ["hp-bounds", (s) => { s.combatants.get("hero").hp = 11; }],
  ["hp-bounds", (s) => { s.combatants.get("hero").hitPointMaximumReduction = 6; }],
  ["duration", (s) => { s.combatants.get("hero").activeEffects = [{ kind: "light", expiresAt: { kind: "duration", durationTicks: 0 } }]; }],
  ["resources", (s) => { s.combatants.get("hero").origin.resources[0].usesRemaining = -1; }],
  ["resources", (s) => { s.combatants.get("hero").origin.spellcasting.spellSlots[0].expended = 2; }],
  ["concentration-cleanup", (s) => { s.combatants.get("hero").activeEffects = [{ kind: "buff", sourceProcedureRef: "bless", expiresAt: { kind: "concentration", combatantId: "hero" } }]; }],
];
checkState(state());

// SRD "Aid": the maximum rises with the Hit Points. Two castings of it don't add up.
const aided = state();
const aid = { kind: "hitPointMaximumIncrease", spellCombiningKey: "aid", amount: 5 };
Object.assign(aided.combatants.get("hero"), { hp: 15, activeEffects: [aid, aid] });
checkState(aided);
aided.combatants.get("hero").hp = 16;
assert.throws(() => checkState(aided), (e) => e.law === "hp-bounds");
for (const [law, plant] of cases) {
  const s = state(); plant(s);
  assert.throws(() => checkState(s), (e) => e instanceof LawViolation && e.law === law);
}
const before = state(), after = state();
after.combatants.get("hero").reactionAvailable = true;
assert.throws(() => checkTransition(before, after, {}, snap, snap), (e) => e.law === "reaction");
checkTransition(before, after, { subject: { command: "startTurn", actorId: "hero" } }, snap, snap);
// Spent and given back within one command.
checkTransition(before, after, {}, snap, snap, after);

const opposed = { kind: "attackRoll", rollMode: "advantage", targetRollModes: [{ rollMode: "disadvantage" }] };
checkRoll(state(), opposed, "normal", "hero");
assert.throws(() => checkRoll(state(), opposed, "advantage", "hero"), (e) => e.law === "advantage-cancellation");
const down = state(); down.combatants.get("hero").hp = 0;
assert.throws(() => checkRoll(down, { kind: "attackRoll" }, "normal", "hero"), (e) => e.law === "downed-attack");

checkQuestionCount(80);
assert.throws(() => checkQuestionCount(81), (e) => e.law === "termination");
const timed = state();
timed.combatants.get("hero").activeEffects = [{ kind: "buff", effectRef: "buff:1", expiresAt: { kind: "duration", durationTicks: 2 } }];
assert.throws(() => checkCommand(timed, timed, snap, { ...snap, round: 2 }, "end"), (e) => e.law === "duration");
// An effect that the command has renewed names its boundary anew.
const until = (round) => { const s = state(); s.combatants.get("hero").activeEffects = [{ kind: "buff", effectRef: "buff:2", expiresAt: { kind: "endOfTurn", combatantId: "other", round } }]; return s; };
assert.throws(() => checkCommand(until(1), until(1), snap, snap, "end"), (e) => e.law === "duration");
checkCommand(until(1), until(2), snap, snap, "end");
const fighter = { class: "fighter", level: 5, features: ["extra-attack"] };
const surge = { currentTurnResources: { actionResources: [{ source: "turn" }, { source: "unit", restriction: { kind: "exclude", actions: ["magic"] } }] } };
assert.equal(attackCapacity(surge, fighter), 4);
for (const command of ["attack foe", "attack-again foe"]) {
  assert.throws(() => checkAttackAction(surge, surge, { actor: "hero", round: 1 }, { actor: "hero", round: 1 }, command, fighter), (e) => e.law === "attack-budget");
}
console.log("Independent law predicates: clean controls and thirteen planted faults passed. Engine wiring is not qualified by these unit checks.");
