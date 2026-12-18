import type { BattleState } from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
export declare function ongoingFeatureEnemyRelationshipDecisionRequired(
  state: BattleState,
  actorId: CombatantId,
  trigger: "attackRollAgainstEnemy" | "enemySavingThrow",
): boolean;
