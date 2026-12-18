import type {
  BattleCreatureState,
  BattleState,
  BattleTurnResources,
} from "../battle-state-execution.ts";
import { type BoundSaveGatedTurnConstraintBundleEffect } from "./spell-modifier-binding.ts";
export type SaveGatedTurnConstraintBundleEffect =
  BoundSaveGatedTurnConstraintBundleEffect;
export declare function saveGatedTurnConstraintBundleEffects(
  state: BattleState,
  combatant: BattleCreatureState | undefined,
): readonly SaveGatedTurnConstraintBundleEffect[];
export declare function combatantHasSaveGatedTurnConstraintBundle(
  state: BattleState,
  combatant: BattleCreatureState | undefined,
): boolean;
export declare function combatantHasSaveGatedTurnConstraintAttackCap(
  state: BattleState,
  combatant: BattleCreatureState | undefined,
): boolean;
export declare function saveGatedTurnConstraintActionOrBonusActionTurnResources(
  state: BattleState,
  resources: BattleTurnResources,
  actor: BattleCreatureState | undefined,
): BattleTurnResources;
export declare function battleStateWithReconciledCurrentActorTurnConstraint(
  state: BattleState,
): BattleState;
