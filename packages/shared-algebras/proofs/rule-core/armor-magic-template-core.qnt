// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.ARMOR_MAGIC_TEMPLATE
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.armor-class-bonus-template
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.armor-burden-relief-template
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.critical-hit-suppression-template
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.initiative-perception-advantage-template
module armorMagicTemplateCore {
  // .references/srd-5.2.1/magic-items.md:
  // - "Armor, +1, +2, or +3": "You have a bonus to Armor Class while wearing
  //   this armor."
  // - "Shield, +1, +2, or +3": "While holding this Shield, you have a bonus to
  //   Armor Class determined by the Shield's rarity, in addition to the
  //   Shield's normal bonus to AC."
  // - "Mithral Armor": "If the armor normally imposes Disadvantage on Dexterity
  //   (Stealth) checks or has a Strength requirement, the mithral version of
  //   the armor doesn't."
  // - "Adamantine Armor": "While you're wearing it, any Critical Hit against
  //   you becomes a normal hit."
  // - "Sentinel Shield": "While holding this Shield, you have Advantage on
  //   Initiative rolls and Wisdom (Perception) checks. The Shield is emblazoned
  //   with a symbol of an eye."
  //
  // .references/srd-5.2.1/rules-glossary.md "Armor Training": "If you use a
  // Shield and lack training with it, you don't gain its AC bonus."
  //
  // The magic is a property of the item. It has an effect only while the armor
  // is worn or the Shield is held.

  type ArmorMagic =
    | Nonmagical
    | ArmorClassBonus(int)
    | BurdenRelief
    | CriticalHitSuppression

  type ArmorItem = {
    magic: ArmorMagic,
    // The base armor's own burdens; 0 for no Strength requirement.
    strengthRequirement: int,
    stealthDisadvantage: bool,
  }

  type ShieldItem = {
    // 0 for a nonmagical Shield, otherwise the +1, +2 or +3 of its template.
    magicBonus: int,
    // Sentinel Shield.
    initiativePerceptionAdvantage: bool,
  }

  type Hit = Miss | NormalHit | CriticalHit

  pure val shieldNormalBonus = 2

  pure def magicInEffect(armor: ArmorItem, worn: bool): ArmorMagic =
    if (worn) armor.magic else Nonmagical

  pure def armorMagicBonus(armor: ArmorItem, worn: bool): int =
    match magicInEffect(armor, worn) {
      | ArmorClassBonus(bonus) => bonus
      | _ => 0
    }

  pure def shieldBonus(shield: ShieldItem, held: bool, trained: bool): int =
    if (held and trained) shieldNormalBonus + shield.magicBonus else 0

  // Unlike the bonus to Armor Class, this asks for no training with Shields.
  pure def shieldGivesInitiativePerceptionAdvantage(
    shield: ShieldItem,
    held: bool
  ): bool =
    held and shield.initiativePerceptionAdvantage

  pure def burdensApply(armor: ArmorItem, worn: bool): bool =
    worn and magicInEffect(armor, worn) != BurdenRelief

  pure def stealthCheckHasDisadvantage(armor: ArmorItem, worn: bool): bool =
    burdensApply(armor, worn) and armor.stealthDisadvantage

  pure def strengthPenaltyFeet(armor: ArmorItem, worn: bool, strength: int): int =
    if (burdensApply(armor, worn) and strength < armor.strengthRequirement) 10
    else 0

  // A natural 20 still hits: only the Critical Hit is lost.
  pure def hitOnWearer(armor: ArmorItem, worn: bool, hit: Hit): Hit =
    if (hit == CriticalHit and magicInEffect(armor, worn) == CriticalHitSuppression)
      NormalHit
    else hit
}
