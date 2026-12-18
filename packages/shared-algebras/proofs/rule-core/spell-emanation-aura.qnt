// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.EMANATION_AURA_MEMBER_GRANTS
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-aura-of-life-emanation-aura

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Aura of Life": "An aura radiates from
//   you in a 30-foot Emanation for the duration. While in the aura, you and
//   your allies have Resistance to Necrotic damage, and your Hit Point
//   maximums can't be reduced. If an ally with 0 Hit Points starts its turn in
//   the aura, that ally regains 1 Hit Point."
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
// reports in it, ASSUMPTIONS.md A97), the Resistance it gives, the Hit Points
// an ally with 0 Hit Points regains as it starts its turn there, and castings
// of one spell not combining. Where creatures are is the table's.

module spellEmanationAura {
  type AuraCreatureId = int
  // Castings of one spell share it: their effects don't combine.
  type AuraSpellId = int
  // A damage type, by number.
  type AuraDamageType = int

  type SpellAura = {
    originId: AuraCreatureId,
    spell: AuraSpellId,
    resistedDamageType: AuraDamageType,
    turnStartHitPoints: int,
    // The allies the table reports in the aura.
    members: Set[AuraCreatureId],
  }

  type AuraMembersResult =
    | AuraMembersRejected
    | AuraMembersSettled(SpellAura)

  pure val radiusFeet = 30

  // A new casting's aura: the table hasn't reported anyone in it yet.
  pure def castAura(
    originId: AuraCreatureId,
    spell: AuraSpellId,
    resistedDamageType: AuraDamageType,
    turnStartHitPoints: int,
  ): SpellAura = {
    originId: originId,
    spell: spell,
    resistedDamageType: resistedDamageType,
    turnStartHitPoints: turnStartHitPoints,
    members: Set(),
  }

  // The caster is always in its own aura, so the table reports only others.
  pure def reportMembers(aura: SpellAura, members: Set[AuraCreatureId]): AuraMembersResult =
    if (members.contains(aura.originId)) AuraMembersRejected
    else AuraMembersSettled({ ...aura, members: members })

  pure def inAura(aura: SpellAura, creature: AuraCreatureId): bool =
    creature == aura.originId or aura.members.contains(creature)

  pure def resists(auras: Set[SpellAura], creature: AuraCreatureId, damageType: AuraDamageType): bool =
    auras.exists(aura => inAura(aura, creature) and aura.resistedDamageType == damageType)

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
}
