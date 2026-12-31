import assert from "node:assert/strict";
import test from "node:test";
import { initialDuration, advanceDuration, advanceAcceptedDuration, assertDuration } from "./duration-ledger.mjs";

const subject = (actorId = "hero") => ({ tag: "action", action: "dodge", actorId });
const fresh = () => ({ kind: "freshOrdinary", offeredSubject: subject(), submittedSubject: subject(), fills: [] });
const snapshot = (actor = "hero", round = 1, dodging = false) => ({
  currentActorId: actor, round, turnOrder: ["hero", "foe"],
  combatants: [{ combatantId: "hero", hp: 12, conditions: [], dodging,
    movement: { speedFeet: 30, remainingFeet: 0 } }],
});
const observation = (snap, admission = { kind: "other" }, start = "started", outcome = "settled",
  beforeStart = "started", beforeSnapshot = snap) => ({
  before: { currentTurnStart: beforeStart }, beforeSnapshot,
  after: { currentTurnStart: start }, afterSnapshot: snap, admission, outcome,
});
const opening = () => initialDuration(["hero"], { currentTurnStart: "started" }, snapshot());
const grant = (ledger = opening()) => advanceDuration(ledger, observation(snapshot("hero", 1, true), fresh()));
const row = (ledger) => ledger.rows[0];

const accepted = () => ({ before: { currentTurnStart: "started", interruptStack: [], combatants: new Map([["hero", {}], ["foe", {}]]) },
  after: { currentTurnStart: "started", interruptStack: [], combatants: new Map([["hero", {}], ["foe", {}]]) }, beforeSnapshot: snapshot(),
  afterSnapshot: snapshot("hero", 1, true), operation: { kind: "ordinarySubject", subject: subject(), fills: [] },
  outcome: { tag: "settled" }, submission: { kind: "fresh", acts: [{ subject: subject(), initialHoles: [] }] } });

test("accepted binding requires an exact uniquely issued fresh empty-hole Dodge", () => {
  assert.equal(advanceAcceptedDuration(opening(), accepted()).grants, 1);
  for (const amend of [
    (t) => { t.submission.kind = "unknown"; },
    (t) => { t.submission.acts = []; },
    (t) => { t.submission.acts.push(t.submission.acts[0]); },
    (t) => { t.operation.subject = { ...subject(), extra: true }; },
    (t) => { t.operation.fills = [{ kind: "unissued" }]; },
  ]) {
    const transition = accepted(); amend(transition);
    const result = advanceAcceptedDuration(opening(), transition);
    assert.equal(result.grants, 0);
    assert.equal(row(result).uncovered, "unsupported-admission");
  }
});

test("accepted pending views preserve grant and do not tick own-start clock", () => {
  const transition = accepted();
  transition.submission = { kind: "pending" };
  transition.operation = { kind: "ordinarySubject", subject: { tag: "action", action: "attack", actorId: "foe" }, fills: [] };
  transition.offered = { kind: "ordinaryHoles", replaySubject: transition.operation.subject };
  transition.beforeSnapshot = snapshot("foe", 1, true);
  transition.afterSnapshot = snapshot("foe", 1, true);
  transition.outcome = { tag: "needsHoles" };
  const result = advanceAcceptedDuration(grant(), transition);
  assert.equal(result.grants, 1);
  assert.equal(result.starts, 0);
  assert.equal(row(result).uncovered, null);
  assertDuration(result);
});

test("condition, Speed change and unexplained started boundary suspend rather than restore Dodge", () => {
  for (const amend of [
    (t) => { t.afterSnapshot.combatants[0].conditions = ["incapacitated"]; },
    (t) => { t.afterSnapshot.combatants[0].movement.speedFeet = 0; },
    (t) => { t.afterSnapshot.combatants[0].movement.speedFeet = 25; },
    (t) => { t.afterSnapshot = snapshot("hero", 2, true); },
  ]) {
    const transition = accepted(); amend(transition);
    const result = advanceAcceptedDuration(grant(), transition);
    assert.ok(row(result).uncovered);
    assert.equal(result.grants, 1);
    assert.equal(result.expiries, 0);
    assert.equal(result.mismatch, null);
  }
});

