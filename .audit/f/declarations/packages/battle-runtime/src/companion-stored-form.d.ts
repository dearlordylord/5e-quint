import type { BattleState } from "./battle-state-execution.ts";
import type {
  BattleCompanionPresentState,
  BattleCompanionStoredForm,
} from "./companion-state.ts";
import type { CombatantId } from "./identity.ts";
export declare function retainedStoredFormForPresentCompanion(input: {
  readonly state: BattleState;
  readonly companionId: CombatantId;
  readonly companion: BattleCompanionPresentState;
}): BattleCompanionStoredForm | string;
