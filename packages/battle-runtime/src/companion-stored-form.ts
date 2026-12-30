import { trueFormOrigin } from "./active-effect/assumed-form.ts";
import type { BattleState } from "./battle-state-execution.ts";
import type {
  BattleCompanionPresentState,
  BattleCompanionStoredForm,
} from "./companion-state.ts";
import type { CombatantId } from "./identity.ts";

export function retainedStoredFormForPresentCompanion(input: {
  readonly state: BattleState;
  readonly companionId: CombatantId;
  readonly companion: BattleCompanionPresentState;
}): BattleCompanionStoredForm | string {
  const combatant = input.state.combatants.get(input.companionId);
  const origin =
    combatant === undefined ? undefined : trueFormOrigin(combatant);
  if (origin?.kind !== "statBlock") {
    return "Present companion Stat Block combatant is missing.";
  }
  return {
    formAccess: input.companion.formAccess,
    resolvedStatBlockId: origin.statBlockId,
  };
}