test("snapshot initiative order and state roster changes permanently suspend without clearing a finding", () => {
  for (const amend of [
    (t) => { t.afterSnapshot.turnOrder = ["foe", "hero"]; },
    (t) => { delete t.afterSnapshot.turnOrder; },
    (t) => { t.after.combatants.set("new", {}); },
    (t) => { t.after.combatants.delete("foe"); },
  ]) {
    const transition = accepted(); amend(transition);
    const failed = advanceDuration(opening(), observation(snapshot(), fresh()));
    const result = advanceAcceptedDuration(failed, transition);
    assert.ok(row(result).uncovered);
    assert.deepEqual(result.mismatch, failed.mismatch);
    const later = advanceAcceptedDuration(result, accepted());
    assert.equal(row(later).uncovered, row(result).uncovered);
    assert.equal(later.grants, failed.grants);
    assert.equal(later.starts, failed.starts);
    assert.throws(() => assertDuration(later), /dodge-missing-before-deadline/);
    const covered = advanceAcceptedDuration(grant(), transition);
    assert.ok(row(covered).uncovered);
    assert.equal(covered.mismatch, null);
  }
});

test("missing actual opening snapshot is explicit uncovered, never a portable conversion", () => {
  const missing = initialDuration(["hero"], { currentTurnStart: "started" });
  assert.equal(row(missing).uncovered, "opening-snapshot-unavailable");
  assert.equal(missing.grants, 0);
});

function pair() {
  const snap = snapshot();
  snap.combatants.push({ ...snap.combatants[0], combatantId: "foe" });
  return snap;
}

test("legitimate bonus Dodge is unsupported for its actor, with no false finding or loss of other coverage", () => {
  const start = initialDuration(["hero", "foe"], { currentTurnStart: "started" }, pair());
  const transition = accepted();
  transition.beforeSnapshot = pair(); transition.afterSnapshot = pair();
  transition.afterSnapshot.combatants[0].dodging = true;
  transition.submission = { kind: "other" };
  transition.operation.subject = { tag: "monkFocusOption", actorId: "hero", procedureRef: "fixture-focus",
    option: "patientDefense", mode: "focusDisengageDodge" };
  const result = advanceAcceptedDuration(start, transition);
  assert.equal(result.rows[0].uncovered, "unsupported-admission");
  assert.equal(result.rows[1].uncovered, null);
  assert.equal(result.grants, 0);
  assertDuration(result);
  const later = advanceAcceptedDuration(result, { ...accepted(), beforeSnapshot: pair(), afterSnapshot: pair() });
  assert.equal(later.rows[0].uncovered, "unsupported-admission");
  assert.equal(later.rows[1].uncovered, null);
  assert.equal(later.grants, 0);
  const failed = advanceDuration(start, observation(pair(), fresh()));
  const suspended = advanceAcceptedDuration(failed, transition);
  assert.deepEqual(suspended.mismatch, failed.mismatch);
  assert.throws(() => assertDuration(suspended), /dodge-missing-before-deadline/);
});

test("unsupported roots without a known actual actor suspend all rows", () => {
  for (const operation of [{ kind: "interruptDecision", fill: {} },
    { kind: "ordinarySubject", subject: { tag: "unknown", actorId: "not-in-roster" }, fills: [] }]) {
    const transition = { ...accepted(), operation, submission: { kind: "other" },
      beforeSnapshot: pair(), afterSnapshot: pair() };
    const result = advanceAcceptedDuration(initialDuration(["hero", "foe"], transition.before, pair()), transition);
    assert.deepEqual(result.rows.map((r) => r.uncovered), ["unsupported-admission", "unsupported-admission"]);
    assert.equal(result.grants, 0);
    assertDuration(result);
  }
});

