import {
  Ledger,
  type Cast,
  type Payment,
  type Result,
  spend,
  release,
  orb,
  shield,
  otherShield,
} from "./domain.ts";
import { ReactionWindow, type Reaction, spendReaction } from "./domain.ts";

export function payViaAlias(
  ledger: Ledger,
  cast: Cast,
  payment: Payment,
): Result {
  const alias = payment;
  spend(ledger, cast, alias);
  return "Done";
}

export function payTwiceViaAlias(
  ledger: Ledger,
  cast: Cast,
  payment: Payment,
): Result {
  const alias = payment;
  spend(ledger, cast, alias);
  spend(ledger, cast, payment);
  return "Done";
}

export function payOnSuccess(
  ledger: Ledger,
  cast: Cast,
  payment: Payment,
): Result {
  spend(ledger, cast, payment);
  return "Done";
}

export function skipPayment(
  ledger: Ledger,
  cast: Cast,
  payment: Payment,
): Result {
  return "Done";
}

export function retryUnchanged(
  ledger: Ledger,
  cast: Cast,
  payment: Payment,
  valid: boolean,
): Result {
  if (!valid) return "Retry";
  spend(ledger, cast, payment);
  return "Done";
}

export function retryAfterSpending(
  ledger: Ledger,
  cast: Cast,
  payment: Payment,
  valid: boolean,
): Result {
  spend(ledger, cast, payment);
  if (!valid) return "Retry";
  return "Done";
}

export function settleBranches(
  ledger: Ledger,
  cast: Cast,
  payment: Payment,
  countered: boolean,
): Result {
  if (countered) release(ledger, cast, payment);
  else spend(ledger, cast, payment);
  return "Done";
}

export function omitBranch(
  ledger: Ledger,
  cast: Cast,
  payment: Payment,
  countered: boolean,
): Result {
  if (countered) release(ledger, cast, payment);
  return "Done";
}

export function correlatedBranches(
  ledger: Ledger,
  cast: Cast,
  payment: Payment,
  countered: boolean,
): Result {
  if (countered) release(ledger, cast, payment);
  if (!countered) spend(ledger, cast, payment);
  return "Done";
}

export function containerAlias(
  ledger: Ledger,
  cast: Cast,
  payment: Payment,
): Result {
  const box = { payment };
  spend(ledger, cast, payment);
  spend(ledger, cast, box.payment);
  return "Done";
}

export function ownShield(
  ledger: Ledger,
  cast: Cast,
  payment: Payment,
): Result {
  const other = ledger.reserve(otherShield);
  spend(ledger, cast, payment);
  release(ledger, otherShield, other);
  return "Done";
}

export function otherWizardsShield(
  ledger: Ledger,
  cast: Cast,
  payment: Payment,
): Result {
  const other = ledger.reserve(otherShield);
  spend(ledger, cast, other);
  release(ledger, otherShield, payment);
  return "Done";
}

export function currentReservation(ledger: Ledger): Result {
  const earlier = ledger.reserve(orb);
  release(ledger, orb, earlier);
  const payment = ledger.reserve(shield);
  return ledger.run(shield, payment, () =>
    payOnSuccess(ledger, shield, payment),
  );
}

export function oldOrbReservation(ledger: Ledger): Result {
  const earlier = ledger.reserve(orb);
  release(ledger, orb, earlier);
  const payment = ledger.reserve(shield);
  return ledger.run(shield, payment, () =>
    payOnSuccess(ledger, shield, earlier),
  );
}

export function oneReaction(
  window: ReactionWindow,
  reaction: Reaction,
): Result {
  const alias = reaction;
  spendReaction(window, alias);
  return "Done";
}

export function twoReactions(
  window: ReactionWindow,
  reaction: Reaction,
): Result {
  const alias = reaction;
  spendReaction(window, alias);
  spendReaction(window, reaction);
  return "Done";
}
