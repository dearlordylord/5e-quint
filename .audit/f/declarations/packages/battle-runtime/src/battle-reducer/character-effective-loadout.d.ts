import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import type { CharacterBattleLoadoutRef } from "../character-creature-execution-facts.ts";
import type {
  BattleCreatureState,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import {
  type BattleObjectId,
  type BattleCharacterExecutionScopeRef,
  type CombatantId,
} from "../identity.ts";
import type { HeldOwnedItem } from "@dnd/shared/types";
import { type BattleObjectCustodyQuery } from "./object-custody-queries.ts";
export declare function heldItemBattleObjectId(
  scopeRef: BattleCharacterExecutionScopeRef,
  instanceId: HeldOwnedItem["instanceId"],
): BattleObjectId;
export declare function effectiveHeldOwnedItem(
  state: BattleObjectCustodyQuery & CombatantConditionsBattle,
  actor: BattleCreatureState,
): HeldOwnedItem | undefined;
export declare function characterEffectiveLoadout(
  state: BattleObjectCustodyQuery & CombatantConditionsBattle,
  actor: CharacterBattleCreatureState,
): CharacterBattleLoadoutRef;
export declare function characterEffectiveLoadoutFromOrigin(
  state: BattleObjectCustodyQuery,
  actorId: CombatantId,
  origin: CharacterBattleCreatureState["origin"],
): CharacterBattleLoadoutRef;
/** Whether the character has sheathed or stowed this loadout weapon. */
export declare function loadoutWeaponIsStowed(
  state: BattleObjectCustodyQuery,
  actorId: CombatantId,
  objectId: BattleObjectId,
): boolean;
/**
 * Whether a loadout weapon is still in its owner's hand: neither stowed nor
 * on the ground.
 */
export declare function loadoutWeaponIsHeld(
  state: BattleObjectCustodyQuery,
  actorId: CombatantId,
  objectId: BattleObjectId,
): boolean;