test("known ordinary end and actual-shaped attack start/continuation keep the ordinary Dodge covered", () => {
  const end = accepted();
  end.beforeSnapshot = snapshot("hero", 1, true); end.afterSnapshot = snapshot("foe", 1, true);
  end.submission = { kind: "other" };
  end.operation.subject = { tag: "runtimeCommand", actorId: "hero", command: "endTurn" };
  const ended = advanceAcceptedDuration(grant(), end);
  assert.equal(row(ended).uncovered, null);
  assert.equal(ended.expiries, 0);
  const attack = { ...end, beforeSnapshot: end.afterSnapshot, outcome: { tag: "needsHoles" },
    operation: { kind: "ordinarySubject", subject: { tag: "action", action: "attack", actorId: "foe",
      procedureRef: "fixture-attack" }, fills: [] } };
  const waiting = advanceAcceptedDuration(ended, attack);
  assert.equal(row(waiting).uncovered, null);
  const pending = { ...attack, submission: { kind: "pending" }, outcome: { tag: "settled" },
    offered: { kind: "ordinaryHoles", replaySubject: attack.operation.subject } };
  const finished = advanceAcceptedDuration(waiting, pending);
  assert.equal(row(finished).uncovered, null);
  assert.equal(finished.grants, 1);
  assert.equal(finished.expiries, 0);
  assertDuration(finished);
  const wrong = advanceAcceptedDuration(waiting, { ...pending,
    offered: { ...pending.offered, replaySubject: { ...attack.operation.subject, procedureRef: "other" } } });
  assert.equal(row(wrong).uncovered, "unsupported-admission");
});

test("opening is baseline, accepted grant carries its own next-start deadline", () => {
  const before = opening(), granted = grant(before);
  assert.equal(before.grants, 0);
  assert.equal(row(before).dodge, null);
  assert.equal(granted.starts, 0);
  assert.deepEqual(row(granted).dodge, { ordinal: 1, grantedOwnStart: 0, dueOwnStart: 1 });
  assertDuration(granted);
  const unknown = initialDuration(["hero"], { currentTurnStart: "started" }, snapshot("hero", 1, true));
  assert.equal(row(unknown).uncovered, "unexplained-opening-dodge");
  assert.equal(unknown.grants, 0);
  assert.throws(() => initialDuration(["hero", "hero"], {}, snapshot()), /duplicate/);
});

test("partial accepted views and continuations preserve occurrence, not grant it again", () => {
  const first = grant();
  let ledger = first;
  for (let i = 0; i < 3; i++) {
    ledger = advanceDuration(ledger, observation(snapshot("foe", 1, true), { kind: "continuation" }, "started", "needsHoles"));
    assertDuration(ledger);
  }
  assert.equal(ledger.grants, 1);
  assert.equal(ledger.starts, 0);
  assert.deepEqual(row(ledger).dodge, row(first).dodge);
});

test("pending actor selection does not expire; later committed start expires exactly once", () => {
  const pending = advanceDuration(grant(), observation(snapshot("hero", 2, true), { kind: "continuation" }, { kind: "pendingAfterPassedTurn" }, "needsHoles"));
  assert.equal(pending.starts, 0);
  assert.equal(pending.expiries, 0);
  assertDuration(pending);
  const started = advanceDuration(pending, observation(snapshot("hero", 2), { kind: "other" }, "started", "settled", { kind: "pendingAfterPassedTurn" }));
  assert.equal(started.starts, 1);
  assert.equal(started.expiries, 1);
  assert.equal(row(started).dodge, null);
  assertDuration(started);
  const replay = advanceDuration(started, observation(snapshot("hero", 2), { kind: "continuation" }, "started", "needsHoles"));
  assert.equal(replay.starts, 1);
  assert.equal(replay.expiries, 1);
});

test("same-key pending-to-started boundary is explicitly uncovered, including repeated views", () => {
  for (const dodging of [false, true]) {
    const before = grant();
    const event = observation(snapshot("hero", 1, dodging), { kind: "continuation" }, "started", "settled", { kind: "pendingAfterPassedTurn" });
    const first = advanceDuration(before, event);
    assert.equal(row(first).uncovered, "same-key-pending-start");
    assert.equal(first.starts, 0);
    assert.equal(first.expiries, 0);
    assert.equal(first.mismatch, null, "unqualified boundary is not a clean expiry or a detected engine fault");
    const repeated = advanceDuration(first, event);
    assert.equal(row(repeated).uncovered, "same-key-pending-start");
    assert.equal(repeated.starts, 0);
    assert.equal(repeated.expiries, 0);
  }
});

test("combined new start and grant cannot prove the intervening expiry from after flag", () => {
  for (const dodging of [false, true]) {
    const combined = advanceDuration(grant(), observation(snapshot("hero", 2, dodging), fresh()));
    assert.equal(row(combined).uncovered, "combined-start-and-dodge");
    assert.equal(combined.grants, 1);
    assert.equal(combined.starts, 0);
    assert.equal(combined.expiries, 0);
    assert.equal(combined.mismatch, null);
  }
});

