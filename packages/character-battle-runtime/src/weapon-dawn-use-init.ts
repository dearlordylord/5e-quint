// KERNEL-COVERAGE: runtime-owner SHEET.ITEM.WEAPON_DAWN_USE CHARACTER.BATTLE.HANDOFF.INIT_PROJECTION
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.thrown-weapon-bolt
// The uses until dawn that a character's weapons bring into Battle. The Sheet
// counts the copies that spent it, and Battle keeps it on each weapon.
import type { CharacterBattleCreatureInitWeaponAttack } from "@dnd/battle-runtime";
import {
  ownedCopiesQuantity,
  spentWeaponDawnUses,
  type CharacterBuildEquipment,
} from "@dnd/character-creation-runtime/consumer-protocol";

import type { CharacterBattleWeaponAttackInitProjection } from "./battle-character-build-projection.ts";
import {
  ownedItemIdOfWeapon,
  weaponStockKey,
} from "./owned-weapon-object-id.ts";

/**
 * The character's weapons, with the use of each copy spent or ready. Copies of
 * one weapon are alike, so the ones in hand have a use left before the others
 * do (ASSUMPTIONS.md A170).
 */
export function weaponsWithDawnUses(
  equipment: Pick<
    CharacterBuildEquipment,
    "owned" | "loadout" | "weaponDawnUses"
  >,
  weapons: CharacterBattleWeaponAttackInitProjection,
): CharacterBattleWeaponAttackInitProjection {
  const copies = new Map<string, number>();
  const withDawnUse = (
    attack: CharacterBattleCreatureInitWeaponAttack,
    objectId: string | undefined,
  ): CharacterBattleCreatureInitWeaponAttack => {
    const { magic } = attack.weapon;
    const itemId = ownedItemIdOfWeapon(equipment, objectId);
    if (magic?.kind !== "thrownBoltTemplate" || itemId === undefined)
      return attack;
    const stockKey = weaponStockKey(itemId);
    const earlier = copies.get(stockKey) ?? 0;
    copies.set(stockKey, earlier + 1);
    const ready =
      ownedCopiesQuantity(equipment.owned, itemId) -
      spentWeaponDawnUses(equipment, itemId);
    return earlier < ready
      ? attack
      : {
          ...attack,
          weapon: {
            ...attack.weapon,
            magic: { ...magic, boltState: "spentUntilDawn" },
          },
        };
  };
  const { attack, offHandAttack, otherOwnedWeapons } = weapons;
  const { weapon, offHandWeapon } = equipment.loadout;
  return {
    attack: attack && withDawnUse(attack, weapon?.itemId),
    offHandAttack:
      offHandAttack && withDawnUse(offHandAttack, offHandWeapon?.itemId),
    otherOwnedWeapons: otherOwnedWeapons.map((other) => ({
      ...other,
      attack: withDawnUse(other.attack, other.itemId),
    })),
  };
}
