// KERNEL-COVERAGE: runtime-owner SHEET.ITEM.WEAPON_DAWN_USE CHARACTER.BATTLE.HANDOFF.SETTLEMENT
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.thrown-weapon-bolt
// The uses until dawn that a battle spent, settled on the Character Sheet. SRD
// 5.2.1 magic-items.md "Javelin of Lightning": "This property can't be used
// again until the next dawn."
import {
  characterBoundWeaponAttacks,
  type CharacterBattleCreatureState,
} from "@dnd/battle-runtime";
import {
  equipmentWithSpentWeaponDawnUses,
  spentWeaponDawnUses,
  type CharacterBuildEquipment,
  type CharacterEquipmentItemId,
} from "@dnd/character-creation-runtime/consumer-protocol";
import {
  characterSheetWithEquipment,
  type CharacterSheet,
} from "@dnd/character-sheet-runtime";
import { Result } from "effect";

import type { BattleSheetHistory } from "./battle-creature-init.ts";
import {
  characterSheetBattleHandoffIssue,
  type CharacterSheetBattleHandoffIssue,
} from "./battle-handoff-issue.ts";
import {
  ownedItemIdOfWeapon,
  weaponStockKey,
} from "./owned-weapon-object-id.ts";

type SpentCopies = {
  readonly itemId: CharacterEquipmentItemId;
  readonly spent: number;
};

/** How many copies of each weapon have spent their use, or null if one isn't owned. */
function copiesSpentInBattle(
  equipment: Pick<CharacterBuildEquipment, "owned">,
  combatant: CharacterBattleCreatureState,
): readonly SpentCopies[] | null {
  const spentByStock = new Map<string, SpentCopies>();
  for (const { weapon, weaponObjectId } of characterBoundWeaponAttacks(
    combatant,
  )) {
    if (weapon.magic?.kind !== "thrownBoltTemplate") continue;
    const itemId = ownedItemIdOfWeapon(equipment, weaponObjectId);
    if (itemId === undefined) return null;
    const stockKey = weaponStockKey(itemId);
    const spent = weapon.magic.boltState === "spentUntilDawn" ? 1 : 0;
    spentByStock.set(stockKey, {
      itemId,
      spent: spent + (spentByStock.get(stockKey)?.spent ?? 0),
    });
  }
  return [...spentByStock.values()];
}

/**
 * The sheet once the battle's bolts are spent on it. No dawn comes during a
 * battle, so it can't give back a use the sheet had spent.
 */
export function settleWeaponDawnUsesFromBattle<
  History extends BattleSheetHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly combatant: CharacterBattleCreatureState;
}): Result.Result<CharacterSheet<History>, CharacterSheetBattleHandoffIssue> {
  const { equipment } = input.sheet.build;
  const settled = copiesSpentInBattle(equipment, input.combatant);
  return settled === null ||
    settled.some(
      ({ itemId, spent }) => spent < spentWeaponDawnUses(equipment, itemId),
    )
    ? weaponDawnUseMismatch()
    : Result.succeed(
        characterSheetWithEquipment(
          input.sheet,
          settled.reduce(
            (updated, { itemId, spent }) =>
              equipmentWithSpentWeaponDawnUses(updated, itemId, spent),
            equipment,
          ),
        ),
      );
}

function weaponDawnUseMismatch(): Result.Result<
  never,
  CharacterSheetBattleHandoffIssue
> {
  return characterSheetBattleHandoffIssue(
    { handoffReason: "validation", check: "weaponDawnUseMismatch" },
    "Battle weapons do not match the uses until dawn on the Character Sheet.",
  );
}