test("new uncovered boundaries preserve an earlier mismatch", () => {
  const failed = advanceDuration(opening(), observation(snapshot(), fresh()));
  const sameKeyStart = advanceDuration(failed, observation(snapshot(), { kind: "continuation" }, "started", "settled", { kind: "pendingAfterPassedTurn" }));
  assert.equal(row(sameKeyStart).uncovered, "same-key-pending-start");
  assert.deepEqual(sameKeyStart.mismatch, failed.mismatch);
  const combined = advanceDuration(failed, observation(snapshot("hero", 2, true), fresh()));
  assert.equal(row(combined).uncovered, "combined-start-and-dodge");
  assert.deepEqual(combined.mismatch, failed.mismatch);
});

test("independent occurrence detects omitted grant and early disappearance", () => {
  const omitted = advanceDuration(opening(), observation(snapshot(), fresh()));
  assert.equal(omitted.grants, 1, "occurrence comes from admission, not flag appearance");
  assert.throws(() => assertDuration(omitted), /dodge-missing-before-deadline/);
  const lost = advanceDuration(grant(), observation(snapshot("foe", 1)));
  assert.throws(() => assertDuration(lost), /dodge-missing-before-deadline/);
});

test("retained flag at independently due start fails and retains first mismatch", () => {
  const overdue = advanceDuration(grant(), observation(snapshot("hero", 2, true)));
  assert.equal(row(overdue).dodge, null);
  assert.equal(overdue.expiries, 1);
  assert.throws(() => assertDuration(overdue), /dodge-retained-at-own-start/);
  const later = advanceDuration(overdue, observation(snapshot("hero", 2), fresh()));
  assert.deepEqual(later.mismatch, overdue.mismatch);
});

test("renewal is a new occurrence with one deadline, separated from start observation", () => {
  const sameTurn = grant(grant());
  assert.equal(sameTurn.grants, 2);
  assert.equal(row(sameTurn).dodge.dueOwnStart, 1);
  assertDuration(sameTurn);
  const started = advanceDuration(sameTurn, observation(snapshot("hero", 2)));
  const renewed = advanceDuration(started, observation(snapshot("hero", 2, true), fresh()));
  assert.equal(renewed.grants, 3);
  assert.deepEqual(row(renewed).dodge, { ordinal: 3, grantedOwnStart: 1, dueOwnStart: 2 });
  const next = advanceDuration(renewed, observation(snapshot("hero", 3)));
  assert.equal(next.expiries, 2);
  assertDuration(next);
});

test("no grant from a replay, mismatched offered actor, or filled ordinary submission", () => {
  const inputs = [
    { kind: "continuation" },
    { ...fresh(), offeredSubject: subject("foe") },
    { ...fresh(), fills: [{}] },
    { ...fresh(), submittedSubject: { ...subject(), payment: "bonusAction" } },
  ];
  for (const input of inputs) {
    const ledger = advanceDuration(opening(), observation(snapshot(), input));
    assert.equal(ledger.grants, 0);
  }
  const pending = advanceDuration(opening(), observation(snapshot(), fresh(), "started", "needsHoles"));
  assert.equal(row(pending).uncovered, "nonterminal-or-offturn-dodge");
  assert.equal(pending.grants, 0);
});

test("unqualified condition, death, disappearance and Speed0 stay explicitly uncovered", () => {
  const mutations = [
    [(s) => { s.combatants[0].conditions.push("prone"); }, "condition-profile"],
    [(s) => { s.combatants[0].hp = 0; }, "actor-not-conscious"],
    [(s) => { s.combatants = []; }, "actor-absent"],
    [(s) => { s.combatants[0].movement.speedFeet = 0; }, "speed-profile"],
  ];
  for (const [mutate, reason] of mutations) {
    const snap = snapshot("foe", 1, false);
    mutate(snap);
    const ledger = advanceDuration(grant(), observation(snap));
    assert.equal(row(ledger).uncovered, reason);
    assert.equal(ledger.mismatch, null);
    const restored = advanceDuration(ledger, observation(snapshot("hero", 2)));
    assert.equal(row(restored).uncovered, reason, "unsupported interval is not silently requalified");
  }
});

