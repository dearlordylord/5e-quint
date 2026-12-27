import { LawViolation } from "./laws.mjs";
import { isDeepStrictEqual as same } from "node:util";

/**
 * Pure model of SRD Dodge's next-own-start boundary, not an adapter observer.
 * advanceAcceptedDuration binds this model to the private accepted fold.
 * No engine execution is qualified by pure model tests alone.
 *
 * @typedef {{actorId: string, round: number}} TurnKey
 * @typedef {{ordinal: number, grantedOwnStart: number, dueOwnStart: number}} Dodge
 * @typedef {{actorId: string, ownStarts: number, dodge: Dodge|null,
 *   uncovered: string|null}} DurationRow
 * @typedef {{tag: 'action', action: 'dodge', actorId: string}} DodgeSubject
 * @typedef {{combatantId: string, hp: number, conditions: readonly string[],
 *   dodging: boolean, movement: {speedFeet: number}}} DurationCreature
 * @typedef {{currentActorId: string, round: number,
 *   combatants: readonly DurationCreature[]}} DurationSnapshot
 * @typedef {{kind: 'freshOrdinary', offeredSubject: DodgeSubject,
 *   submittedSubject: DodgeSubject, fills: readonly unknown[]}
 *   | {kind: 'continuation'} | {kind: 'other'} | {kind: 'unknown'}
 *   | {kind: 'unsupported', actorId: string}} Admission
 * @typedef {{rows: readonly DurationRow[], lastStarted: TurnKey|null,
 *   grants: number, starts: number, expiries: number,
 *   mismatch: Readonly<{actorId: string, reason: string}>|null}} DurationLedger
 */

const key = (snapshot) => ({ actorId: String(snapshot.currentActorId), round: Number(snapshot.round) });
const sameKey = (a, b) => a !== null && b !== null && a.actorId === b.actorId && a.round === b.round;
const creature = (snapshot, actorId) => snapshot.combatants?.find((c) => String(c.combatantId) === actorId);

// Deliberately narrower than all legal Dodge profiles: condition-free, alive,
// walking speed positive. Remaining movement is not the creature's Speed.
function unsupported(snapshot, actorId) {
  const c = creature(snapshot, actorId);
  if (!c) return "actor-absent";
  if (!(Number(c.hp) > 0)) return "actor-not-conscious";
  if (!Array.isArray(c.conditions) || c.conditions.length !== 0) return "condition-profile";
  if (!(Number(c.movement?.speedFeet) > 0)) return "speed-profile";
  return null;
}

const frozen = (ledger) => Object.freeze({ ...ledger,
  rows: Object.freeze(ledger.rows.map((row) => Object.freeze({ ...row,
    dodge: row.dodge && Object.freeze({ ...row.dodge }),
  }))),
  lastStarted: ledger.lastStarted && Object.freeze({ ...ledger.lastStarted }),
  mismatch: ledger.mismatch && Object.freeze({ ...ledger.mismatch }),
});

/** Opening flags never manufacture an accepted Dodge occurrence.
 * @param {readonly string[]} actorIds
 * @param {{currentTurnStart: unknown}} openingState
 * @param {DurationSnapshot} openingSnapshot
 * @returns {DurationLedger}
 */
export function initialDuration(actorIds, openingState, openingSnapshot) {
  if (new Set(actorIds).size !== actorIds.length) throw new Error("duplicate duration actor");
  if (!openingSnapshot) return frozen({ rows: actorIds.map((actorId) => ({ actorId,
    ownStarts: 0, dodge: null, uncovered: "opening-snapshot-unavailable" })), lastStarted: null,
    grants: 0, starts: 0, expiries: 0, mismatch: null });
  return frozen({
    rows: actorIds.map((actorId) => ({ actorId, ownStarts: 0, dodge: null,
      uncovered: unsupported(openingSnapshot, actorId)
        ?? (creature(openingSnapshot, actorId)?.dodging ? "unexplained-opening-dodge" : null),
    })),
    lastStarted: openingState.currentTurnStart === "started" ? key(openingSnapshot) : null,
    grants: 0, starts: 0, expiries: 0, mismatch: null,
  });
}

