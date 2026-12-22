// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WORN_ITEM_BENEFITS
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-armor-class-bonus
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-saving-throw-bonus
import {
  wornItemSavingThrowBonuses,
  type WornItem,
} from "@dnd/shared-algebras/worn-item-algebra";
import type { ArmorClassBonusSource } from "@dnd/shared-algebras/armor-class-algebra";

import type {
  BattleCreatureState,
  BattleD20RollModifierWornItemTerm,
} from "../battle-state-execution.ts";
import {
  characterEffectiveLoadoutFromOrigin,
  heldItemBattleObjectId,
} from "./character-effective-loadout.ts";
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import { combatantActiveDruidWildShape } from "./druid-wild-shape-form-state.ts";
import type { BattleObjectCustodyQuery } from "./object-custody-queries.ts";
import { wildShapeEquipmentDispositionWearsObject } from "./wild-shape-equipment.ts";

/**
 * The magic items the creature still wears. An item that fell to the ground
 * doesn't count, and in a Wild Shape form only an item the form wears does:
 * "Equipment that merges with the form has no effect while you're in that
 * form" (SRD 5.2.1 classes.md "Wild Shape").
 */
function wornItemsInEffect(
  state: BattleObjectCustodyQuery & CombatantConditionsBattle,
  creature: BattleCreatureState,
): readonly WornItem[] {
  const { origin } = creature;
  if (origin.kind !== "character") return [];
  const { wornItems = [] } = characterEffectiveLoadoutFromOrigin(
    state,
    creature.combatantId,
    origin,
  );
  const wildShape = combatantActiveDruidWildShape(state, creature);
  return wildShape === null
    ? wornItems
    : wornItems.filter(({ instanceId }) =>
        wildShapeEquipmentDispositionWearsObject(
          wildShape.effect.equipmentDisposition,
          {
            kind: "ownedItem",
            objectId: heldItemBattleObjectId(
              origin.execution.scopeRef,
              instanceId,
            ),
          },
        ),
      );
}

/** The creature's own Armor Class bonuses that come from items it still wears. */
export function wornItemArmorClassBonusesInEffect(
  state: BattleObjectCustodyQuery & CombatantConditionsBattle,
  creature: BattleCreatureState,
): readonly ArmorClassBonusSource[] {
  const worn = wornItemsInEffect(state, creature);
  return creature.armorClass.bonuses.filter(
    (bonus) =>
      "wornItemInstanceId" in bonus &&
      worn.some(({ instanceId }) => instanceId === bonus.wornItemInstanceId),
  );
}

/** What the magic items the creature wears add to its saving throws. */
export function wornItemSavingThrowTerms(
  state: BattleObjectCustodyQuery & CombatantConditionsBattle,
  creature: BattleCreatureState,
): readonly BattleD20RollModifierWornItemTerm[] {
  return wornItemsInEffect(state, creature).flatMap((item) =>
    wornItemSavingThrowBonuses(item).map((amount) => ({
      source: "wornItem",
      sourceUnitId: item.unitId,
      delta: { kind: "fixedNumber", sign: "+", amount },
    })),
  );
}
