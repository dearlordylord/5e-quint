// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.EMANATION_AURA_MEMBER_GRANTS
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-aura-of-life-emanation-aura
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-holy-aura-emanation-aura
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-conjure-minor-elementals-emanation-aura

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Aura of Life": "An aura radiates from
//   you in a 30-foot Emanation for the duration. While in the aura, you and
//   your allies have Resistance to Necrotic damage, and your Hit Point
//   maximums can't be reduced. If an ally with 0 Hit Points starts its turn in
//   the aura, that ally regains 1 Hit Point."
// - .references/srd-5.2.1/spells.md, "Holy Aura": "For the duration, you emit
//   an aura in a 30-foot Emanation. While in the aura, creatures of your
//   choice have Advantage on all saving throws, and other creatures have
//   Disadvantage on attack rolls against them. In addition, when a Fiend or
//   an Undead hits an affected creature with a melee attack roll, the
//   attacker must succeed on a Constitution saving throw or have the Blinded
//   condition until the end of its next turn."
// - .references/srd-5.2.1/spells.md, "Conjure Minor Elementals": "any attack
//   you make deals an extra 2d8 damage when you hit a creature in the
//   Emanation. This damage is Acid, Cold, Fire, or Lightning (your choice
//   when you make the attack)." Using a Higher-Level Spell Slot: "The damage
//   increases by 1d8 for each spell slot level above 4."
// - .references/srd-5.2.1/rules-glossary.md, "Emanation [Area of Effect]":
//   the Emanation moves with its origin, which isn't in its area unless its
//   creator decides otherwise; "you and your allies" puts the caster in it.
// - .references/srd-5.2.1/spells.md, "Combining Spell Effects": "the effects
//   of the same spell cast multiple times don't combine. Instead, the most
//   potent effect ... applies".
// - .references/srd-5.2.1/rules-glossary.md, "Resistance [Damage
//   Adjustment]": "If you have Resistance to a damage type, damage of that
//   type is halved against you (round down)."
//
// Scope: who a spell aura's grants reach (its caster and the allies the table
// reports in it, ASSUMPTIONS.md A97; or only the creatures the table reports
// the caster chose, the caster among them if it chose itself, A101), the
// Resistance it gives, the Hit Points an ally with 0 Hit Points regains as it
// starts its turn there, Advantage on saving throws, Disadvantage on attack
// rolls against a member by an attacker that isn't one (A101), the saving
// throw an attacker of a named creature type makes after hitting a member
// with a melee attack roll, the extra dice of a damage type its caster picks
// that the caster's hit on a member deals, and castings of one spell not
// combining. Where creatures are is the table's.

module spellEmanationAura {
  type AuraCreatureId = int
  // Castings of one spell share it: their effects don't combine.
  type AuraSpellId = int
  // A damage type, by number.
  type AuraDamageType = int
  // A creature type, by number.
  type AuraCreatureType = int

  type SpellAura = {
    originId: AuraCreatureId,
    spell: AuraSpellId,
    // The caster is a member only when the table reports it (it chose
    // itself); otherwise it is always in its own aura.
    casterChosen: bool,
    resistedDamageTypes: Set[AuraDamageType],
    turnStartHitPoints: int,
    savingThrowAdvantage: bool,
    attackDisadvantageAgainst: bool,
    // The creature types of the attackers that save after a melee hit on a
    // member.
    meleeHitSaveAttackerTypes: Set[AuraCreatureType],
    // The extra d8s the caster's hit on a member deals (0 for none), of one
    // of these damage types, the caster's pick.
    originHitDamageDice: int,
    originHitDamageTypes: Set[AuraDamageType],
    // The creatures the table reports in the aura.
    members: Set[AuraCreatureId],
  }

  type AuraMembersResult =
    | AuraMembersRejected
    | AuraMembersSettled(SpellAura)

  type OriginHitDamage =
    | NoOriginHitDamage
    | OriginHitDamageRejected
    | OriginHitDamageDice(int)

  // A new casting's aura: the table hasn't reported anyone in it yet.
  pure def castAura(
    originId: AuraCreatureId,
    spell: AuraSpellId,
    resistedDamageType: AuraDamageType,
    turnStartHitPoints: int,
  ): SpellAura = {
    originId: originId,
    spell: spell,
    casterChosen: false,
    resistedDamageTypes: Set(resistedDamageType),
    turnStartHitPoints: turnStartHitPoints,
    savingThrowAdvantage: false,
    attackDisadvantageAgainst: false,
    meleeHitSaveAttackerTypes: Set(),
    originHitDamageDice: 0,
    originHitDamageTypes: Set(),
    members: Set(),
  }

  // A new casting's aura for the creatures the caster chooses, giving them
  // Advantage on saving throws and other creatures Disadvantage on attack
  // rolls against them: nobody is chosen until the table reports.
  pure def castChosenAura(
    originId: AuraCreatureId,
    spell: AuraSpellId,
    meleeHitSaveAttackerTypes: Set[AuraCreatureType],
  ): SpellAura = {
    originId: originId,
    spell: spell,
    casterChosen: true,
    resistedDamageTypes: Set(),
    turnStartHitPoints: 0,
    savingThrowAdvantage: true,
    attackDisadvantageAgainst: true,
    meleeHitSaveAttackerTypes: meleeHitSaveAttackerTypes,
    originHitDamageDice: 0,
    originHitDamageTypes: Set(),
    members: Set(),
  }

