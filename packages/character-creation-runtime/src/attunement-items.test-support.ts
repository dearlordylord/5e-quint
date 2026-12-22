import { unitId } from "@dnd/shared/game-facts";
import { PositiveInteger } from "@dnd/shared/types";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type {
  MagicItemAttunement,
  UnitRecord,
} from "@dnd/surface/surface/types";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import { Option, Result } from "effect";

import weaponTemplateInput from "../../surface/content/magic_item_weapon_1_2_or_3.json";
import {
  characterEquipmentItemId,
  characterEquipmentItemUnitId,
  characterEquipmentMagicVariantId,
  type CharacterEquipmentItemId,
} from "./types.ts";

/** The catalog with these Units added to it, or put in place of its own. */
export function unitCatalogWith(
  unitLibrary: UnitCatalog,
  added: readonly UnitRecord[],
): UnitCatalog {
  const find = (id: string) => added.find((unit) => unit.id === id);
  return {
    getUnit: (id) =>
      Option.orElse(Option.fromNullishOr(find(id)), () =>
        unitLibrary.getUnit(id),
      ),
    listUnits: () => [
      ...unitLibrary.listUnits().filter((unit) => find(unit.id) === undefined),
      ...added,
    ],
    requireUnit: (id) => find(id) ?? unitLibrary.requireUnit(id),
  };
}

/** A +1 weapon template that asks for this Attunement; its only variant shares its id. */
export function plusOneWeaponTemplate(
  id: string,
  attunement: MagicItemAttunement,
): UnitRecord {
  const [plusOne] = weaponTemplateInput.variants;
  return decodeUnitRecordSync({
    ...weaponTemplateInput,
    id,
    name: id,
    variants: [{ ...plusOne, id, magic: { ...plusOne?.magic, attunement } }],
  });
}

export function weaponItemId(
  baseUnitId: string,
  variantId?: string,
): CharacterEquipmentItemId<"main"> {
  return equipmentItemId("main", baseUnitId, variantId);
}

export function offHandWeaponItemId(
  baseUnitId: string,
  variantId?: string,
): CharacterEquipmentItemId<"off"> {
  return equipmentItemId("off", baseUnitId, variantId);
}

function equipmentItemId<const Slot extends "main" | "off">(
  slot: Slot,
  baseUnitId: string,
  variantId: string | undefined,
): CharacterEquipmentItemId<Slot> {
  return characterEquipmentItemId({
    slot,
    unitId: Result.getOrThrow(characterEquipmentItemUnitId(unitId(baseUnitId))),
    ...(variantId === undefined
      ? {}
      : {
          magicVariantId: Result.getOrThrow(
            characterEquipmentMagicVariantId(variantId),
          ),
        }),
  });
}

export function ownedWeapon(itemId: CharacterEquipmentItemId, quantity = 1) {
  return {
    kind: "catalogItem",
    itemId,
    quantity: PositiveInteger(quantity),
  } as const;
}

export function attunedWeapon(itemId: CharacterEquipmentItemId) {
  return { kind: "catalogItem", itemId } as const;
}
