import assert from "node:assert/strict";
import fs from "node:fs";
import { initialAcceptedLedgers, advanceAcceptedLedgers, assertAcceptedLedgers } from "./accepted-ledgers.mjs";

const unit = JSON.parse(fs.readFileSync(new URL("../../../../packages/surface/content/fighter_second_wind.json", import.meta.url)));
const roster = [{ id: "fighter", team: "party" }], sheets = { fighter: { class: "fighter", level: 1 } };
const subject = { tag: "unitFeature", actorId: "fighter", procedureRef: "actual-procedure" };
const hole = { kind: "rolledDice", holeId: "battle:unit-feature:self-bonus-action-healing:healing-roll",
  holeInstanceKey: "battle:unit-feature:self-bonus-action-healing:healing-roll" };
const act = { subject, initialHoles: [hole], presentation: { kind: "unit", procedureRef: subject.procedureRef, unitId: unit.id } };
const execution = { kind: "selfBonusActionHealing", dice: 1, dieSize: 10, flatBase: 1,
  flatPerLevel: 1, startingAtLevel: 1, className: "fighter", classLevel: 1 };
const snapshot = { actor: "fighter", currentActorId: "fighter", round: 1, turnOrder: ["fighter"],
  combatants: [{ combatantId: "fighter", hp: 5, dodging: false, conditions: [], movement: { speedFeet: 30 } }] };
function state(usesRemaining) {
  return { currentTurnStart: "started", interruptStack: [], combatants: new Map([["fighter", {
    combatantId: "fighter", hp: 5, maxHp: 12, reactionAvailable: true, origin: { kind: "character",
      classLevels: [{ className: "fighter", level: 1 }], execution: { scopeRef: "scope",
        procedureBindings: [{ procedureRef: subject.procedureRef, procedure: { kind: "unitFeature",
          source: { kind: "resourcePool", resourcePoolRef: "actual-pool" }, execution } }] },
      resources: [{ resourcePoolRef: "actual-pool", resource: unit.mechanics.resource, usesRemaining }] },
  }]]) };
}
const opening = { pending: false, acts: [act], unit, snapshot };
const initial = () => initialAcceptedLedgers(roster, sheets, state(2), snapshot, [], opening);
const frontier = { kind: "ordinaryHoles", replaySubject: subject, holes: [hole],
  pendingProcedure: { kind: "subjectResolution" }, acceptedFills: [] };
function transition(kind, before, after, operation, outcome, offered = null) {
  return { before: state(before), after: state(after), beforeSnapshot: snapshot, afterSnapshot: snapshot,
    submission: { kind, sheets, unit, acts: [act] }, operation, outcome, offered };
}
const root = () => transition("fresh", 2, 2, { kind: "ordinarySubject", subject, fills: [] }, { tag: "needsHoles", frontier });
const finish = (after) => transition("pending", 2, after, { kind: "ordinarySubject", subject,
  fills: [{ kind: "rolledDice", holeId: hole.holeId, value: [{ results: [1] }] }] }, { tag: "settled" }, frontier);
const prefix = initial(), waiting = advanceAcceptedLedgers(prefix, root());
assert.equal(prefix.duration.rows[0].uncovered, null);
assert.equal(initialAcceptedLedgers(roster, sheets, state(2), snapshot, [], { ...opening, snapshot: undefined })
  .duration.rows[0].uncovered, "opening-snapshot-unavailable");
assert.equal(waiting.resource.ledger.pending.ordinal, 1);
assert.equal(prefix.resource.ledger.pending, null);
const paid = advanceAcceptedLedgers(waiting, finish(1));
assert.equal(paid.resource.ledger.acceptedUses, 1);
assert.equal(paid.resource.ledger.expectedRemaining, 1);
assertAcceptedLedgers(paid);
const bad = advanceAcceptedLedgers(waiting, finish(2));
assert.equal(bad.resource.ledger.firstMismatch.kind, "completion-payment");
const suspended = advanceAcceptedLedgers(bad, { ...finish(2), submission: { kind: "unknown" } });
assert.equal(suspended.resource.ledger, bad.resource.ledger);
assert.throws(() => assertAcceptedLedgers(suspended), /resource-ledger/);
assert.equal(advanceAcceptedLedgers(suspended, finish(1)).resource, suspended.resource);
for (const context of [{ ...opening, acts: [] }, { ...opening, acts: [act, act] }, { ...opening, pending: true }]) {
  const excluded = initialAcceptedLedgers(roster, sheets, state(2), snapshot, [], context);
  assert.equal(excluded.resource.ledger, null);
  assert.ok(excluded.resource.uncovered);
}
const extra = root(); extra.operation.subject = { ...subject, selection: "unissued" };
assert.equal(advanceAcceptedLedgers(prefix, extra).resource.uncovered, "history:unsupported-transition");
const inconsistent = root(); inconsistent.submission.kind = "unknown";
assert.equal(advanceAcceptedLedgers(prefix, inconsistent).resource.uncovered, "history:unknown-or-nested");
const oneShot = root(); oneShot.outcome = { tag: "settled" };
assert.equal(advanceAcceptedLedgers(prefix, oneShot).resource.uncovered, "history:unsupported-transition");
assert.ok(Object.isFrozen(paid) && Object.isFrozen(paid.resource) && Object.isFrozen(paid.resource.ledger));
console.log("Accepted composition scalar controls passed; engine execution remains separate.");
