import { Rejected } from "../../adapters/ts.mjs";
import { LawViolation } from "../laws.mjs";

// The caller derives the expected shape from accepted actions and the SRD,
// rather than asking the engine which shape to submit.
export function acceptExpectedAttack(battle, fill, expectedMode) {
  try {
    battle.answer(fill);
  } catch (error) {
    if (!(error instanceof Rejected)) throw error;
    throw new LawViolation("advantage-cancellation", `the independently expected ${expectedMode} attack was refused: ${error.raw}`);
  }
}
