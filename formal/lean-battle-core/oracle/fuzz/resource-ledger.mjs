import { LawViolation } from "./laws.mjs";

// SRD 5.2.1 classes.md:4794–4800 and Fighter table:4645–4650.
// Independent of the battle's observed resource balances.
const ALLOWANCE = 2;
const COST = 1;

/** Admit only the level-1 Second Wind record, not a general resource registry. */
export function secondWindBinding({ actor, procedure, pool, fighterLevel, unit }) {
  const mechanics = unit?.mechanics;
  const cap = mechanics?.resource?.cap;
  const tiers = cap?.tiers;
  if (fighterLevel !== 1 || unit?.id !== "fighter_second_wind" || unit.className !== "fighter"
      || unit.acquiredAtLevel !== 1 || mechanics?.activationCost?.kind !== "bonus_action"
      || mechanics.resource?.kind !== "use_count" || cap?.kind !== "threshold_tiers"
      || cap.axis !== "class" || cap.base !== ALLOWANCE
      || !Array.isArray(tiers) || tiers.length !== 2
      || tiers[0]?.atLevel !== 4 || tiers[0]?.value !== 3 || tiers[1]?.atLevel !== 10 || tiers[1]?.value !== 4
      || mechanics.resetCadence?.kind !== "partial_short_full_long" || mechanics.resetCadence.shortRestRefill !== 1) {
    throw new TypeError("Uncovered resource profile: expected level-1 Second Wind record");
  }
  for (const value of [actor, procedure, pool]) {
    if (typeof value !== "string" || value.length === 0) throw new TypeError("Resource ownership requires scalar actor/procedure/pool identities");
  }
  return Object.freeze({ actor, procedure, pool, profile: "level1-second-wind" });
}

function mismatch(ledger, kind, actualRemaining, ordinal = ledger.pending?.ordinal ?? null) {
  if (ledger.firstMismatch !== null) return ledger;
  const evidence = Object.freeze({ actor: ledger.actor, procedure: ledger.procedure, pool: ledger.pool,
    kind, ordinal, acceptedUses: ledger.acceptedUses, expectedRemaining: ledger.expectedRemaining, actualRemaining });
  return Object.freeze({ ...ledger, firstMismatch: evidence });
}

function checkBalance(ledger, actualRemaining, kind, ordinal) {
  if (!Number.isSafeInteger(actualRemaining)) throw new TypeError("Resource balance requires a safe integer");
  return actualRemaining === ledger.expectedRemaining ? ledger : mismatch(ledger, kind, actualRemaining, ordinal);
}

/** Assert only at the candidate commit boundary, after rollback can discard it. */
export function assertResourceLedger(ledger) {
  const evidence = ledger.firstMismatch;
  if (evidence === null) return;
  const error = new LawViolation("resource-ledger", `${evidence.kind}: ${evidence.actor} Second Wind expected ${evidence.expectedRemaining}, observed ${evidence.actualRemaining}`);
  error.evidence = evidence;
  throw error;
}

export function openResourceLedger(binding, actualRemaining) {
  if (binding?.profile !== "level1-second-wind") throw new TypeError("Resource ledger requires an admitted Second Wind binding");
  const { actor, procedure, pool, profile } = binding;
  const ledger = Object.freeze({ actor, procedure, pool, profile,
    expectedRemaining: ALLOWANCE, acceptedUses: 0, nextOrdinal: 1, pending: null, firstMismatch: null });
  return checkBalance(ledger, actualRemaining, "opening-allowance", null);
}

/**
 * Pure scalar contract ONLY: callers must derive occurrence from real offered
 * subjects and settled/needsHoles results. This function does not establish that
 * admission, own transactions, or observe engine acceptance. A refused or replayed
 * submission supplies no new occurrence; the accepted-fold owns rollback.
 * The runtime projection must classify unmatched/unsupported profiles or roots
 * as explicit uncovered evidence BEFORE calling this scalar contract. Its
 * TypeErrors diagnose malformed scalar inputs, not product rule violations.
 *
 * occurrence: null | { kind: 'offered' | 'continuation', actor, procedure, pool,
 *                     outcome: 'pending' | 'settled', ordinal?: number }
 * Continuations name the ordinal returned by the original offered root.
 */
export function advanceResourceLedger(ledger, { actualRemaining, occurrence = null }) {
  if (occurrence === null) {
    // Own-turn starts, round changes and other actions grant no in-battle credit.
    return checkBalance(ledger, actualRemaining, "unearned-balance-change");
  }
  const { kind, outcome } = occurrence;
  if (!["offered", "continuation"].includes(kind) || !["pending", "settled"].includes(outcome)
      || occurrence.actor !== ledger.actor || occurrence.procedure !== ledger.procedure || occurrence.pool !== ledger.pool) {
    throw new TypeError("Uncovered or unidentified Second Wind occurrence");
  }
  if (kind === "offered" ? ledger.pending !== null || occurrence.ordinal !== undefined
    : ledger.pending === null || occurrence.ordinal !== ledger.pending.ordinal) {
    throw new TypeError("Second Wind root/continuation does not match the pending occurrence");
  }
  const ordinal = kind === "offered" ? ledger.nextOrdinal : ledger.pending.ordinal;
  const pending = kind === "offered" ? Object.freeze({ ordinal }) : ledger.pending;
  let next = Object.freeze({ ...ledger,
    nextOrdinal: kind === "offered" ? ordinal + 1 : ledger.nextOrdinal,
    pending: outcome === "pending" ? pending : null,
    acceptedUses: ledger.acceptedUses + (outcome === "settled" ? 1 : 0),
    expectedRemaining: ledger.expectedRemaining - (outcome === "settled" ? COST : 0) });
  if (next.expectedRemaining < 0) next = mismatch(next, "independent-allowance-exceeded", actualRemaining, ordinal);
  return checkBalance(next, actualRemaining, outcome === "settled" ? "completion-payment" : "pending-balance-change", ordinal);
}
