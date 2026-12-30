// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WORN_ITEM_BENEFITS
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-armor-class-bonus
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-saving-throw-bonus
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-ability-check-bonus
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-damage-defense
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-condition-immunity
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-ability-score
import type { Ability, DamageType } from "@dnd/shared/types";
import {
  abilityScoreWithWornItems,
  wornItemAbilityCheckBonuses,
  wornItemConditionImmunities,
  wornItemDamageImmunities,
  wornItemDamageResistances,
  wornItemNegatesRepeatedDamageAllocation,
  wornItemSavingThrowBonuses,
  wornItemSetsAbilityScore,
  type WornItem,
  type WornItemBonus,
  type WornItemImmuneCondition,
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
import { wildShapeEquipmentDispositionWearsObject } from "./wild-shape-equipment.ts";

/**
 * The magic items the creature still wears. An item that fell to the ground
 * doesn't count, and in a Wild Shape form only an item the form wears does:
 * "Equipment that merges with the form has no effect while you're in that
 * form" (SRD 5.2.1 classes.md "Wild Shape").
 */
export function wornItemsInEffect(
  state: CombatantConditionsBattle,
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

/**
 * What `read` finds in the magic items the creature still wears. Conditions,
 * damage and saves ask this for every creature, so when no item in its loadout
 * gives such a benefit, which ones it still wears isn't worked out.
 */
function wornItemBenefitsInEffect<Benefit>(
  state: CombatantConditionsBattle,
  creature: BattleCreatureState,
  read: (item: WornItem) => readonly Benefit[],
): readonly Benefit[] {
  const { origin } = creature;
  const gives = (item: WornItem) => read(item).length > 0;
  return origin.kind === "character" &&
    origin.selectedLoadout.wornItems?.some(gives) === true
    ? wornItemsInEffect(state, creature).flatMap(read)
    : [];
}

/** The creature's own Armor Class bonuses that come from items it still wears. */
export function wornItemArmorClassBonusesInEffect(
  state: CombatantConditionsBattle,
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
  state: CombatantConditionsBattle,
  creature: BattleCreatureState,
): readonly BattleD20RollModifierWornItemTerm[] {
  return wornItemBenefitsInEffect(state, creature, (item) =>
    wornItemRollModifierTerms(item, wornItemSavingThrowBonuses(item)),
  );
}

/** What the magic items the creature wears add to its ability checks. */
export function wornItemAbilityCheckTerms(
  state: CombatantConditionsBattle,
  creature: BattleCreatureState,
): readonly BattleD20RollModifierWornItemTerm[] {
  return wornItemBenefitsInEffect(state, creature, (item) =>
    wornItemRollModifierTerms(item, wornItemAbilityCheckBonuses(item)),
  );
}

function wornItemRollModifierTerms(
  item: WornItem,
  bonuses: readonly WornItemBonus[],
): readonly BattleD20RollModifierWornItemTerm[] {
  return bonuses.map((amount) => ({
    source: "wornItem",
    sourceUnitId: item.unitId,
    delta: { kind: "fixedNumber", sign: "+", amount },
  }));
}

/** Whether a magic item the creature wears gives it Resistance to the damage. */
export function wornItemsResistDamageType(
  state: CombatantConditionsBattle,
  creature: BattleCreatureState,
  damageType: DamageType,
): boolean {
  return wornItemBenefitsInEffect(
    state,
    creature,
    wornItemDamageResistances,
  ).includes(damageType);
}

/** Whether a magic item the creature wears gives it Immunity to the damage. */
export function wornItemsPreventDamageType(
  state: CombatantConditionsBattle,
  creature: BattleCreatureState,
  damageType: DamageType,
): boolean {
  return wornItemBenefitsInEffect(
    state,
    creature,
    wornItemDamageImmunities,
  ).includes(damageType);
}

/** The conditions the magic items the creature wears make it immune to. */
export function wornItemConditionImmunitiesInEffect(
  state: CombatantConditionsBattle,
  creature: BattleCreatureState,
): readonly WornItemImmuneCondition[] {
  return wornItemBenefitsInEffect(state, creature, wornItemConditionImmunities);
}

/** Whether a worn magic item negates the damage of an allocated damage spell. */
export function wornItemsNegateRepeatedDamageAllocation(
  state: CombatantConditionsBattle,
  creature: BattleCreatureState,
): boolean {
  return wornItemsInEffect(state, creature).some(
    wornItemNegatesRepeatedDamageAllocation,
  );
}

/**
 * A creature's score in one ability with the magic items it wears now. `score`
 * is its own, or its Wild Shape form's.
 */
export function abilityScoreWithWornItemsInEffect(
  state: CombatantConditionsBattle,
  creature: BattleCreatureState,
  ability: Ability,
  score: number,
): number {
  const { origin } = creature;
  return origin.kind === "character" &&
    origin.selectedLoadout.wornItems?.some(wornItemSetsAbilityScore) === true
    ? abilityScoreWithWornItems(
        ability,
        score,
        wornItemsInEffect(state, creature),
      )
    : score;
}
