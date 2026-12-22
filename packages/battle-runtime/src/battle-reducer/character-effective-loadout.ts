// KERNEL-COVERAGE: runtime-owner BATTLE.ACTION.OBJECT_INTERACTION_COST
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import type { CharacterBattleLoadoutRef } from "../character-creature-execution-facts.ts";
import type {
  BattleCreatureState,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import {
  battleObjectId,
  type BattleObjectId,
  type BattleCharacterExecutionScopeRef,
  type CombatantId,
} from "../identity.ts";
import type { HeldOwnedItem } from "@dnd/shared/types";
import { combatantActiveDruidWildShape } from "./druid-wild-shape-form-state.ts";
import {
  battleObjectIsOnGround,
  type BattleObjectCustodyQuery,
} from "./object-custody-queries.ts";

/** The Battle object of an owned item instance, whether it is held or worn. */
export function heldItemBattleObjectId(
  scopeRef: BattleCharacterExecutionScopeRef,
  instanceId: HeldOwnedItem["instanceId"],
): BattleObjectId {
  return battleObjectId(
    JSON.stringify({ kind: "heldOwnedItem", scopeRef, instanceId }),
  );
}

function carriedOwnedItem(
  state: BattleObjectCustodyQuery,
  actorId: CombatantId,
  origin: CharacterBattleCreatureState["origin"],
): Pick<CharacterBattleLoadoutRef, "heldItem"> {
  const item = origin.selectedLoadout.heldItem;
  if (
    item === undefined ||
    origin.heldItemChargePool?.disposition.kind === "destroyed" ||
    origin.heldConsumableHealing?.disposition.kind === "consumed"
  )
    return {};
  const objectId = heldItemBattleObjectId(
    origin.execution.scopeRef,
    item.instanceId,
  );
  return battleObjectIsOnGround(state, actorId, objectId)
    ? {}
    : { heldItem: item };
}

export function effectiveHeldOwnedItem(
  state: BattleObjectCustodyQuery & CombatantConditionsBattle,
  actor: BattleCreatureState,
): HeldOwnedItem | undefined {
  if (
    actor.origin.kind !== "character" ||
    combatantActiveDruidWildShape(state, actor) !== null
  )
    return undefined;
  return carriedOwnedItem(state, actor.combatantId, actor.origin).heldItem;
}

export function characterEffectiveLoadout(
  state: BattleObjectCustodyQuery & CombatantConditionsBattle,
  actor: CharacterBattleCreatureState,
): CharacterBattleLoadoutRef {
  const loadout = characterEffectiveLoadoutFromOrigin(
    state,
    actor.combatantId,
    actor.origin,
  );
  if (
    loadout.heldItem === undefined ||
    combatantActiveDruidWildShape(state, actor) === null
  )
    return loadout;
  const { heldItem: _heldItem, ...shifted } = loadout;
  return shifted;
}

export function characterEffectiveLoadoutFromOrigin(
  state: BattleObjectCustodyQuery,
  actorId: CombatantId,
  origin: CharacterBattleCreatureState["origin"],
): CharacterBattleLoadoutRef {
  const selected = origin.selectedLoadout;
  return {
    ...carriedOwnedItem(state, actorId, origin),
    ...(selected.armor === undefined ||
    battleObjectIsOnGround(state, actorId, selected.armor.itemId)
      ? {}
      : { armor: selected.armor }),
    ...(selected.shield === undefined ||
    battleObjectIsOnGround(state, actorId, selected.shield.itemId)
      ? {}
      : { shield: selected.shield }),
    ...(selected.weapon === undefined ||
    !loadoutWeaponIsHeld(state, actorId, selected.weapon.itemId)
      ? {}
      : { weapon: selected.weapon }),
    ...(selected.offHandWeapon === undefined ||
    !loadoutWeaponIsHeld(state, actorId, selected.offHandWeapon.itemId)
      ? {}
      : { offHandWeapon: selected.offHandWeapon }),
    ...wornItemsOffGround(state, actorId, origin),
  };
}

function wornItemsOffGround(
  state: BattleObjectCustodyQuery,
  actorId: CombatantId,
  origin: CharacterBattleCreatureState["origin"],
): Pick<CharacterBattleLoadoutRef, "wornItems"> {
  const [first, ...rest] = (origin.selectedLoadout.wornItems ?? []).filter(
    ({ instanceId }) =>
      !battleObjectIsOnGround(
        state,
        actorId,
        heldItemBattleObjectId(origin.execution.scopeRef, instanceId),
      ),
  );
  return first === undefined ? {} : { wornItems: [first, ...rest] };
}

/** Whether the character has sheathed or stowed this loadout weapon. */
export function loadoutWeaponIsStowed(
  state: BattleObjectCustodyQuery,
  actorId: CombatantId,
  objectId: BattleObjectId,
): boolean {
  return state.objectCustody.get(actorId)?.get(objectId)?.kind === "stowed";
}

/**
 * Whether a loadout weapon is still in its owner's hand: neither stowed nor
 * on the ground.
 */
export function loadoutWeaponIsHeld(
  state: BattleObjectCustodyQuery,
  actorId: CombatantId,
  objectId: BattleObjectId,
): boolean {
  return state.objectCustody.get(actorId)?.has(objectId) !== true;
}
