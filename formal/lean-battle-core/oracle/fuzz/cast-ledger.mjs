/**
 * Bounded Bless occurrence model. Inputs are normalized acceptance facts, NOT
 * an engine observer. The adapter must independently qualify their provenance.
 * No effect/slot/Concentration observation can start or complete a cast here.
 */
const freeze = (value) => Object.freeze(value);
const strings = (values) => freeze([...values]);
export const emptyCastLedger = () => freeze({ nextOrdinal: 1, pending: null,
  live: null, retired: null, firstMismatch: null, acceptedCasts: 0, recasts: 0, ended: 0, uncovered: 0 });

function mismatch(ledger, code, ordinal) {
  return ledger.firstMismatch ? ledger : { ...ledger,
    firstMismatch: freeze({ code, ordinal }) };
}

// Observation is a copied scalar inventory of this fixture's Bless payloads,
// including source-matching payloads with damaged/missing expiry tags.
function verifyLive(ledger, observation) {
  const live = ledger.live;
  if (!live) {
    const retired = ledger.retired;
    if (retired && (observation.concentrationProcedure !== null || observation.payloads.some((p) =>
      p.caster === retired.caster && p.procedure === retired.procedure))) {
      return mismatch(ledger, "ended-occurrence-retained", retired.ordinal);
    }
    return ledger;
  }
  const matching = observation.payloads.filter((p) => p.caster === live.caster && p.procedure === live.procedure);
  if (observation.concentrationProcedure !== live.procedure) {
    return mismatch(ledger, "missing-concentration", live.ordinal);
  }
  if (matching.length !== live.payloads.length || live.payloads.some((p) =>
    !matching.some((q) => q.target === p.target && q.effectRef === p.effectRef && q.expiryCaster === live.caster))) {
    return mismatch(ledger, "live-payload-inventory", live.ordinal);
  }
  return ledger;
}

function complete(ledger, observation) {
  const pending = ledger.pending;
  if (!pending || pending.targets === null) {
    return { ...ledger, pending: null, uncovered: ledger.uncovered + 1 };
  }
  const previous = ledger.live;
  let next = ledger;
  if (previous && observation.payloads.some((p) =>
    previous.payloads.some((old) => old.effectRef === p.effectRef) ||
    (p.caster === previous.caster && p.procedure === previous.procedure &&
      previous.targets.includes(p.target) && !pending.targets.includes(p.target)))) {
    next = mismatch(next, "prior-occurrence-retained", pending.ordinal);
  }
  const matching = observation.payloads.filter((p) => p.caster === pending.caster && p.procedure === pending.procedure);
  if (matching.length !== pending.targets.length || pending.targets.some((target) =>
    matching.filter((p) => p.target === target && typeof p.effectRef === "string" &&
      p.expiryCaster === pending.caster).length !== 1) ||
    new Set(matching.map((p) => p.effectRef)).size !== matching.length) {
    next = mismatch(next, "completed-payload-inventory", pending.ordinal);
  }
  const live = freeze({ ordinal: pending.ordinal, caster: pending.caster,
    procedure: pending.procedure, targets: pending.targets,
    payloads: freeze(matching.map((p) => freeze({ target: p.target, effectRef: p.effectRef }))) });
  return verifyLive({ ...next, pending: null, live, retired: null,
    acceptedCasts: next.acceptedCasts + 1, recasts: next.recasts + Number(previous !== null) }, observation);
}

/**
 * root: accepted genuine offered Bless selection with no prior pending root;
 * targets: accepted matching target-list answer; complete: settled SAME root,
 * with no unsupported child; end: accepted genuine offered ending for actor.
 * rootKey identifies the actual submitted root subject, not its procedure label.
 * These facts must come from qualified private acceptedFold transport.
 */
export function advanceCastLedger(ledger, fact, observation) {
  if (fact.kind === "refused") return ledger;
  if (fact.kind === "uncovered") return freeze({ ...ledger, pending: null, uncovered: ledger.uncovered + 1 });
  if (fact.kind === "root") {
    if (ledger.pending || !fact.offered || !fact.noPriorPending || !fact.rootKey ||
      !fact.caster || !fact.procedure) {
      return freeze({ ...ledger, pending: null, uncovered: ledger.uncovered + 1 });
    }
    const pending = freeze({ ordinal: ledger.nextOrdinal, rootKey: fact.rootKey,
      caster: fact.caster, procedure: fact.procedure, targets: null });
    return freeze({ ...ledger, pending, nextOrdinal: ledger.nextOrdinal + 1 });
  }
  if (fact.kind === "targets" || fact.kind === "complete") {
    if (!ledger.pending || fact.rootKey !== ledger.pending.rootKey) {
      return freeze({ ...ledger, pending: null, uncovered: ledger.uncovered + 1 });
    }
    if (fact.kind === "targets") {
      if (!fact.matchingHole || !Array.isArray(fact.targets) || fact.targets.length !== 1 ||
        fact.targets.some((target) => typeof target !== "string" || target.length === 0)) {
        return freeze({ ...ledger, pending: null, uncovered: ledger.uncovered + 1 });
      }
      const targets = strings(fact.targets);
      if (ledger.pending.targets && targets.some((target, i) => target !== ledger.pending.targets[i])) {
        return freeze({ ...ledger, pending: null, uncovered: ledger.uncovered + 1 });
      }
      return freeze({ ...ledger, pending: freeze({ ...ledger.pending, targets }) });
    }
    if (!fact.settledRoot || fact.unsupportedChild) {
      return freeze({ ...ledger, pending: null, uncovered: ledger.uncovered + 1 });
    }
    return freeze(complete(ledger, observation));
  }
  if (fact.kind === "end") {
    if (ledger.pending || !fact.offered || !fact.accepted || !ledger.live || fact.caster !== ledger.live.caster) {
      return freeze({ ...ledger, uncovered: ledger.uncovered + 1 });
    }
    const live = ledger.live;
    let next = ledger;
    if (observation.concentrationProcedure !== null || observation.payloads.some((p) =>
      (p.caster === live.caster && p.procedure === live.procedure) ||
      live.payloads.some((old) => old.effectRef === p.effectRef))) {
      next = mismatch(next, "ended-occurrence-retained", live.ordinal);
    }
    return freeze({ ...next, live: null, retired: live, ended: next.ended + 1 });
  }
  if (fact.kind === "observe") return freeze(verifyLive(ledger, observation));
  return freeze({ ...ledger, pending: null, uncovered: ledger.uncovered + 1 });
}
