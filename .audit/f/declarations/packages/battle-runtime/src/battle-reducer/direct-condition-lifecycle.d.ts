import type {
  BattleExecutableSpellInvocation,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
type DirectConditionSpellInvocation = Extract<
  BattleExecutableSpellInvocation,
  {
    readonly procedure: "directCondition";
  }
>;
export declare function applyDirectConditionSpellEffects(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  invocation: DirectConditionSpellInvocation,
): BattleState;
export declare function battleStateAfterDirectConditionTargetActionEarlyEndForActor(
  state: BattleState,
  actorId: CombatantId,
): BattleState;
export {};
