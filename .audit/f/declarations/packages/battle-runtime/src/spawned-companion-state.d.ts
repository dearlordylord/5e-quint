import type { BattleState } from "./battle-state-execution.ts";
import type { CombatantId } from "./identity.ts";
import type { SpawnedCompanionCreatureTypeOverride } from "@dnd/shared/game-facts";
import type {
  BattleCompanionEntry,
  BattleCompanionPresentState,
  BattleCompanionState,
} from "./companion-state.ts";
export type { BattleCompanionEntry } from "./companion-state.ts";
export declare function battleCompanionEntries(
  state: BattleState,
): readonly BattleCompanionEntry[];
export declare function spawnedCompanionEntryForOwner(
  state: BattleState,
  ownerId: CombatantId,
): BattleCompanionEntry | null;
export declare function spawnedCompanionForOwner(
  state: BattleState,
  ownerId: CombatantId,
): BattleCompanionState | null;
export declare function spawnedCompanionCreatureTypeOverrideForOwner(
  state: BattleState,
  ownerId: CombatantId,
): SpawnedCompanionCreatureTypeOverride | null;
export declare function findPresentFamiliarById(
  state: BattleState,
  familiarId: CombatantId,
): {
  readonly ownerId: CombatantId;
  readonly companionId: CombatantId;
  readonly familiar: BattleCompanionPresentState;
} | null;
export declare function isPresentSpawnedCompanionCombatant(
  state: BattleState,
  familiarId: CombatantId,
): boolean;
