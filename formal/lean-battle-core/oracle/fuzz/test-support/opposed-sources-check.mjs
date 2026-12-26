import { Rejected } from "../../adapters/ts.mjs";
import { LawViolation } from "../laws.mjs";

export function acceptExpectedAttack(battle, fill, expectedMode) {
  try {
    battle.answer(fill);
  } catch (error) {
    if (!(error instanceof Rejected)) throw error;
    throw new LawViolation("advantage-cancellation", `the independently expected ${expectedMode} attack was refused: ${error.raw}`);
  }
}
