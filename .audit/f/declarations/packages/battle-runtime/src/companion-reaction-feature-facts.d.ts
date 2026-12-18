import type { BattleState } from "./battle-state-execution.ts";
import type { CombatantId } from "./identity.ts";
import type { SpawnedCompanionLifecycleExecutionFacts } from "./procedure-execution/spell-procedure-execution.ts";
export declare function spawnedCompanionLifecycleExecutionFactsForOwner(
  state: BattleState,
  ownerId: CombatantId,
): SpawnedCompanionLifecycleExecutionFacts | null;
export declare function combatantHasPactOfTheChainSpawnedCompanion(
  state: BattleState,
  ownerId: CombatantId,
): boolean;
