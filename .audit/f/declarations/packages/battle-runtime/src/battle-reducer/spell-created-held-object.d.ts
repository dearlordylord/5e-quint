import type {
  BattleCreatureState,
  BattleHand,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
export { battleCreatureWithSpellCreatedHeldObjectHandStateFromActiveEffects } from "../active-effect/lifecycle.ts";
export declare function spellCreatedHeldObjectHasFreeHand(
  state: BattleState,
  actorId: CombatantId,
): boolean;
export declare function spellCreatedHeldObjectFreeHand(
  state: BattleState,
  actorId: CombatantId,
): BattleHand | undefined;
export declare function battleCreatureWithSpellCreatedHeldObjectHand(
  combatant: BattleCreatureState,
  hand: BattleHand,
): BattleCreatureState;
