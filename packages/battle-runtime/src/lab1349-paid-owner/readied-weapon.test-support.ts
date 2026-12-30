import { vi } from "vitest";
import * as transactions from "../battle-runtime-transaction.ts";
import * as nativeAttacks from "../battle-reducer/opportunity-attacks.ts";
import {
  A,
  B,
  battleOf,
  huntTable,
  longsword,
  person,
  spells,
} from "../hunt-reactions-table.test-support.ts";

import { readiedWeaponDeployment } from "./readied-weapon-deployment.ts";

export function weaponTable(saved: boolean) {
  const initial = battleOf(
    false,
    person(A, 40, 30, longsword),
    person(B, 30, 30, spells(["shield"], 1)),
  );
  // Each accepted choice consumes its token. Another accepted branch needs
  // its own restored continuation, not reuse of the first branch's live pair.
  return huntTable(initial.session(), saved, false);
}

export function selected() {
  const settle = transactions.settleBattleRuntimeTransaction;
  const restore = transactions.restoreBattleRuntimeContinuation;
  let latest: transactions.BattleRuntimeTransactionResult | undefined;
  vi.spyOn(transactions, "settleBattleRuntimeTransaction").mockImplementation(
    (input) => {
      latest = settle({
        ...input,
        interruptProcedureDeployment: readiedWeaponDeployment,
      });
      return latest;
    },
  );
  vi.spyOn(transactions, "restoreBattleRuntimeContinuation").mockImplementation(
    (continuation, catalog) =>
      restore(continuation, catalog, readiedWeaponDeployment.dependencies),
  );
  vi.spyOn(nativeAttacks, "resolveOpportunityAttackCommand").mockImplementation(
    () => {
      throw new Error(
        "The selected Core attack returned to the whole native resolver.",
      );
    },
  );
  return () => latest;
}
