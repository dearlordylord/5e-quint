// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.WEAPON_BONUS_TEMPLATE
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.weapon-bonus-template
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.ammunition-bonus-template
module weaponBonusTemplateCore {
  // .references/srd-5.2.1/magic-items.md "Weapon, +1, +2, or +3": "You have a
  // bonus to attack rolls and damage rolls made with this magic weapon. The
  // bonus is determined by the weapon's rarity."
  //
  // .references/srd-5.2.1/spells.md "Magic Weapon": "You touch a nonmagical
  // weapon. Until the spell ends, that weapon becomes a magic weapon with a +1
  // bonus to attack rolls and damage rolls."
  //
  // .references/srd-5.2.1/magic-items.md "Ammunition, +1, +2, or +3": "You have
  // a bonus to attack rolls and damage rolls made with this piece of magic
  // ammunition."
  //
  // The template's bonus is a property of the weapon item, not of its wielder:
  // it applies to every attack made with that item and to nothing else.

  type WeaponItem = {
    // 0 for a nonmagical weapon, otherwise the +1, +2 or +3 of its template.
    templateBonus: int,
    // 0 unless a Magic Weapon effect is on the item.
    magicWeaponBonus: int,
  }

  pure def isMagicWeapon(weapon: WeaponItem): bool = weapon.templateBonus > 0

  // Magic Weapon refuses a magic weapon, so at most one bonus is nonzero.
  pure def bonusInEffect(weapon: WeaponItem): int =
    if (isMagicWeapon(weapon)) weapon.templateBonus else weapon.magicWeaponBonus

  pure def attackRollBonus(baseBonus: int, weapon: WeaponItem): int =
    baseBonus + bonusInEffect(weapon)

  pure def damageRollBonus(baseBonus: int, weapon: WeaponItem): int =
    baseBonus + bonusInEffect(weapon)

  // A fired piece's bonus, 0 for nonmagical ammunition, adds to the weapon's
  // (ASSUMPTIONS A111).
  pure def firedAttackRollBonus(
    baseBonus: int,
    weapon: WeaponItem,
    ammunitionBonus: int,
  ): int = attackRollBonus(baseBonus, weapon) + ammunitionBonus

  pure def firedDamageRollBonus(
    baseBonus: int,
    weapon: WeaponItem,
    ammunitionBonus: int,
  ): int = damageRollBonus(baseBonus, weapon) + ammunitionBonus

  pure def magicWeaponCanTarget(weapon: WeaponItem): bool =
    not(isMagicWeapon(weapon))
}
