import { Result } from "effect";
import { type CombatantId } from "../identity.ts";
import type {
  BattleState,
  BattleStateInitIssue,
} from "../battle-state-execution.ts";
export declare function removeCombatantsFromBattle(input: {
  readonly state: BattleState;
  readonly combatantIds: readonly CombatantId[];
}): Result.Result<BattleState, BattleStateInitIssue>;