const isDodge = (s) => s?.tag === "action" && s.action === "dodge" && typeof s.actorId === "string";
function classifyAdmission(admission) {
  if (admission.kind === "continuation" || admission.kind === "other") return { kind: "unrelated" };
  if (admission.kind !== "freshOrdinary") return { kind: "unsupported",
    actors: admission.kind === "unsupported" && typeof admission.actorId === "string" ? [admission.actorId] : null };
  const actors = [admission.offeredSubject?.actorId, admission.submittedSubject?.actorId];
  const unsupported = { kind: "unsupported", actors: actors.every((actor) => typeof actor === "string") ? actors : null };
  if (!isDodge(admission.offeredSubject) || !isDodge(admission.submittedSubject)) return unsupported;
  if (admission.offeredSubject.actorId !== admission.submittedSubject.actorId) return unsupported;
  // Ordinary Action Dodge has no additional subject fields or accepted fills.
  const exact = (s) => Object.keys(s).length === 3;
  return exact(admission.offeredSubject) && exact(admission.submittedSubject) && admission.fills.length === 0
    ? { kind: "grant", actorId: admission.submittedSubject.actorId } : unsupported;
}

/** Only accepted observations belong here; refusals keep the caller's prefix.
 * Borrowed states and snapshots are not retained. This normalized admission
 * input is produced from real offered acts by advanceAcceptedDuration.
 * @param {DurationLedger} ledger
 * @param {{before: {currentTurnStart: unknown}, beforeSnapshot: DurationSnapshot,
 *   after: {currentTurnStart: unknown}, afterSnapshot: DurationSnapshot,
 *   admission: Admission, outcome: 'settled'|'needsHoles'}} observation
 * @returns {DurationLedger}
 */
export function advanceDuration(ledger, observation) {
  const { before, beforeSnapshot, after, afterSnapshot: snapshot, admission, outcome } = observation;
  const nextKey = key(snapshot);
  const started = after.currentTurnStart === "started" && !sameKey(ledger.lastStarted, nextKey);
  const sameKeyPendingStart = after.currentTurnStart === "started"
    && before.currentTurnStart !== "started" && sameKey(key(beforeSnapshot), nextKey)
    && sameKey(ledger.lastStarted, nextKey);
  const admitted = classifyAdmission(admission);
  const grantActor = admitted.kind === "grant" ? admitted.actorId : null;
  let grants = ledger.grants, starts = ledger.starts, expiries = ledger.expiries;
  let mismatch = ledger.mismatch;
  const rows = ledger.rows.map((old) => {
    const row = { ...old };
    if (admitted.kind === "unsupported" && (admitted.actors === null || admitted.actors.includes(row.actorId))) {
      row.uncovered ??= "unsupported-admission";
    }
    row.uncovered ??= unsupported(snapshot, row.actorId);
    if (nextKey.actorId === row.actorId) {
      if (sameKeyPendingStart) row.uncovered ??= "same-key-pending-start";
      if (started && grantActor === row.actorId) row.uncovered ??= "combined-start-and-dodge";
    }
    if (row.uncovered) return row;
    if (started && nextKey.actorId === row.actorId) {
      row.ownStarts++;
      starts++;
      if (row.dodge && row.dodge.dueOwnStart <= row.ownStarts) {
        row.dodge = null;
        expiries++;
      }
      // An expired old grant must be visible before any subsequent new grant.
      if (creature(snapshot, row.actorId).dodging) {
        mismatch ??= { actorId: row.actorId, reason: "dodge-retained-at-own-start" };
      }
    }
    if (grantActor === row.actorId) {
      if (outcome !== "settled" || nextKey.actorId !== row.actorId || after.currentTurnStart !== "started") {
        row.uncovered = "nonterminal-or-offturn-dodge";
        return row;
      }
      row.dodge = { ordinal: ++grants, grantedOwnStart: row.ownStarts, dueOwnStart: row.ownStarts + 1 };
    }
    if (Boolean(creature(snapshot, row.actorId).dodging) !== Boolean(row.dodge)) {
      mismatch ??= { actorId: row.actorId, reason: row.dodge ? "dodge-missing-before-deadline" : "dodge-without-accepted-grant" };
    }
    return row;
  });
  return frozen({ rows, grants, starts, expiries, mismatch,
    lastStarted: started ? nextKey : ledger.lastStarted,
  });
}

