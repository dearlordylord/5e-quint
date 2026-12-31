import { Hit, Ledger, ReactionWindow, orb, shield } from "./domain.ts";
import * as p from "./payment.ts";
import * as l from "./lifetime.ts";

type Outcome = Readonly<{ value: string; expected: string }>;

export function controls(): Record<string, Outcome> {
  const results: Record<string, Outcome> = {};

  function scenario(run: () => string, expected: string): Outcome {
    try {
      return { value: run(), expected };
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      return { value: error.message, expected };
    }
  }

  function payment(
    name: string,
    body: typeof p.payViaAlias,
    expected: string,
    cast = orb,
  ) {
    const ledger = new Ledger();
    const handle = ledger.reserve(cast);
    results[name] = scenario(
      () =>
        ledger.run(cast, handle, () => body(ledger, cast, handle)) +
        "/" +
        ledger.spent,
      expected,
    );
  }

  payment("payViaAlias", p.payViaAlias, "Done/1");
  payment(
    "payTwiceViaAlias",
    p.payTwiceViaAlias,
    "wrong or closed reservation",
  );
  payment("payOnSuccess", p.payOnSuccess, "Done/1");
  payment("skipPayment", p.skipPayment, "unsettled payment");
  const retryLedger = new Ledger();
  const retryHandle = retryLedger.reserve(orb);
  results.retryUnchanged = scenario(() => {
    const first = retryLedger.run(orb, retryHandle, () =>
      p.retryUnchanged(retryLedger, orb, retryHandle, false),
    );
    if (first !== "Retry" || retryLedger.spent !== 0)
      throw new Error("unexpected first attempt");
    const second = retryLedger.run(orb, retryHandle, () =>
      p.retryUnchanged(retryLedger, orb, retryHandle, true),
    );
    return first + " -> " + second + "/" + retryLedger.spent;
  }, "Retry -> Done/1");
  payment(
    "retryAfterSpending",
    (ledger, cast, handle) => {
      return p.retryAfterSpending(ledger, cast, handle, false);
    },
    "Retry changed payment",
  );
  payment(
    "settleBranches",
    (ledger, cast, handle) => {
      return p.settleBranches(ledger, cast, handle, true);
    },
    "Done/0",
  );
  payment(
    "settleBranches#spend",
    (ledger, cast, handle) => {
      return p.settleBranches(ledger, cast, handle, false);
    },
    "Done/1",
  );
  payment(
    "omitBranch",
    (ledger, cast, handle) => {
      return p.omitBranch(ledger, cast, handle, false);
    },
    "unsettled payment",
  );
  payment(
    "correlatedBranches",
    (ledger, cast, handle) => {
      return p.correlatedBranches(ledger, cast, handle, false);
    },
    "Done/1",
  );
  payment(
    "correlatedBranches#release",
    (ledger, cast, handle) => {
      return p.correlatedBranches(ledger, cast, handle, true);
    },
    "Done/0",
  );
  payment("containerAlias", p.containerAlias, "wrong or closed reservation");
  payment("ownShield", p.ownShield, "Done/1", shield);
  payment(
    "otherWizardsShield",
    p.otherWizardsShield,
    "wrong or closed reservation",
    shield,
  );

  for (const [name, expected] of [
    ["currentReservation", "Done/1"],
    ["oldOrbReservation", "wrong or closed reservation"],
  ] as const) {
    const ledger = new Ledger();
    results[name] = scenario(
      () => p[name](ledger) + "/" + ledger.spent,
      expected,
    );
  }

  for (const [name, expected] of [
    ["oneReaction", "Done/true"],
    ["twoReactions", "wrong or used Reaction"],
  ] as const) {
    const window = new ReactionWindow();
    results[name] = scenario(
      () =>
        window.run(window.offered, () => p[name](window, window.offered)) +
        "/" +
        window.used,
      expected,
    );
  }

  for (const [name, expected] of [
    ["synchronous", "24"],
    ["deferred", "expired AC view"],
    ["otherSynchronousHelper", "24"],
    ["indirectDeferred", "expired AC view"],
    ["readAfterShield", "30"],
    ["readBeforeShield", "24"],
    ["copyBeforeShield", "24"],
    ["archiveHistory", "30/16@14"],
    ["historyAsCurrent", "24/16@14"],
  ] as const) {
    const hit = new Hit();
    const history: string[] = [];
    results[name] = scenario(() => {
      l[name](hit, 16, (roll, ac) => history.push(roll + "@" + ac));
      hit.flush();
      return [hit.hp, ...history].join("/");
    }, expected);
  }
  return results;
}
