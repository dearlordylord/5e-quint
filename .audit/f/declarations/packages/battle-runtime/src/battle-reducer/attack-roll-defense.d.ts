import type { BattleState } from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
export declare function attackRollDefenseGrantsDisadvantage(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly defenderId: CombatantId;
  readonly opportunityAttack: boolean;
}): boolean;
export type AttackRollDefenseTurnEffect = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly defenderId: CombatantId;
  readonly attackerId: CombatantId;
};
export declare function recordAttackRollDefenseHit(
  state: BattleState,
  attackerId: CombatantId,
  defenderId: CombatantId,
  hit: boolean,
): BattleState;
