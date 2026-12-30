// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WORN_ITEM_BENEFITS BATTLE.ITEM.WORN_THROWN_DETONATION
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-armor-class-bonus
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-saving-throw-bonus
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-ability-check-bonus
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-damage-defense
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-condition-immunity
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-ability-score
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-thrown-detonation
import type { UnitId } from "@dnd/shared/game-facts";
import type {
  Ability,
  AbilityScore,
  DamageType,
  OwnedItemInstanceId,
  ReadonlyNonEmptyArray,
  ResourceCount,
} from "@dnd/shared/types";

import {
  armorClassDelta,
  type ArmorClassBonusSource,
} from "./armor-class-algebra.ts";
import type { ThrownDetonation } from "./thrown-detonation-algebra.ts";

export const WORN_ITEM_BONUSES = [1, 2] as const;
export type WornItemBonus = (typeof WORN_ITEM_BONUSES)[number];

/**
 * The conditions a worn item can make its wearer immune to. None of them gives
 * the Incapacitated condition, which ends a Wild Shape form, so whether a form
 * still wears the item never depends on the item's own Immunity.
 */
export const WORN_ITEM_IMMUNE_CONDITIONS = ["poisoned"] as const;
export type WornItemImmuneCondition =
  (typeof WORN_ITEM_IMMUNE_CONDITIONS)[number];

/** One thing a magic item does for the creature that wears it. */
export type WornItemBenefit =
  | {
      /**
       * SRD 5.2.1 magic-items.md "Cloak of Protection": "You gain a +1 bonus
       * to Armor Class and saving throws while you wear this cloak."
       */
      readonly kind: "armorClassBonus";
      readonly bonus: WornItemBonus;
      /**
       * SRD 5.2.1 magic-items.md "Bracers of Defense": "if you are wearing no
       * armor and using no Shield."
       */
      readonly requires?: "noArmorOrShield";
    }
  | {
      readonly kind: "savingThrowBonus";
      readonly bonus: WornItemBonus;
    }
  | {
      /**
       * SRD 5.2.1 magic-items.md "Stone of Good Luck (Luckstone)": "you gain a
       * +1 bonus to ability checks and saving throws." Initiative is a
       * Dexterity check, so the bonus reaches it too.
       */
      readonly kind: "abilityCheckBonus";
      readonly bonus: WornItemBonus;
    }
  | {
      /**
       * SRD 5.2.1 magic-items.md "Ring of Resistance": "You have Resistance to
       * one damage type while wearing this ring."
       */
      readonly kind: "damageResistance";
      readonly damageType: DamageType;
    }
  | {
      /**
       * SRD 5.2.1 magic-items.md "Periapt of Proof against Poison": "While you
       * wear it, you have Immunity to the Poisoned condition and Poison
       * damage."
       */
      readonly kind: "damageImmunity";
      readonly damageType: DamageType;
    }
  | {
      readonly kind: "conditionImmunity";
      readonly condition: WornItemImmuneCondition;
    }
  | {
      /**
       * SRD 5.2.1 magic-items.md "Brooch of Shielding": "you have Immunity to
       * damage from the _Magic Missile_ spell." Like the Shield spell, it names
       * the damage procedure and not the spell.
       */
      readonly kind: "repeatedDamageAllocationImmunity";
    }
  | {
      /**
       * SRD 5.2.1 magic-items.md "Amulet of Health": "Your Constitution is 19
       * while you wear this amulet. It has no effect on you if your
       * Constitution is 19 or higher without it."
       */
      readonly kind: "abilityScoreFloor";
      readonly ability: Ability;
      readonly score: AbilityScore;
    }
  | WornThrownDetonation;

/**
 * SRD 5.2.1 magic-items.md "Necklace of Fireballs": "You can take a Magic
 * action to detach a bead and throw it up to 60 feet away." `remaining` counts
 * the charges still on the item, so unlike the other benefits this one changes
 * as it is used.
 */
export type WornThrownDetonation = {
  readonly kind: "thrownDetonation";
  readonly detonation: ThrownDetonation;
  readonly remaining: ResourceCount;
};

/**
 * A magic item its owner wears, or has on their person if that is all it asks
 * for (Stone of Good Luck). Its benefits are the item's own property, kept
 * apart from what it does now.
 */
export type WornItem = {
  readonly instanceId: OwnedItemInstanceId;
  readonly unitId: UnitId;
  readonly benefits: ReadonlyNonEmptyArray<WornItemBenefit>;
  /** The item requires Attunement and its wearer lacks it. */
  readonly unattuned?: true;
};

/**
 * What a worn item does now. SRD 5.2.1 equipment.md "Attunement": "Without
 * becoming attuned to an item that requires Attunement, you gain only its
 * nonmagical benefits".
 */
function benefitsInEffect(item: WornItem): readonly WornItemBenefit[] {
  return item.unattuned === true ? [] : item.benefits;
}