  // The dice a slot-scaled amount rolls: one more for each slot level above
  // the spell's.
  pure def slotScaledDice(baseDice: int, spellLevel: int, slotLevel: int): int =
    baseDice + slotLevel - spellLevel

  // A new casting's aura that makes its caster's hits on the creatures in it
  // deal extra dice: the Emanation's origin isn't in it unless the table
  // reports it, and nobody is in it until the table reports.
  pure def castOriginHitDamageAura(
    originId: AuraCreatureId,
    spell: AuraSpellId,
    dice: int,
    damageTypes: Set[AuraDamageType],
  ): SpellAura = {
    originId: originId,
    spell: spell,
    casterChosen: true,
    resistedDamageTypes: Set(),
    turnStartHitPoints: 0,
    savingThrowAdvantage: false,
    attackDisadvantageAgainst: false,
    meleeHitSaveAttackerTypes: Set(),
    originHitDamageDice: dice,
    originHitDamageTypes: damageTypes,
    members: Set(),
  }

  // A caster always in its own aura isn't reported; one that chooses the
  // aura's creatures may report itself.
  pure def reportMembers(aura: SpellAura, members: Set[AuraCreatureId]): AuraMembersResult =
    if (members.contains(aura.originId) and not(aura.casterChosen)) AuraMembersRejected
    else AuraMembersSettled({ ...aura, members: members })

  pure def inAura(aura: SpellAura, creature: AuraCreatureId): bool =
    (creature == aura.originId and not(aura.casterChosen)) or aura.members.contains(creature)

  pure def resists(auras: Set[SpellAura], creature: AuraCreatureId, damageType: AuraDamageType): bool =
    auras.exists(aura => inAura(aura, creature) and aura.resistedDamageTypes.contains(damageType))

  pure def savingThrowAdvantage(auras: Set[SpellAura], creature: AuraCreatureId): bool =
    auras.exists(aura => inAura(aura, creature) and aura.savingThrowAdvantage)

  // An attack roll against a member has Disadvantage unless the attacker is a
  // member of that same aura.
  pure def attackDisadvantage(auras: Set[SpellAura], attacker: AuraCreatureId, target: AuraCreatureId): bool =
    auras.exists(aura =>
      aura.attackDisadvantageAgainst and inAura(aura, target) and not(inAura(aura, attacker)))

  // Damage after the auras' Resistance: halved, rounded down.
  pure def damageTaken(auras: Set[SpellAura], creature: AuraCreatureId, damageType: AuraDamageType, amount: int): int =
    if (resists(auras, creature, damageType)) amount / 2 else amount

  // The most potent healing of one spell's castings that reach the ally.
  pure def spellHealing(auras: Set[SpellAura], spell: AuraSpellId, creature: AuraCreatureId): int =
    auras.fold(0, (best, aura) =>
      if (aura.spell == spell and aura.originId != creature and aura.members.contains(creature) and aura.turnStartHitPoints > best)
        aura.turnStartHitPoints
      else best)

  // The Hit Points an ally regains as it starts its turn: some only at 0 Hit
  // Points, one amount per spell. The caster is no ally of itself.
  pure def turnStartHitPoints(auras: Set[SpellAura], creature: AuraCreatureId, hitPoints: int): int =
    if (hitPoints != 0) 0
    else auras.map(aura => aura.spell).fold(0, (total, spell) => total + spellHealing(auras, spell, creature))

  // The spells whose aura makes an attacker of this creature type save after
  // its melee attack roll hits the target: one save per spell, however many
  // castings reach the target. The hit triggers it, so it doesn't depend on
  // what the hit's damage does to the spell (A102).
  pure def meleeHitSaves(auras: Set[SpellAura], attackerType: AuraCreatureType, target: AuraCreatureId): Set[AuraSpellId] =
    auras.filter(aura => inAura(aura, target) and aura.meleeHitSaveAttackerTypes.contains(attackerType))
      .map(aura => aura.spell)

  // The extra dice the attacker's hit on the target deals from the auras the
  // attacker cast that the target is in, of the damage type the attacker
  // picks; a type an aura doesn't offer is refused. A miss deals none, so
  // the caller asks only at a hit.
  pure def originHitDamage(auras: Set[SpellAura], attacker: AuraCreatureId, target: AuraCreatureId, damageType: AuraDamageType): OriginHitDamage = {
    val reaching = auras.filter(aura =>
      aura.originId == attacker and aura.originHitDamageDice > 0 and inAura(aura, target))
    if (reaching == Set()) NoOriginHitDamage
    else if (reaching.exists(aura => not(aura.originHitDamageTypes.contains(damageType)))) OriginHitDamageRejected
    else OriginHitDamageDice(reaching.fold(0, (total, aura) => total + aura.originHitDamageDice))
  }
}
