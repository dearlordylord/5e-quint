import assert from "node:assert/strict";
import { initialReactions, advanceReactions, assertReactions } from "./reaction-ledger.mjs";

const admission = { responder: "wizard", procedureRef: "prepared-shield-level1", scopeRef: "wizard-execution",
  spellId: "shield", access: "prepared", slotPool: "spellcasting", slotLevel: 1, className: "wizard", classLevel: 5 };
const execution = { procedure: "triggeredArmorDefense", spellCombiningKey: "shield", access: { tag: "prepared" },
  resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 1 },
  spellRuleFacts: { castingSource: { tag: "classSpellcasting", className: "wizard" } } };
const subject = { tag: "runtimeCommand", actorId: "fighter", command: "castTriggeredReactionSpell", reactorId: "wizard", procedureRef: admission.procedureRef };
const choice = { kind: "nestedProcedure", subject, initialHoles: [] };
const decision = { kind: "resolve", responderId: "wizard", choice: { kind: subject.command, procedureRef: admission.procedureRef, fills: [] } };
const frame = { trigger: "attackHit", targetId: "wizard", attackerId: "fighter", choices: [choice],
  attackRollHoleId: "attack-roll", continuation: { subject: { actorId: "fighter" } } };
const state = (available) => ({ currentTurnStart: "started", interruptStack: [{ frame }], combatants: new Map([
  ["wizard", { reactionAvailable: available, origin: { kind: "character", classLevels: [{ className: "wizard", level: 5 }],
    execution: { scopeRef: admission.scopeRef, procedureBindings: [{ procedureRef: admission.procedureRef, procedure: { kind: "spellInvocation", execution } }] } } }],
]) });
const snapshot = { currentActorId: "fighter", round: 1 };
const initial = initialReactions([{ id: "wizard" }], { wizard: { class: "wizard", level: 5 } }, state(true), snapshot, [admission]);
const transition = { before: state(true), after: state(false), beforeSnapshot: snapshot, afterSnapshot: snapshot,
  offered: { kind: "interruptDecision", decisionHole: { holeId: "decision", trigger: "attackHit" }, choices: [choice] },
  operation: { kind: "interruptDecision", fill: { holeId: "decision", value: decision } }, outcome: { tag: "needsHoles" } };
const spent = advanceReactions(initial, transition);
assert.equal(spent.rows.wizard.status, "spent", "accepted admitted Shield spends the independent Reaction allowance");
assertReactions(spent);
assert.equal(spent.counts.debits, 1);
assert.equal(initial.rows.wizard.status, "free", "the prefix remains immutable");
const missing = advanceReactions(initial, { ...transition, after: state(true) });
assert.deepEqual([missing.mismatch.expected, missing.mismatch.observed], [false, true]);
const continued = advanceReactions(spent, { ...transition, before: state(false), operation: { kind: "ordinarySubject", subject, fills: [] } });
assertReactions(continued);
assert.equal(continued.counts.debits, 1);
const decline = advanceReactions(initial, { ...transition, after: state(true), operation: { ...transition.operation,
  fill: { ...transition.operation.fill, value: { kind: "decline", responderId: "wizard" } } } });
assertReactions(decline);
assert.equal(decline.counts.debits, 0);
// A hit of an Opportunity Attack: the mover is the subject's actor, and the reactor rolls.
const reaction = structuredClone(transition), mover = { ...subject, actorId: "wizard" };
reaction.before.interruptStack[0].frame.continuation.subject = { actorId: "wizard", reactorId: "fighter" };
for (const issued of [reaction.before.interruptStack[0].frame.choices, reaction.offered.choices]) issued[0].subject = mover;
assert.equal(advanceReactions(initial, reaction).counts.debits, 1, "Shield against a Reaction attack is counted");
for (const change of [
  (t) => { t.offered.choices.push(structuredClone(choice)); },
  (t) => { t.before.interruptStack[0].frame.trigger = "magicMissile"; },
  (t) => { t.operation.fill.value.choice.fills = [{ kind: "unknown" }]; },
  (t) => { t.operation.fill.value.choice.procedureRef = "another-access"; },
  (t) => { t.offered.choices[0].subject.extraSelection = "unknown"; },
]) {
  const changed = structuredClone(transition);
  change(changed);
  assert.equal(advanceReactions(initial, changed).rows.wizard.status, "uncovered");
}
console.log("Shield fold: accepted pending debit, missing debit, immutable prefix, continuation, decline and unknown identity controls passed.");