/** The Armor Class bonuses a worn item gives, each naming the item. */
export function wornItemArmorClassBonuses(
  item: WornItem,
): readonly ArmorClassBonusSource[] {
  return benefitsInEffect(item).flatMap((benefit) =>
    benefit.kind === "armorClassBonus"
      ? [
          {
            kind:
              benefit.requires === undefined ? "flat" : "unarmored_no_shield",
            bonus: armorClassDelta(benefit.bonus),
            sourceUnitId: item.unitId,
            wornItemInstanceId: item.instanceId,
          },
        ]
      : [],
  );
}

/** The bonuses a worn item gives its wearer's saving throws. */
export function wornItemSavingThrowBonuses(
  item: WornItem,
): readonly WornItemBonus[] {
  return benefitsInEffect(item).flatMap((benefit) =>
    benefit.kind === "savingThrowBonus" ? [benefit.bonus] : [],
  );
}

/** The bonuses a worn item gives its wearer's ability checks. */
export function wornItemAbilityCheckBonuses(
  item: WornItem,
): readonly WornItemBonus[] {
  return benefitsInEffect(item).flatMap((benefit) =>
    benefit.kind === "abilityCheckBonus" ? [benefit.bonus] : [],
  );
}

/** The damage types a worn item gives its wearer Resistance to. */
export function wornItemDamageResistances(
  item: WornItem,
): readonly DamageType[] {
  return benefitsInEffect(item).flatMap((benefit) =>
    benefit.kind === "damageResistance" ? [benefit.damageType] : [],
  );
}

/** The damage types a worn item gives its wearer Immunity to. */
export function wornItemDamageImmunities(
  item: WornItem,
): readonly DamageType[] {
  return benefitsInEffect(item).flatMap((benefit) =>
    benefit.kind === "damageImmunity" ? [benefit.damageType] : [],
  );
}

/** The conditions a worn item gives its wearer Immunity to. */
export function wornItemConditionImmunities(
  item: WornItem,
): readonly WornItemImmuneCondition[] {
  return benefitsInEffect(item).flatMap((benefit) =>
    benefit.kind === "conditionImmunity" ? [benefit.condition] : [],
  );
}

/** Whether a worn item gives its wearer Immunity to Magic Missile's damage. */
export function wornItemNegatesRepeatedDamageAllocation(
  item: WornItem,
): boolean {
  return benefitsInEffect(item).some(
    ({ kind }) => kind === "repeatedDamageAllocationImmunity",
  );
}

/** Whether a worn item sets one of its wearer's ability scores. */
export function wornItemSetsAbilityScore(item: WornItem): boolean {
  return benefitsInEffect(item).some(
    ({ kind }) => kind === "abilityScoreFloor",
  );
}

/** The charges the item's wearer can throw, if it gives them any now. */
export function wornItemThrownDetonation(
  item: WornItem,
): WornThrownDetonation | undefined {
  return benefitsInEffect(item).find(
    (benefit): benefit is WornThrownDetonation =>
      benefit.kind === "thrownDetonation" && benefit.remaining > 0,
  );
}

/** The charges left to throw, undefined for an item that never had any. */
export function wornItemChargesLeft(item: WornItem): ResourceCount | undefined {
  return item.benefits.find(
    (benefit): benefit is WornThrownDetonation =>
      benefit.kind === "thrownDetonation",
  )?.remaining;
}

/** The item with this many charges left to throw. */
export function wornItemWithChargesLeft(
  item: WornItem,
  remaining: ResourceCount,
): WornItem {
  const withCharges = (benefit: WornItemBenefit): WornItemBenefit =>
    benefit.kind === "thrownDetonation" ? { ...benefit, remaining } : benefit;
  const [first, ...rest] = item.benefits;
  return {
    ...item,
    benefits: [withCharges(first), ...rest.map(withCharges)],
  };
}

/**
 * A creature's score in one ability with these items worn. An item sets the
 * score only when that raises it, so the highest one counts.
 */
export function abilityScoreWithWornItems<Score extends number>(
  ability: Ability,
  score: Score,
  items: readonly WornItem[],
): Score | AbilityScore {
  return items
    .flatMap(benefitsInEffect)
    .reduce<
      Score | AbilityScore
    >((highest, benefit) => (benefit.kind === "abilityScoreFloor" && benefit.ability === ability && benefit.score > highest ? benefit.score : highest), score);
}

/** A creature's own ability scores with these items worn. */
export function abilityScoresWithWornItems<Score extends number>(
  scores: Readonly<Record<Ability, Score>>,
  items: readonly WornItem[],
): Readonly<Record<Ability, Score | AbilityScore>> {
  const withItems = (ability: Ability) =>
    abilityScoreWithWornItems(ability, scores[ability], items);
  return {
    str: withItems("str"),
    dex: withItems("dex"),
    con: withItems("con"),
    int: withItems("int"),
    wis: withItems("wis"),
    cha: withItems("cha"),
  };
}
