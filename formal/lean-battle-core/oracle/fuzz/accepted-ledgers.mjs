import { initialReadyLedger, advanceReadyLedger, assertReadyLedger } from "./ready-ledger.mjs";
import { isDeepStrictEqual as same } from "node:util";
import { initialReactions, advanceReactions, assertReactions } from "./reaction-ledger.mjs";
import { secondWindBinding, openResourceLedger, advanceResourceLedger, assertResourceLedger } from "./resource-ledger.mjs";
import { initialDuration, advanceAcceptedDuration, assertDuration } from "./duration-ledger.mjs";

import { initialAcceptedCast, advanceAcceptedCast, assertAcceptedCast } from "./cast-accepted.mjs";

const HOLE = "battle:unit-feature:self-bonus-action-healing:healing-roll";
const freeze = Object.freeze;
const excluded = (reason, ledger = null, scopeRef = null) => freeze({ ledger, scopeRef, uncovered: reason });
const actor = (snapshot) => snapshot.currentActorId ?? snapshot.actor;
const subject = (ledger) => ({ tag: "unitFeature", actorId: ledger.actor, procedureRef: ledger.procedure });
const healing = { kind: "selfBonusActionHealing", dice: 1, dieSize: 10, flatBase: 1,
  flatPerLevel: 1, startingAtLevel: 1, className: "fighter", classLevel: 1 };

function profile(state, sheets, id, procedure, unit, scopeRef) {
  const combatant = state.combatants.get(id), origin = combatant?.origin, sheet = sheets[id];
  if (combatant?.combatantId !== id || sheet?.class !== "fighter" || sheet.level !== 1
    || origin?.kind !== "character" || origin.classLevels.length !== 1
    || origin.classLevels[0].className !== "fighter" || Number(origin.classLevels[0].level) !== 1
    || scopeRef !== undefined && origin.execution.scopeRef !== scopeRef) return null;
  const bindings = origin.execution.procedureBindings.filter((entry) => entry.procedureRef === procedure);
  if (bindings.length !== 1) return null;
  const entry = bindings[0].procedure;
  if (entry.kind !== "unitFeature" || entry.source.kind !== "resourcePool" || !same(entry.execution, healing)) return null;
  const pool = entry.source.resourcePoolRef;
  if (origin.execution.procedureBindings.filter((b) => b.procedure.source?.resourcePoolRef === pool).length !== 1) return null;
  const resources = origin.resources.filter((row) => row.resourcePoolRef === pool);
  if (resources.length !== 1 || resources[0].resource.kind !== "use_count"
    || !same(resources[0].resource.cap, unit?.mechanics?.resource?.cap)) return null;
  return { pool, scopeRef: origin.execution.scopeRef, remaining: resources[0].usesRemaining };
}

function holeMatches(holes) {
  return holes?.length === 1 && holes[0].kind === "rolledDice"
    && holes[0].holeId === HOLE && holes[0].holeInstanceKey === HOLE;
}
function offerMatches(act, ledger) {
  return same(act.subject, subject(ledger)) && act.presentation?.kind === "unit"
    && act.presentation.unitId === "fighter_second_wind" && act.presentation.procedureRef === ledger.procedure
    && holeMatches(act.initialHoles);
}
function frontierMatches(frontier, ledger) {
  return frontier?.kind === "ordinaryHoles" && same(frontier.replaySubject, subject(ledger))
    && frontier.pendingProcedure?.kind === "subjectResolution" && frontier.acceptedFills?.length === 0
    && holeMatches(frontier.holes);
}

function initialResource(roster, sheets, state, snapshot, opening) {
  if (!opening || opening.pending || state.interruptStack?.length || state.currentTurnStart !== "started"
    || roster.some((row) => typeof row.team !== "string" || row.team.length === 0)
    || roster.some((row) => row.resources !== undefined || row.with?.resources !== undefined
      || row.with?.uses && Object.keys(row.with.uses).length > 0)) return excluded("opening:unsupported-context");
  if (roster.filter(({ id }) => sheets[id]?.class === "fighter" && sheets[id]?.level === 1).length !== 1)
    return excluded("opening:unique-owner-required");
  const candidates = opening.acts.filter((act) => act.presentation?.unitId === "fighter_second_wind");
  if (candidates.length !== 1) return excluded("opening:unique-offer-required");
  const act = candidates[0], id = act.subject.actorId, procedure = act.subject.procedureRef;
  const combatant = state.combatants.get(id);
  if (!(combatant?.hp > 0 && combatant.hp < combatant.maxHp)) return excluded("opening:wounded-owner-required");
  if (actor(snapshot) !== id || !offerMatches(act, { actor: id, procedure })) return excluded("opening:subject");
  const bound = profile(state, sheets, id, procedure, opening.unit);
  if (!bound) return excluded("opening:ownership");
  // The scalar guard checks the canonical cap/cadence independently of remaining balance.
  let binding;
  try { binding = secondWindBinding({ actor: id, procedure, pool: bound.pool, fighterLevel: 1, unit: opening.unit }); }
  catch (error) {
    if (error.message === "Uncovered resource profile: expected level-1 Second Wind record") return excluded("opening:canonical-profile");
    throw error;
  }
  return freeze({ ledger: openResourceLedger(binding, bound.remaining), scopeRef: bound.scopeRef, uncovered: null });
}

