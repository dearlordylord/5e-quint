import { isDeepStrictEqual as same } from "node:util";
import { LawViolation } from "./laws.mjs";
const actor = (s) => s.currentActorId ?? s.actor;
const turn = (s) => JSON.stringify([Number(s.round), actor(s)]);
const immutable = (v) => {
  if (v && typeof v === "object") {
    for (const child of Object.values(v)) immutable(child);
    Object.freeze(v);
  }
  return v;
};
const copy = (v) =>
  v === undefined ? undefined : immutable(JSON.parse(JSON.stringify(v)));
function freeze(v) {
  for (const row of Object.values(v.rows)) Object.freeze(row);
  Object.freeze(v.rows);
  Object.freeze(v.counts);
  Object.freeze(v.excludedProfiles);
  if (v.root) Object.freeze(v.root);
  if (v.release) Object.freeze(v.release);
  return Object.freeze(v);
}
const mismatch = (v, owner, reason, expected, observed, slotLevel = 1) => ({
  ...v,
  mismatch:
    v.mismatch ??
    Object.freeze({
      owner,
      reason,
      ordinal: v.ordinal,
      expected: copy(expected),
      observed: copy(observed),
      ...([
        "slot-payment",
        "slot-profile",
        "second-slot-in-same-turn",
        "declared-slots-exhausted",
      ].includes(reason) && { slotPool: "spellcasting", slotLevel }),
    }),
});
const exclude = (v, id, reason) =>
  !v.rows[id]
    ? v
    : {
        ...v,
        rows: {
          ...v.rows,
          [id]: { ...v.rows[id], uncovered: v.rows[id].uncovered ?? reason },
        },
      };
