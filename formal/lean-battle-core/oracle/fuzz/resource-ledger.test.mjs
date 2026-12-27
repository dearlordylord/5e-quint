import assert from "node:assert/strict";
import { advanceResourceLedger, assertResourceLedger, openResourceLedger, secondWindBinding } from "./resource-ledger.mjs";
import { checkState, LawViolation } from "./laws.mjs";

const unit = { id: "fighter_second_wind", className: "fighter", acquiredAtLevel: 1, mechanics: {
  activationCost: { kind: "bonus_action" }, resource: { kind: "use_count", cap: {
    kind: "threshold_tiers", axis: "class", base: 2, tiers: [{ atLevel: 4, value: 3 }, { atLevel: 10, value: 4 }] } },
  resetCadence: { kind: "partial_short_full_long", shortRestRefill: 1 } } };
const contract = { actor: "fighter", procedure: "owned-second-wind", pool: "fighter-second-wind", fighterLevel: 1, unit };
const binding = secondWindBinding(contract);
const opening = () => openResourceLedger(binding, 2);
const root = (outcome) => ({ kind: "offered", actor: binding.actor, procedure: binding.procedure, pool: binding.pool, outcome });
const continuation = (ordinal, outcome) => ({ ...root(outcome), kind: "continuation", ordinal });
const observe = (ledger, actualRemaining, occurrence = null) => advanceResourceLedger(ledger, { actualRemaining, occurrence });
const fault = (run, kind, ordinal) => assert.throws(() => assertResourceLedger(run()), (error) => error instanceof LawViolation
  && error.law === "resource-ledger" && error.evidence.kind === kind && error.evidence.ordinal === ordinal);

const acceptedPrefix = opening();
const prefixBefore = structuredClone(acceptedPrefix);
let rejectedCandidate;
assert.doesNotThrow(() => { rejectedCandidate = observe(acceptedPrefix, 2, root("settled")); },
  "an intermediate candidate mismatch must wait for explicit commit assertion");
assert.equal(rejectedCandidate.firstMismatch.kind, "completion-payment");
assert.ok(Object.isFrozen(rejectedCandidate.firstMismatch));
const laterCandidate = observe(rejectedCandidate, 3);
assert.equal(laterCandidate.firstMismatch, rejectedCandidate.firstMismatch, "retain the earliest mismatch");
assert.deepEqual(acceptedPrefix, prefixBefore, "discarding a candidate leaves the accepted prefix unchanged");
assert.equal(acceptedPrefix.firstMismatch, null);
assertResourceLedger(acceptedPrefix);
fault(() => laterCandidate, "completion-payment", 1);
assert.equal(laterCandidate.firstMismatch.expectedRemaining, 1);
assert.equal(laterCandidate.firstMismatch.actualRemaining, 2);
const badOpening = openResourceLedger(binding, 1);
fault(() => observe(badOpening, 2, root("settled")), "opening-allowance", null);

assert.equal(binding.profile, "level1-second-wind");
assert.ok(Object.isFrozen(binding));
for (const fighterLevel of [0, 2, 4, 10]) assert.throws(() => secondWindBinding({ ...contract, fighterLevel }), /Uncovered resource profile/);
assert.throws(() => secondWindBinding({ ...contract, unit: { ...unit, id: "other" } }), /Uncovered resource profile/);
assert.throws(() => secondWindBinding({ ...contract, pool: {} }), /scalar/);
const changed = structuredClone(unit);
changed.mechanics.resource.cap.base = 3;
assert.throws(() => secondWindBinding({ ...contract, unit: changed }), /Uncovered resource profile/);
assert.throws(() => openResourceLedger({}, 2), /admitted/);
for (const actual of [1, 3, -1]) fault(() => openResourceLedger(binding, actual), "opening-allowance", null);
for (const actual of [NaN, undefined, "2", Infinity, 1.5]) {
  assert.throws(() => openResourceLedger(binding, actual), TypeError);
  assert.throws(() => observe(acceptedPrefix, actual), TypeError);
  assert.throws(() => observe(rejectedCandidate, actual, root("settled")), TypeError);
}

const initial = opening();
const waiting = observe(initial, 2, root("pending"));
assert.equal(waiting.acceptedUses, 0);
assert.equal(waiting.expectedRemaining, 2);
assert.equal(waiting.pending.ordinal, 1);
assert.ok(Object.isFrozen(waiting) && Object.isFrozen(waiting.pending));
const stillWaiting = observe(waiting, 2, continuation(1, "pending"));
assert.equal(stillWaiting.nextOrdinal, 2);
assert.equal(stillWaiting.acceptedUses, 0);
const first = observe(stillWaiting, 1, continuation(1, "settled"));
assert.equal(first.pending, null);
assert.equal(first.acceptedUses, 1);
assert.equal(first.expectedRemaining, 1);
assert.equal(observe(first, 1), first, "boundaries without occurrences retain the exact immutable row");
const second = observe(first, 0, root("settled"));
for (const ledger of [initial, waiting, stillWaiting, first, second]) assertResourceLedger(ledger);
assert.equal(second.acceptedUses, 2);
assert.equal(second.nextOrdinal, 3, "same procedure on a later turn is a distinct occurrence");
fault(() => observe(second, 0, root("settled")), "independent-allowance-exceeded", 3);
assert.throws(() => observe(first, 1, continuation(1, "settled")), /does not match/);
assert.throws(() => observe(waiting, 2, root("pending")), /does not match/);
assert.throws(() => observe(waiting, 1, continuation(2, "settled")), /does not match/);
assert.throws(() => observe(initial, 1, { ...root("settled"), actor: "other" }), /Uncovered/);
assert.throws(() => observe(rejectedCandidate, 1, { ...root("settled"), actor: "other" }), TypeError,
  "an earlier rules mismatch must not hide malformed occurrence inputs");

const sibling = observe(waiting, 1, continuation(1, "settled"));
assert.deepEqual(sibling, first);
assert.equal(waiting.acceptedUses, 0);
assert.equal(waiting.expectedRemaining, 2);
assert.equal(observe(waiting, 2), waiting, "a refusal/replay contributes no new scalar occurrence");
assert.equal(initial.pending, null);

const oldBounds = (usesRemaining) => checkState({ combatants: new Map([["fighter", {
  hp: 5, maxHp: 12, hitPointMaximumReduction: 0, tempHp: 0, activeEffects: [], concentration: null,
  origin: { kind: "character", resources: [{ usesRemaining }] } }]]), lightEmitters: [], objectOutlines: [] });
oldBounds(2);
fault(() => observe(initial, 2, root("settled")), "completion-payment", 1);
oldBounds(3);
fault(() => observe(initial, 3, root("settled")), "completion-payment", 1);
oldBounds(2);
fault(() => observe(first, 2), "unearned-balance-change", null);
fault(() => observe(waiting, 1, continuation(1, "pending")), "pending-balance-change", 1);
fault(() => observe(second, 1), "unearned-balance-change", null);

console.log("Second Wind scalar ledger: admission, two occurrences, pending/fork controls and payment/credit counterexamples passed. Engine wiring is NOT qualified.");