test("immutable prefixes model fork isolation, rollback and line/block equality only", () => {
  const parent = grant();
  const parentText = JSON.stringify(parent);
  const view = snapshot("foe", 1, true);
  const child = advanceDuration(parent, observation(view, { kind: "continuation" }, "started", "needsHoles"));
  view.combatants[0].dodging = false;
  view.currentActorId = "changed-after-borrow";
  assert.equal(JSON.stringify(parent), parentText);
  assert.equal(child.lastStarted.actorId, "foe");
  assert.throws(() => { row(parent).dodge.ordinal = 12; }, TypeError);
  const losing = advanceDuration(parent, observation(snapshot("hero", 2, true)));
  assert.ok(losing.mismatch);
  let adopted = parent;
  assert.equal(adopted, parent, "discarding a candidate retains exact prefix pointer");
  adopted = advanceDuration(parent, observation(snapshot("hero", 2)));
  assertDuration(adopted);
  const events = [observation(snapshot("foe", 1, true)), observation(snapshot("hero", 2))];
  const line = events.reduce(advanceDuration, parent);
  const block = advanceDuration(advanceDuration(parent, events[0]), events[1]);
  assert.deepEqual(line, block);
  assert.equal(JSON.stringify(parent), parentText);
});

test("unmatched fresh admission is uncovered before a true flag comparison", () => {
  const inputs = [
    { ...fresh(), offeredSubject: subject("foe") },
    { ...fresh(), offeredSubject: { ...subject(), action: "disengage" } },
    { ...fresh(), submittedSubject: { ...subject(), payment: "bonusAction" } },
    { ...fresh(), offeredSubject: { ...subject(), payment: "bonusAction" } },
    { ...fresh(), fills: [{}] },
    { kind: "unknown" },
  ];
  for (const input of inputs) {
    for (const dodging of [true, false]) {
      const parent = opening();
      const prefix = JSON.stringify(parent);
      const ledger = advanceDuration(parent, observation(snapshot("hero", 1, dodging), input));
      assert.equal(ledger.mismatch, null, "unknown admission must not manufacture a Dodge failure");
      assert.equal(row(ledger).uncovered, "unsupported-admission");
      assert.equal(ledger.grants, 0);
      assertDuration(ledger);
      assert.equal(JSON.stringify(parent), prefix);
      const later = advanceDuration(ledger, observation(snapshot(), fresh()));
      assert.equal(row(later).uncovered, "unsupported-admission");
      assert.equal(later.grants, 0);
    }
  }
});

test("qualified unrelated boundaries still catch unexplained flags and retain earlier failures", () => {
  const unrelated = advanceDuration(opening(), observation(snapshot("hero", 1, true)));
  assert.equal(row(unrelated).uncovered, null);
  assert.throws(() => assertDuration(unrelated), /dodge-without-accepted-grant/);
  const missing = advanceDuration(opening(), observation(snapshot(), fresh()));
  assert.equal(row(missing).uncovered, null);
  assert.throws(() => assertDuration(missing), /dodge-missing-before-deadline/);
  const unsupported = advanceDuration(missing, observation(snapshot("hero", 1, true),
    { ...fresh(), offeredSubject: subject("foe") }));
  assert.equal(row(unsupported).uncovered, "unsupported-admission");
  assert.deepEqual(unsupported.mismatch, missing.mismatch);
  assert.throws(() => assertDuration(unsupported), /dodge-missing-before-deadline/);
});

test("unsupported fresh identities suspend affected rows without hiding another covered row", () => {
  const snap = snapshot();
  snap.combatants.push({ ...snap.combatants[0], combatantId: "foe" });
  const parent = initialDuration(["hero", "foe"], { currentTurnStart: "started" }, snap);
  const after = structuredClone(snap);
  after.combatants[1].dodging = true;
  const candidate = advanceDuration(parent, observation(after, { ...fresh(), fills: [{}] }));
  assert.equal(candidate.rows[0].uncovered, "unsupported-admission");
  assert.equal(candidate.rows[1].uncovered, null);
  assert.deepEqual(candidate.mismatch, { actorId: "foe", reason: "dodge-without-accepted-grant" });
  const mismatched = advanceDuration(parent, observation(after, { ...fresh(), offeredSubject: subject("foe") }));
  assert.ok(mismatched.rows.every((entry) => entry.uncovered === "unsupported-admission"));
  assert.equal(mismatched.mismatch, null);
  assert.ok(parent.rows.every((entry) => entry.uncovered === null));
});
