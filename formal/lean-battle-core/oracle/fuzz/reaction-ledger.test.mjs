import assert from "node:assert/strict";
import { initialReactions, advanceReactions, assertReactions } from "./reaction-ledger.mjs";

const sheets = { hero: { class: "fighter" }, goblin: { monster: "goblin_warrior" }, odd: { monster: "unknown" } };
const roster = Object.keys(sheets).map((id) => ({ id }));
const state = (available = true, turn = "started") => ({ currentTurnStart: turn, interruptStack: [],
  combatants: new Map(roster.map(({ id }) => [id, { reactionAvailable: id === "goblin" ? available : true }])) });
const snapshot = { currentActorId: "hero", round: 1 };
const weapon = { procedureRef: "blade", attackAbility: "dex", statBlockDamageSelection: [{ groupIndex: 0, notation: "rolled" }] };
const subject = { command: "opportunityAttack", reactorId: "goblin", targetId: "hero", ...weapon };
const offered = { kind: "interruptDecision", decisionHole: { holeId: "decision" }, choices: [{ kind: "nestedProcedure", subject }] };
const resolve = { kind: "interruptDecision", fill: { holeId: "decision", value: { kind: "resolve", responderId: "goblin", choice: { kind: "opportunityAttack", selection: weapon, fills: [] } } } };
const transition = (operation = resolve, available = false) => ({ before: state(), after: state(available),
  beforeSnapshot: snapshot, afterSnapshot: snapshot, offered, operation, outcome: { tag: "needsHoles", frontier: { kind: "ordinaryHoles" } } });
const initial = initialReactions(roster, sheets, state(), snapshot, []);
function freeze(value) {
  if (!value || typeof value !== "object") return;
  for (const child of Object.values(value)) freeze(child);
  Object.freeze(value);
}
freeze(initial);
assertReactions(initial);
const spent = advanceReactions(initial, transition());
assertReactions(spent);
assert.equal(initial.rows.goblin.status, "free");
assert.equal(initial.ordinal, 0);
assert.equal(spent.rows.goblin.status, "spent");
assert.equal(spent.counts.debits, 1);
assert.equal(spent.counts.resolves, 1);
assert.equal(spent.uncovered["profile:unknown"], 1);
const continued = advanceReactions(spent, { ...transition({ kind: "ordinarySubject", subject, fills: [] }), before: state(false) });
assertReactions(continued);
assert.equal(continued.ordinal, spent.ordinal, "ordinary continuation creates no second decision");
assert.equal(continued.counts.debits, 1);
const second = advanceReactions(spent, { ...transition(), before: state(false) });
assert.equal(second.mismatch.reason, "second accepted Reaction before reset");
assert.throws(() => assertReactions(second), (e) => e.law === "reaction");
const noDebit = advanceReactions(initial, transition(resolve, true));
assert.equal(noDebit.mismatch.expected, false);
assert.equal(noDebit.mismatch.observed, true);
assert.equal(advanceReactions(noDebit, transition()), noDebit, "first evidence survives subsequent transitions");
const declined = advanceReactions(initial, transition({ ...resolve, fill: { ...resolve.fill, value: { kind: "decline", responderId: "goblin" } } }, true));
assertReactions(declined);
assert.equal(declined.counts.debits, 0);
assert.equal(declined.counts.declines, 1);
const badSelection = structuredClone(resolve);
badSelection.fill.value.choice.selection.attackAbility = "str";
assert.equal(advanceReactions(initial, transition(badSelection)).mismatch.reason, "accepted weapon selection was not unique");
const reset = { ...transition({ kind: "ordinarySubject", subject: { command: "endTurn" }, fills: [] }, true),
  before: state(false), afterSnapshot: { currentActorId: "goblin", round: 1 } };
assertReactions(advanceReactions(spent, reset));
const pending = advanceReactions(spent, { ...reset, after: state(false, "pending") });
assert.equal(pending.rows.goblin.status, "spent", "pending new actor is not an evidenced start");
const combined = advanceReactions(spent, { ...transition(), before: state(false), after: state(false),
  afterSnapshot: { currentActorId: "goblin", round: 1 } });
assert.equal(combined.rows.goblin.status, "uncovered", "one returned view cannot order a hidden start and Reaction");
assert.equal(combined.uncovered["boundary:combined-start-and-reaction"], 1);
const forgedRefund = advanceReactions(spent, { ...transition({ kind: "ordinarySubject", subject, fills: [] }, true), before: state(false) });
assert.ok(forgedRefund.mismatch, "unexpected flag change is a finding, never uncovered classification");
const other = advanceReactions(initial, transition({ ...resolve, fill: { ...resolve.fill, value: { ...resolve.fill.value,
  choice: { kind: "castTriggeredReactionSpell", procedureRef: "spell", fills: [] } } } }));
assert.equal(other.rows.goblin.status, "uncovered");
assert.equal(other.uncovered["payment:castTriggeredReactionSpell"], 1);
assert.equal(initial.rows.goblin.status, "free", "unsupported sibling cannot modify prefix");
console.log("Reaction fold: independent opening/debit, explicit offers, declines, immutable continuations, false-flag second use, proven resets, first finding and uncovered payment controls passed.");

const readyRelease = { ...transition(), offered: { ...offered, choices: [{ kind: "nestedProcedure", subject: {
  tag: "runtimeCommand", actorId: "hero", command: "releaseReadiedSpell", readiedSpellCasterId: "goblin", procedureRef: "orb",
} }] }, operation: { kind: "interruptDecision", fill: { holeId: "decision", value: { kind: "resolve", responderId: "goblin",
  choice: { kind: "releaseReadiedSpell", procedureRef: "orb", fills: [] },
} } } };
const released = advanceReactions(initial, readyRelease);
assertReactions(released);
assert.equal(released.rows.goblin.status, "uncovered");
assert.equal(released.uncovered["payment:releaseReadiedSpell"], 1);
const forgedRelease = structuredClone(readyRelease);
forgedRelease.operation.fill.value.responderId = "hero";
assert.equal(advanceReactions(initial, forgedRelease).mismatch.reason, "accepted decision was not offered");
console.log("Ready caster identity admits its actual offer; payment remains uncovered and forged responder fails.");

const unrelatedCasterField = structuredClone(readyRelease);
unrelatedCasterField.offered.choices[0].subject.command = "otherCommand";
assert.equal(advanceReactions(initial, unrelatedCasterField).mismatch.reason, "accepted decision was not offered");
console.log("Unrelated commands cannot authorize the readied caster field.");