function binding(state, id, procedure) {
  const matches =
    state.combatants
      .get(id)
      ?.origin.execution?.procedureBindings.filter(
        (x) => x.procedureRef === procedure,
      ) ?? [];
  return matches.length === 1 && matches[0].procedure.kind === "spellInvocation"
    ? matches[0].procedure.execution
    : null;
}
function check(v, state) {
  for (const [id, row] of Object.entries(v.rows)) {
    if (row.uncovered) continue;
    const c = state.combatants.get(id),
      origin = c?.origin;
    if (origin?.execution?.scopeRef !== row.scopeRef) {
      v = mismatch(
        v,
        id,
        "resource-owner-changed",
        row.scopeRef,
        origin?.execution?.scopeRef,
      );
      continue;
    }
    for (const level of [1, 2]) {
      const allowance = level === 1 ? row.allowance : row.secondAllowance;
      const expended = level === 1 ? row.expended : row.secondExpended;
      const slots =
        origin.spellcasting?.spellSlots.filter(
          (s) =>
            s.slotPool === "spellcasting" && Number(s.spellLevel) === level,
        ) ?? [];
      if (allowance === 0 && slots.length === 0) continue;
      if (slots.length !== 1 || Number(slots[0].count) !== allowance)
        v = mismatch(
          v,
          id,
          "slot-profile",
          { count: allowance, slotPool: "spellcasting", slotLevel: level },
          slots.map((s) => ({
            count: Number(s.count),
            slotPool: s.slotPool,
            slotLevel: Number(s.spellLevel),
          })),
          level,
        );
      else if (Number(slots[0].expended) !== expended)
        v = mismatch(
          v,
          id,
          "slot-payment",
          expended,
          Number(slots[0].expended),
          level,
        );
    }
    if (c.reactionAvailable !== row.reaction)
      v = mismatch(
        v,
        id,
        "Reaction-payment-or-refresh",
        row.reaction,
        c.reactionAvailable,
      );
    const held = state.readiedSpells?.get(id),
      concentration = c.concentration?.sourceProcedureRef ?? null;
    if (row.held) {
      if (
        held?.procedureRef !== row.held.procedure ||
        held.trigger !== row.held.trigger ||
        held.expiresAt?.kind !== "startOfTurn" ||
        held.expiresAt.combatantId !== id
      )
        v = mismatch(v, id, "held-spell", row.held, held ?? null);
      if (concentration !== row.held.procedure)
        v = mismatch(
          v,
          id,
          "held-Concentration",
          row.held.procedure,
          concentration,
        );
    } else if (held || (row.retired && concentration === row.retired))
      v = mismatch(
        v,
        id,
        "retired-Ready-retained",
        null,
        held ?? concentration,
      );
  }
  return v;
}
export function initialReadyLedger(roster, sheets, state, snapshot) {
  let v = {
    rows: {},
    root: null,
    release: null,
    ordinal: 0,
    nextReady: 1,
    mismatch: null,
    counts: {
      accepted: 0,
      ready: 0,
      releases: 0,
      declines: 0,
      completions: 0,
      expired: 0,
      lostConcentration: 0,
      refreshes: 0,
      otherPayments: 0,
    },
    excludedProfiles: {},
  };
  for (const { id } of roster) {
    const sheet = sheets[id],
      c = state.combatants.get(id),
      o = c?.origin;
    if (
      sheet?.class !== "wizard" ||
      sheet.level !== 3 ||
      !Array.isArray(sheet.slots) ||
      !Number.isSafeInteger(sheet.slots[0]) ||
      sheet.slots[0] < 1 ||
      sheet.slots[0] > 4 ||
      !Number.isSafeInteger(sheet.slots[1] ?? 0) ||
      (sheet.slots[1] ?? 0) < 0 ||
      (sheet.slots[1] ?? 0) > 2 ||
      sheet.slots.slice(2).some((n) => n !== 0) ||
      o?.kind !== "character" ||
      o.classLevels.length !== 1 ||
      o.classLevels[0].className !== "wizard" ||
      Number(o.classLevels[0].level) !== 3 ||
      !o.execution?.scopeRef
    ) {
      v.excludedProfiles[id] =
        "opening:Wizard3-declared-level1-and2-slots-required";
      continue;
    }
    v.rows[id] = {
      scopeRef: o.execution.scopeRef,
      allowance: sheet.slots[0],
      expended: 0,
      secondAllowance: sheet.slots[1] ?? 0,
      secondExpended: 0,
      reaction: true,
      held: null,
      retired: null,
      paidTurn: null,
      uncovered: null,
    };
    if (
      c.concentration ||
      state.readiedSpells?.has(id) ||
      state.interruptStack?.length ||
      state.currentTurnStart !== "started"
    )
      v = exclude(v, id, "opening:existing-Concentration-or-pending");
  }
  return freeze(check(v, state));
}
function pay(v, id, key, kind, level = 1) {
  const row = v.rows[id];
  if (!row || row.uncovered) return v;
  if (row.paidTurn === key)
    v = mismatch(v, id, "second-slot-in-same-turn", "one expenditure", kind);
  const field = level === 1 ? "expended" : "secondExpended";
  const allowance = level === 1 ? row.allowance : row.secondAllowance;
  const next = { ...row, [field]: row[field] + 1, paidTurn: key };
  if (next[field] > allowance)
    v = mismatch(
      v,
      id,
      "declared-slots-exhausted",
      allowance,
      next[field],
      level,
    );
  return { ...v, rows: { ...v.rows, [id]: next } };
}
function retire(v, id, kind) {
  const row = v.rows[id];
  if (!row?.held) return v;
  return {
    ...v,
    rows: {
      ...v.rows,
      [id]: { ...row, retired: row.held.procedure, held: null },
    },
    counts: { ...v.counts, [kind]: v.counts[kind] + 1 },
  };
}
function refresh(v, t) {
  const changed = turn(t.beforeSnapshot) !== turn(t.afterSnapshot);
  if (
    t.after.currentTurnStart !== "started" ||
    (!changed && t.before.currentTurnStart === "started")
  )
    return v;
  const id = actor(t.afterSnapshot),
    row = v.rows[id];
  if (!row || row.uncovered) return v;
  v = retire(v, id, "expired");
  return {
    ...v,
    rows: { ...v.rows, [id]: { ...v.rows[id], reaction: true } },
    counts: { ...v.counts, refreshes: v.counts.refreshes + 1 },
  };
}
function fresh(v, t) {
  const d = t.submission?.cast,
    op = t.operation;
  if (
    op.kind === "ordinarySubject" &&
    op.subject?.tag === "actionSpell" &&
    (!d || d.kind === "unknown" || d.kind === "other")
  )
    return unsupportedNested(
      v,
      op.subject.actorId,
      "history:unknown-cast-provenance",
    );
  if (d?.kind !== "fresh") return v;
  const id = op.subject?.actorId,
    row = v.rows[id];
  if (!row || row.uncovered) return v;
  const a = d.admission,
    b = binding(t.before, id, op.subject.procedureRef);
  if (
    v.root ||
    op.kind !== "ordinarySubject" ||
    op.fills.length ||
    !same(d.subject, op.subject) ||
    actor(t.beforeSnapshot) !== id ||
    t.before.currentTurnStart !== "started" ||
    a?.className !== "wizard" ||
    !["prepared", "classCantrip"].includes(a.access) ||
    a.scopeRef !== row.scopeRef ||
    !b ||
    (b.spellCombiningKey !== undefined && b.spellCombiningKey !== a.spellId) ||
    a.procedure !== b.procedure ||
    b.access?.tag !== a.access ||
    b.spellRuleFacts?.castingSource?.className !== "wizard"
  )
    return unsupportedNested(v, id, "history:unqualified-cast-admission");
  const ready = op.subject.mode?.tag === "ready";
  const slotted =
    a.resource === "spellSlot" &&
    a.slotPool === "spellcasting" &&
    [1, 2].includes(a.slotLevel) &&
    b.resource?.tag === "spellSlot" &&
    b.resource.slotPool === a.slotPool &&
    Number(b.resource.slotLevel) === a.slotLevel;
  const supported = ready
    ? op.subject.mode.trigger === "saveFailed" &&
      a.spellId === "chromatic_orb" &&
      a.access === "prepared" &&
      slotted
    : (a.spellId === "grease" &&
        a.access === "prepared" &&
        slotted &&
        a.slotLevel === 1) ||
      (a.spellId === "acid_splash" &&
        a.access === "classCantrip" &&
        a.resource === "none" &&
        b.resource?.tag === "none");
  if (!supported)
    return unsupportedNested(
      v,
      id,
      "history:unsupported-spell-or-payment-timing",
    );
  return {
    ...v,
    root: {
      subject: copy(op.subject),
      owner: id,
      procedure: op.subject.procedureRef,
      spell: a.spellId,
      ready,
      slotted,
      slotLevel: a.slotLevel,
      turn: turn(t.beforeSnapshot),
    },
  };
}
function unsupportedNested(v, id, reason) {
  for (const affected of new Set([id, v.root?.owner, v.release?.owner]))
    if (affected !== undefined) v = exclude(v, affected, reason);
  return { ...v, root: null, release: null };
}
function decisions(v, t) {
  const op = t.operation;
  if (op.kind !== "interruptDecision") return v;
  const d = op.fill.value,
    id = d.responderId,
    row = v.rows[id];
  if (!row || row.uncovered)
    return unsupportedNested(v, id, "history:unsupported-nested-responder");
  const offered = t.offered;
  if (
    offered?.kind !== "interruptDecision" ||
    op.fill.holeId !== offered.decisionHole.holeId
  )
    return mismatch(
      v,
      id,
      "decision-not-offered",
      "current decision hole",
      op.fill.holeId,
    );
  if (d.kind === "decline") {
    if (
      row.held &&
      offered.choices.some(
        (c) =>
          c.subject?.command === "releaseReadiedSpell" &&
          c.subject.readiedSpellCasterId === id,
      )
    )
      v = { ...v, counts: { ...v.counts, declines: v.counts.declines + 1 } };
    return v;
  }
  const command = d.choice.kind;
  const choices = offered.choices.filter(
    (c) =>
      c.kind === "nestedProcedure" &&
      c.subject.command === command &&
      (command === "releaseReadiedSpell"
        ? c.subject.readiedSpellCasterId
        : c.subject.reactorId) === id &&
      c.subject.procedureRef === d.choice.procedureRef,
  );
  if (choices.length !== 1)
    return unsupportedNested(v, id, "history:unsupported-Reaction-choice");
  if (!row.reaction)
    v = mismatch(v, id, "second-Reaction-before-own-start", true, false);
  if (command === "releaseReadiedSpell") {
    if (d.choice.fills.length)
      return unsupportedNested(v, id, "history:prefilled-release");
    if (
      !row.held ||
      row.held.procedure !== choices[0].subject.procedureRef ||
      v.release
    )
      return mismatch(
        v,
        id,
        "release-owner-or-continuation",
        row.held?.procedure ?? null,
        choices[0].subject,
      );
    v = {
      ...v,
      release: { owner: id, subject: copy(choices[0].subject) },
      counts: { ...v.counts, releases: v.counts.releases + 1 },
    };
  } else if (command === "castTriggeredReactionSpell") {
    const b = binding(t.before, id, d.choice.procedureRef);
    if (
      b?.procedure !== "triggeredArmorDefense" ||
      b.spellCombiningKey !== "shield" ||
      b.access?.tag !== "prepared" ||
      b.resource?.tag !== "spellSlot" ||
      b.resource.slotPool !== "spellcasting" ||
      Number(b.resource.slotLevel) !== 1 ||
      d.choice.fills.length ||
      offered.decisionHole.trigger !== "attackHit"
    )
      return unsupportedNested(v, id, "history:unsupported-Reaction-spell");
    v = pay(v, id, turn(t.beforeSnapshot), "Shield");
    v = {
      ...v,
      counts: { ...v.counts, otherPayments: v.counts.otherPayments + 1 },
    };
  } else
    return unsupportedNested(v, id, "history:unsupported-Reaction-payment");
  return {
    ...v,
    rows: { ...v.rows, [id]: { ...v.rows[id], reaction: false } },
  };
}
function declinedRoot(v, t, root) {
  const op = t.operation,
    offered = t.offered;
  if (
    root.ready ||
    op.kind !== "interruptDecision" ||
    op.fill.value.kind !== "decline" ||
    offered?.kind !== "interruptDecision" ||
    op.fill.holeId !== offered.decisionHole.holeId
  )
    return false;
  const id = op.fill.value.responderId,
    held = v.rows[id]?.held;
  if (!held) return false;
  const choices = offered.choices.filter(
    (c) =>
      c.kind === "nestedProcedure" &&
      c.subject.command === "releaseReadiedSpell" &&
      c.subject.readiedSpellCasterId === id &&
      c.subject.procedureRef === held.procedure,
  );
  const frame = t.before.interruptStack?.at(-1)?.frame;
  return (
    choices.length === 1 &&
    frame?.trigger === held.trigger &&
    frame.continuation?.kind === "replay" &&
    same(frame.continuation.subject, root.subject) &&
    frame.eligibleResponders.includes(id) &&
    frame.choices.filter(
      (c) =>
        c.kind === "nestedProcedure" && same(c.subject, choices[0].subject),
    ).length === 1
  );
}
function endings(v, t) {
  const op = t.operation;
  if (op.kind !== "ordinarySubject") return v;
  if (op.subject.command === "endConcentration" && t.outcome.tag === "settled")
    v = retire(v, op.subject.actorId, "lostConcentration");
  for (const fill of op.fills) {
    if (
      fill.kind !== "concentrationSavingThrow" ||
      fill.value.succeeded !== false
    )
      continue;
    const holes =
      t.offered?.holes?.filter(
        (h) => h.kind === fill.kind && h.holeId === fill.holeId,
      ) ?? [];
    if (holes.length === 1)
      v = retire(v, holes[0].combatantId, "lostConcentration");
  }
  return v;
}
export function advanceReadyLedger(previous, t) {
  if (previous.mismatch) return previous;
  if (!["settled", "needsHoles"].includes(t.outcome?.tag))
    throw new TypeError("Ready law requires accepted transition transport");
  let v = {
    ...previous,
    rows: { ...previous.rows },
    ordinal: previous.ordinal + 1,
    counts: { ...previous.counts, accepted: previous.counts.accepted + 1 },
  };
  const op = t.operation;
  const relatedRelease = (release) =>
    same(op.subject, release.subject) ||
    (op.kind === "interruptDecision" &&
      op.fill.value.kind === "resolve" &&
      op.fill.value.choice.kind === "castTriggeredReactionSpell" &&
      t.before.interruptStack?.some((x) =>
        same(x.frame?.activeInterrupt?.subject, release.subject),
      ));
  if (
    op.kind === "ordinarySubject" &&
    t.offered?.kind === "ordinaryHoles" &&
    !same(op.subject, t.offered.replaySubject)
  )
    v = mismatch(
      v,
      v.release?.owner ?? v.root?.owner ?? op.subject.actorId,
      "continuation-not-offered",
      t.offered.replaySubject,
      op.subject,
    );
  if (
    op.kind === "ordinarySubject" &&
    op.subject.tag !== "actionSpell" &&
    !(
      op.subject.tag === "runtimeCommand" &&
      [
        "endTurn",
        "startTurn",
        "endConcentration",
        "releaseReadiedSpell",
        "castTriggeredReactionSpell",
      ].includes(op.subject.command)
    )
  )
    v = unsupportedNested(
      v,
      op.subject.actorId,
      "history:unsupported-feature-item-or-action",
    );
  if (
    op.kind === "ordinarySubject" &&
    op.subject.tag === "actionSpell" &&
    (v.root || v.release) &&
    !same(op.subject, v.root?.subject) &&
    !same(op.subject, v.release?.subject)
  )
    v = unsupportedNested(
      v,
      op.subject.actorId,
      "history:unsupported-nested-spell",
    );
  v = fresh(v, t);
  v = decisions(v, t);
  v = endings(v, t);
  if (v.release) {
    const release = v.release;
    const active = t.after.interruptStack?.some((x) =>
      same(x.frame?.activeInterrupt?.subject, release.subject),
    );
    if (!active && !same(t.outcome.frontier?.replaySubject, release.subject)) {
      if (!relatedRelease(release))
        return freeze(
          check(
            mismatch(
              v,
              release.owner,
              "release-completed-by-unrelated-continuation",
              release.subject,
              op,
            ),
            t.after,
          ),
        );
      else {
        v = retire(v, release.owner, "completions");
        v = { ...v, release: null };
      }
    }
  }
  if (v.root && t.outcome.tag === "settled") {
    const root = v.root;
    if (
      !same(op.subject, root.subject) &&
      !(previous.release && relatedRelease(previous.release)) &&
      !declinedRoot(v, t, root)
    )
      return freeze(
        check(
          mismatch(
            v,
            root.owner,
            "root-completed-by-unrelated-continuation",
            root.subject,
            op,
          ),
          t.after,
        ),
      );
    if (root.slotted)
      v = pay(
        v,
        root.owner,
        root.turn,
        root.ready ? "Ready" : root.spell,
        root.slotLevel,
      );
    if (root.ready) {
      const held = Object.freeze({
        ordinal: v.nextReady,
        procedure: root.procedure,
        spell: root.spell,
        trigger: root.subject.mode.trigger,
      });
      v = {
        ...v,
        nextReady: v.nextReady + 1,
        rows: {
          ...v.rows,
          [root.owner]: { ...v.rows[root.owner], held, retired: null },
        },
        counts: { ...v.counts, ready: v.counts.ready + 1 },
      };
    } else if (root.slotted)
      v = {
        ...v,
        counts: { ...v.counts, otherPayments: v.counts.otherPayments + 1 },
      };
    v = { ...v, root: null };
  }
  v = refresh(v, t);
  for (const [id, row] of Object.entries(v.rows)) {
    const c = t.afterSnapshot.combatants?.find((c) => c.combatantId === id);
    if (
      row.held &&
      c &&
      (Number(c.hp) === 0 ||
        c.conditions.some((condition) =>
          [
            "incapacitated",
            "unconscious",
            "paralyzed",
            "petrified",
            "stunned",
          ].includes(condition),
        ))
    )
      v = exclude(
        v,
        id,
        "history:unsupported-zeroHP-or-incapacitation-Concentration-loss",
      );
  }
  return freeze(check(v, t.after));
}
export function assertReadyLedger(v) {
  if (!v.mismatch) return;
  const error = new LawViolation("ready-resource", JSON.stringify(v.mismatch));
  error.evidence = v.mismatch;
  throw error;
}
