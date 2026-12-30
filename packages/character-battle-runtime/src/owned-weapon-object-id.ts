// The battle object ids of a character's weapons, and the owned item each one is
// a copy of. Copies of one weapon share a stock, whichever hand names them.
import {
  battleObjectId,
  type BattleObjectId,
} from "@dnd/battle-runtime/consumer-protocol";
import {
  characterEquipmentItemSourceFromId,
  characterEquipmentItemStockKey,
  parseCharacterEquipmentItemId,
  type CharacterBuildEquipment,
  type CharacterEquipmentItemId,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { Result } from "effect";

const COPY_SEPARATOR = "#";

/** An item's first copy carries the item's own id, and later ones a number. */
export function ownedWeaponCopyObjectId(
  itemId: CharacterEquipmentItemId,
  copy: number,
): BattleObjectId {
  return battleObjectId(
    copy === 1 ? itemId : `${itemId}${COPY_SEPARATOR}${copy}`,
  );
}

export function weaponStockKey(itemId: CharacterEquipmentItemId): string {
  return characterEquipmentItemStockKey(
    characterEquipmentItemSourceFromId(itemId),
  );
}

/**
 * The owned item that a battle weapon is a copy of. A weapon in the off hand
 * can be a copy of an item owned under its main-hand id.
 */
export function ownedItemIdOfWeapon(
  { owned }: Pick<CharacterBuildEquipment, "owned">,
  objectId: string | undefined,
): CharacterEquipmentItemId | undefined {
  const [itemText = ""] = (objectId ?? "").split(COPY_SEPARATOR);
  const source = parseCharacterEquipmentItemId(itemText);
  if (Result.isFailure(source)) return undefined;
  const stockKey = characterEquipmentItemStockKey(source.success);
  return owned.flatMap((item) =>
    (item.kind === "catalogItem" || item.kind === "authoredCatalogItem") &&
    weaponStockKey(item.itemId) === stockKey
      ? [item.itemId]
      : [],
  )[0];
}
