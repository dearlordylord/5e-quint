import type { BattleRuntimeResolutionResult } from "@dnd/battle-runtime/consumer-protocol";

import {
  scenarioSessionAfterRejectedMovement,
  scenarioSessionWithBattleResult,
  type ScenarioSession,
} from "./scenario-session.ts";

export function checkScenarioBattleResultAdmission(
  session: ScenarioSession,
  result: BattleRuntimeResolutionResult,
  invalid: Extract<BattleRuntimeResolutionResult, { readonly tag: "invalid" }>,
) {
  const updated = scenarioSessionWithBattleResult(session, result);
  scenarioSessionAfterRejectedMovement(session, invalid);

  // @ts-expect-error Extracting the session loses the resolved effect payload.
  scenarioSessionWithBattleResult(session, result.session);
  // @ts-expect-error Separate optional effect arguments can omit resolved facts.
  scenarioSessionWithBattleResult(session, result.session, [], []);
  // @ts-expect-error A native result cannot be paired with effect overrides.
  scenarioSessionWithBattleResult(session, result, [], []);
  // @ts-expect-error Only an invalid result can cancel a pending movement.
  scenarioSessionAfterRejectedMovement(session, result);

  return updated;
}
