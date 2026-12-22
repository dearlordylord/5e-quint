// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.ARMOR_MAGIC_TEMPLATE
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.armor-class-bonus-template
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.armor-burden-relief-template
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.critical-hit-suppression-template
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.initiative-perception-advantage-template
import type { UnitId } from "@dnd/shared/game-facts";

/**
 * The magic a worn suit of armor or a held Shield carries: the item's own
 * property, kept apart from what it does now. Each function below says what
 * magic in effect does; the caller passes undefined for an item that isn't
 * magic, isn't worn, or whose magic is suppressed. An item that requires
 * Attunement its holder lacks is magic that does nothing.
 */
export const MAGIC_ARMOR_CLASS_BONUSES = [1, 2, 3] as const;

type MagicTemplateVariantRef = {
  readonly templateUnitId: UnitId;
  readonly variantId: string;
};

/**
 * SRD 5.2.1 magic-items.md "Armor, +1, +2, or +3": "You have a bonus to Armor
 * Class while wearing this armor", and "Shield, +1, +2, or +3": "While holding
 * this Shield, you have a bonus to Armor Class".
 */
export type ArmorClassBonusTemplateMagic = MagicTemplateVariantRef & {
  readonly kind: "bonusTemplate";
  readonly bonus: (typeof MAGIC_ARMOR_CLASS_BONUSES)[number];
};

/**
 * SRD 5.2.1 magic-items.md "Mithral Armor": "If the armor normally imposes
 * Disadvantage on Dexterity (Stealth) checks or has a Strength requirement,
 * the mithral version of the armor doesn't."
 */
export type ArmorBurdenReliefTemplateMagic = MagicTemplateVariantRef & {
  readonly kind: "burdenReliefTemplate";
};

/**
 * SRD 5.2.1 magic-items.md "Adamantine Armor": "While you're wearing it, any
 * Critical Hit against you becomes a normal hit."
 */
export type CriticalHitSuppressionTemplateMagic = MagicTemplateVariantRef & {
  readonly kind: "criticalHitSuppressionTemplate";
};

/**
 * SRD 5.2.1 magic-items.md "Sentinel Shield": "While holding this Shield, you
 * have Advantage on Initiative rolls and Wisdom (Perception) checks."
 */
export type InitiativePerceptionAdvantageTemplateMagic =
  MagicTemplateVariantRef & {
    readonly kind: "initiativePerceptionAdvantageTemplate";
  };

/**
 * SRD 5.2.1 equipment.md "Attunement": "Without becoming attuned to an item
 * that requires Attunement, you gain only its nonmagical benefits". The item is
 * still magic, so it keeps its variant, but none of its magic has an effect.
 */
export type UnattunedTemplateMagic = MagicTemplateVariantRef & {
  readonly kind: "unattunedTemplate";
};

/** The magic a suit of armor carries. */
export type ArmorMagic =
  | ArmorClassBonusTemplateMagic
  | ArmorBurdenReliefTemplateMagic
  | CriticalHitSuppressionTemplateMagic
  | UnattunedTemplateMagic;

/** The magic a Shield carries. */
export type HeldArmorMagic =
  | ArmorClassBonusTemplateMagic
  | InitiativePerceptionAdvantageTemplateMagic
  | UnattunedTemplateMagic;

/** Whether the armor's Strength requirement and Stealth Disadvantage apply. */
export function armorBurdensApply(
  magicInEffect: ArmorMagic | undefined,
): boolean {
  return magicInEffect?.kind !== "burdenReliefTemplate";
}

/** Whether a Critical Hit on the armor's wearer stays one. */
export function criticalHitsOnWearerApply(
  magicInEffect: ArmorMagic | undefined,
): boolean {
  return magicInEffect?.kind !== "criticalHitSuppressionTemplate";
}

/**
 * Whether the Shield gives its holder Advantage on Initiative rolls and Wisdom
 * (Perception) checks. Unlike a Shield's bonus to Armor Class, that asks for no
 * training with Shields.
 */
export function givesInitiativeAndPerceptionAdvantage(
  magicInEffect: HeldArmorMagic | undefined,
): boolean {
  return magicInEffect?.kind === "initiativePerceptionAdvantageTemplate";
}