export function assertDuration(ledger) {
  if (ledger.mismatch) throw new LawViolation("duration-dodge", `${ledger.mismatch.actorId}: ${ledger.mismatch.reason}`);
}

const actor = (snapshot) => snapshot.currentActorId;
const exactDodge = (subject) => isDodge(subject) && Object.keys(subject).length === 3;

function changedContext(before, after, beforeSnapshot, afterSnapshot) {
  const a = beforeSnapshot.turnOrder, b = afterSnapshot.turnOrder;
  if (!Array.isArray(a) || !Array.isArray(b) || !a.every((id) => typeof id === "string")
    || !b.every((id) => typeof id === "string")) return "initiative-order-unavailable";
  if (a.length !== b.length || a.some((id, index) => id !== b[index])) return "initiative-order-changed";
  if (!(before.combatants instanceof Map) || !(after.combatants instanceof Map)) return "roster-unavailable";
  if (before.combatants.size !== after.combatants.size
    || [...before.combatants.keys()].some((id) => !after.combatants.has(id))) return "roster-changed";
  return null;
}

export function advanceAcceptedDuration(ledger, transition) {
  const { before, after, beforeSnapshot, afterSnapshot, operation, outcome, submission } = transition;
  const owner = operation.subject?.actorId;
  let admission = typeof owner === "string" && ledger.rows.some((row) => row.actorId === owner)
    ? { kind: "unsupported", actorId: owner } : { kind: "unknown" };
  const normalStart = submission?.kind === "other" && operation.kind === "ordinarySubject"
    && operation.subject?.tag === "runtimeCommand" && operation.subject.command === "endTurn"
    && owner === actor(beforeSnapshot) && operation.fills.length === 0 && outcome.tag === "settled"
    && before.currentTurnStart === "started";
  const attack = operation.kind === "ordinarySubject" && operation.subject?.tag === "action"
    && operation.subject.action === "attack" && typeof owner === "string";
  if (normalStart || submission?.kind === "other" && attack && operation.fills.length === 0
    && before.currentTurnStart === "started" && owner === actor(beforeSnapshot) && outcome.tag === "needsHoles")
    admission = { kind: "other" };
  if (submission?.kind === "pending" && attack && transition.offered?.kind === "ordinaryHoles"
    && same(transition.offered.replaySubject, operation.subject)) admission = { kind: "continuation" };
  if (submission?.kind === "fresh" && operation.kind === "ordinarySubject" && exactDodge(operation.subject)) {
    const offers = submission.acts?.filter((act) => exactDodge(act.subject)
      && act.subject.actorId === operation.subject.actorId);
    if (offers?.length === 1 && offers[0].initialHoles?.length === 0
      && before.currentTurnStart === "started" && actor(beforeSnapshot) === operation.subject.actorId) {
      admission = { kind: "freshOrdinary", offeredSubject: offers[0].subject,
        submittedSubject: operation.subject, fills: operation.fills };
    }
  }
  const changed = actor(beforeSnapshot) !== actor(afterSnapshot) || beforeSnapshot.round !== afterSnapshot.round;
  const contextReason = changedContext(before, after, beforeSnapshot, afterSnapshot);
  const rows = ledger.rows.map((row) => {
    const a = creature(beforeSnapshot, row.actorId), b = creature(afterSnapshot, row.actorId);
    const reason = contextReason ?? unsupported(beforeSnapshot, row.actorId) ?? unsupported(afterSnapshot, row.actorId)
      ?? (a.movement.speedFeet !== b.movement.speedFeet ? "speed-changed" : null)
      ?? (before.interruptStack?.length || after.interruptStack?.length ? "nested-interrupt" : null)
      ?? (changed && after.currentTurnStart === "started" && !normalStart ? "unproven-start" : null);
    return reason && !row.uncovered ? { ...row, uncovered: reason } : row;
  });
  return advanceDuration({ ...ledger, rows }, { before, after,
    beforeSnapshot, afterSnapshot, admission, outcome: outcome.tag });
}
