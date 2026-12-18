import type {
  BattleCreatureState,
  BattleExecutableSpellInvocation,
  BattleResolutionResult,
  BattleState,
} from "../../battle-state-execution.ts";
import type { CombatantId } from "../../identity.ts";
type AfterHitSaveGatedConditionExecution = Extract<
  BattleExecutableSpellInvocation,
  {
    readonly procedure: "afterHitSaveGatedCondition";
  }
>;
/**
 * Ensnaring Strike cast at the hit whose order took it, once the Reaction
 * window on its casting closed without countering it and the target made its
 * save: its Bonus Action and spell slot are spent, and on a failed save its
 * Concentration starts and the target has its condition until the spell ends.
 */
export declare function castAfterHitSaveGatedCondition(input: {
  readonly input: {
    readonly state: BattleState;
    readonly casterId: CombatantId;
    readonly target: BattleCreatureState;
    readonly savingThrowSucceeded: boolean;
  };
  readonly invocation: AfterHitSaveGatedConditionExecution;
}): Extract<
  BattleResolutionResult,
  {
    readonly tag: "resolved" | "invalid";
  }
>;
export {};