export function initialAcceptedLedgers(roster, sheets, state, snapshot, admissions, opening) {
  return freeze({ ready: initialReadyLedger(roster, sheets, state, snapshot), reaction: initialReactions(roster, sheets, state, snapshot, admissions),
    resource: initialResource(roster, sheets, state, snapshot, opening),
    duration: initialDuration(roster.map(({ id }) => id), state, opening?.snapshot),
    cast: initialAcceptedCast(roster, sheets, state) });
}

function advanceResource(resource, transition) {
  if (!resource.ledger || resource.uncovered) return resource;
  const { ledger, scopeRef } = resource;
  const { before, after, beforeSnapshot, operation, outcome, submission, offered } = transition;
  const suspend = (reason) => excluded(reason, ledger, scopeRef);
  if (!submission || submission.kind === "unknown" || before.interruptStack?.length || after.interruptStack?.length)
    return suspend("history:unknown-or-nested");
  for (const state of [before, after]) {
    const bound = profile(state, submission.sheets, ledger.actor, ledger.procedure, submission.unit, scopeRef);
    if (!bound || bound.pool !== ledger.pool) return suspend("history:ownership");
  }
  const bound = profile(after, submission.sheets, ledger.actor, ledger.procedure, submission.unit, scopeRef);
  let occurrence;
  if (submission.kind === "fresh" && ledger.pending === null && actor(beforeSnapshot) === ledger.actor
    && before.currentTurnStart === "started" && operation.kind === "ordinarySubject"
    && same(operation.subject, subject(ledger)) && operation.fills.length === 0
    && submission.acts.filter((act) => same(act.subject, operation.subject)).length === 1
    && submission.acts.filter((act) => offerMatches(act, ledger)).length === 1
    && outcome.tag === "needsHoles" && frontierMatches(outcome.frontier, ledger)) {
    occurrence = { kind: "offered", actor: ledger.actor, procedure: ledger.procedure, pool: ledger.pool, outcome: "pending" };
  } else if (submission.kind === "pending" && ledger.pending && frontierMatches(offered, ledger)
    && operation.kind === "ordinarySubject" && same(operation.subject, subject(ledger))
    && operation.fills.length === 1 && operation.fills[0].kind === "rolledDice"
    && operation.fills[0].holeId === HOLE && outcome.tag === "settled") {
    occurrence = { kind: "continuation", actor: ledger.actor, procedure: ledger.procedure,
      pool: ledger.pool, outcome: "settled", ordinal: ledger.pending.ordinal };
  } else if (submission.kind === "other" && ledger.pending === null && operation.kind === "ordinarySubject"
    && same(operation.subject, { tag: "runtimeCommand", actorId: actor(beforeSnapshot), command: "endTurn" })
    && operation.fills.length === 0 && before.currentTurnStart === "started" && outcome.tag === "settled") {
    occurrence = null;
  } else return suspend("history:unsupported-transition");
  return freeze({ ledger: advanceResourceLedger(ledger, { actualRemaining: bound.remaining, occurrence }), scopeRef, uncovered: null });
}

export function advanceAcceptedLedgers(value, transition) {
  return freeze({ ready: advanceReadyLedger(value.ready, transition), reaction: advanceReactions(value.reaction, transition), resource: advanceResource(value.resource, transition),
    duration: advanceAcceptedDuration(value.duration, transition), cast: advanceAcceptedCast(value.cast, transition) });
}

export function assertAcceptedLedgers(value) {
  assertReadyLedger(value.ready);
  assertReactions(value.reaction);
  if (value.resource.ledger) assertResourceLedger(value.resource.ledger);
  assertDuration(value.duration);
  assertAcceptedCast(value.cast);
}
