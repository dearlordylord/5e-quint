import { isDeepStrictEqual as same } from "node:util";
import { emptyCastLedger, advanceCastLedger } from "./cast-ledger.mjs";
import { LawViolation } from "./laws.mjs";

const freeze = Object.freeze;
const immutable = (value) => {
  if (value !== null && typeof value === "object") {
    for (const child of Object.values(value)) immutable(child);
    freeze(value);
  }
  return value;
};
const copy = (value) => immutable(JSON.parse(JSON.stringify(value)));
const excluded = (row, reason) => freeze({ ...row, uncovered: reason });
const actors = (snapshot) => snapshot.currentActorId ?? snapshot.actor;
const ordinary = (frontier, subject) => frontier?.kind === "ordinaryHoles"
  && frontier.pendingProcedure?.kind === "subjectResolution" && same(frontier.replaySubject, subject);
const targetHoles = (frontier) => (frontier?.holes ?? []).filter((hole) => hole.kind === "spellTargetList");

export function initialAcceptedCast(roster, sheets, state) {
  const candidates = roster.filter(({ id }) => sheets[id]?.class === "cleric"
    && sheets[id].level === 3 && sheets[id].spells?.includes("bless"));
  const row = { caster: candidates.length === 1 ? candidates[0].id : null,
    binding: null, pending: null, ledger: emptyCastLedger(), uncovered: null };
  if (candidates.length !== 1) return excluded(row, "opening:unique-cleric3-bless-required");
  if (state.interruptStack?.length || state.currentTurnStart !== "started"
    || [...state.combatants.values()].some((c) => c.concentration || c.activeEffects.some((e) => e.spellCombiningKey === "bless")))
    return excluded(row, "opening:existing-cast-or-interruption");
  return freeze(row);
}

function observation(row, state) {
  const procedure = row.binding.subject.procedureRef;
  const concentration = state.combatants.get(row.caster)?.concentration;
  return { concentrationProcedure: concentration?.sourceProcedureRef ?? null,
    payloads: [...state.combatants].flatMap(([target, combatant]) => combatant.activeEffects
      .filter((effect) => effect.spellCombiningKey === "bless" && effect.sourceProcedureRef === procedure)
      .map((effect) => ({ target, effectRef: effect.effectRef, caster: row.caster,
        procedure: effect.sourceProcedureRef, expiryCaster: effect.expiresAt?.kind === "concentration"
          ? effect.expiresAt.combatantId : null }))) };
}

function matchesAdmission(row, transition, descriptor) {
  const { operation, beforeSnapshot } = transition, a = descriptor.admission;
  return operation.kind === "ordinarySubject" && operation.fills.length === 0
    && operation.subject?.tag === "actionSpell" && operation.subject.actorId === row.caster
    && actors(beforeSnapshot) === row.caster && same(descriptor.subject, operation.subject)
    && a?.spellId === "bless" && a.access === "prepared" && a.resource === "spellSlot"
    && a.slotPool === "spellcasting" && a.slotLevel === 1 && a.className === "cleric"
    && typeof a.procedure === "string" && typeof a.scopeRef === "string"
    && (!row.binding || same(row.binding, { subject: descriptor.subject, admission: a }));
}

function start(row, transition, descriptor) {
  if (row.pending || !matchesAdmission(row, transition, descriptor)) return excluded(row, "history:unsupported-cast-admission");
  const { outcome, before } = transition;
  if (before.currentTurnStart !== "started" || outcome.tag !== "needsHoles"
    || !ordinary(outcome.frontier, descriptor.subject) || targetHoles(outcome.frontier).length !== 1)
    return excluded(row, "history:target-question-required");
  const hole = targetHoles(outcome.frontier)[0];
  const binding = row.binding ?? freeze({ subject: copy(descriptor.subject), admission: copy(descriptor.admission) });
  const rootKey = JSON.stringify([binding.subject, row.ledger.nextOrdinal]);
  const ledger = advanceCastLedger(row.ledger, { kind: "root", rootKey, caster: row.caster,
    procedure: binding.subject.procedureRef, offered: true, noPriorPending: true });
  return freeze({ ...row, binding, ledger, pending: freeze({ rootKey,
    hole: copy({ kind: hole.kind, holeId: hole.holeId, holeInstanceKey: hole.holeInstanceKey }) }) });
}

function continueCast(row, transition) {
  const { operation, offered, outcome } = transition, pending = row.pending;
  if (!pending || operation.kind !== "ordinarySubject" || !same(operation.subject, row.binding.subject)
    || !ordinary(offered, row.binding.subject)) return excluded(row, "history:unmatched-continuation");
  const holes = targetHoles(offered), fills = operation.fills;
  if (holes.length !== 1 || !same(pending.hole, { kind: holes[0].kind,
    holeId: holes[0].holeId, ...(holes[0].holeInstanceKey !== undefined && { holeInstanceKey: holes[0].holeInstanceKey }) })
    || fills.length !== 1 || fills[0].kind !== "spellTargetList" || fills[0].holeId !== pending.hole.holeId
    || !Array.isArray(fills[0].value?.targetIds) || fills[0].value.targetIds.length !== 1)
    return excluded(row, "history:one-requested-target-required");
  let ledger = advanceCastLedger(row.ledger, { kind: "targets", rootKey: pending.rootKey,
    matchingHole: true, targets: fills[0].value.targetIds.map(String) });
  if (outcome.tag !== "settled") return excluded({ ...row, ledger }, "history:unsupported-child");
  ledger = advanceCastLedger(ledger, { kind: "complete", rootKey: pending.rootKey,
    settledRoot: true, unsupportedChild: false }, observation(row, transition.after));
  return freeze({ ...row, ledger, pending: null });
}

export function advanceAcceptedCast(row, transition) {
  if (row.uncovered) return row;
  const { before, after, submission, operation, outcome } = transition;
  if (before.interruptStack?.length || after.interruptStack?.length) return excluded(row, "history:nested-or-interrupted");
  const descriptor = submission?.cast;
  if (!descriptor || descriptor.kind === "unknown") return excluded(row, "history:unknown-provenance");
  if (descriptor.kind === "fresh") return start(row, transition, descriptor);
  if (descriptor.kind === "pending") return continueCast(row, transition);
  if (row.pending) return excluded(row, "history:pending-root-lost");
  if (operation.kind !== "ordinarySubject" || operation.subject?.tag !== "runtimeCommand"
    || operation.subject.command !== "endTurn" || operation.fills.length !== 0 || outcome.tag !== "settled")
    return excluded(row, "history:unsupported-other-action");
  if (!row.binding) return row;
  const observed = observation(row, after);
  if (observed.concentrationProcedure !== row.binding.subject.procedureRef)
    return excluded(row, "history:concentration-ended-outside-recast");
  return freeze({ ...row, ledger: advanceCastLedger(row.ledger, { kind: "observe" }, observed) });
}

export function assertAcceptedCast(row) {
  if (row.ledger.firstMismatch) {
    const error = new LawViolation("cast-bless-occurrence", row.ledger.firstMismatch.code);
    error.evidence = row.ledger.firstMismatch;
    throw error;
  }
}
