// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.DEMIPLANE_TRANSPORT
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-demiplane-transport

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Banishment": "One creature that you can
//   see within range must succeed on a Charisma saving throw or be transported
//   to a harmless demiplane for the duration. While there, the target has the
//   Incapacitated condition. When the spell ends, the target reappears in the
//   space it left or in the nearest unoccupied space if that space is
//   occupied."
// - Same entry: "If the target is an Aberration, a Celestial, an Elemental, a
//   Fey, or a Fiend, the target doesn't return if the spell lasts for 1
//   minute. The target is instead transported to a random location on a plane
//   ... associated with its creature type."
//
// Scope: where one casting puts one creature, from the save to the end of the
// spell. Which plane, and the space it reappears in, are the table's facts.
// ASSUMPTIONS.md A119: off the battlefield a creature is out of reach, its
// turns still come while the spell lasts, and they pass once it is gone for
// good.

module spellDemiplaneTransport {
  type Place = Battlefield | HarmlessDemiplane | AnotherPlane

  type Creature = {
    place: Place,
    incapacitated: bool,
  }

  pure val PRESENT: Creature = { place: Battlefield, incapacitated: false }

  // A creature that can't have the Incapacitated condition is transported too.
  pure def castingSave(succeeded: bool, incapacitatedImmune: bool): Creature =
    if (succeeded) PRESENT
    else { place: HarmlessDemiplane, incapacitated: not(incapacitatedImmune) }

  type SpellEnd = EndedEarly | LastedFullDuration

  // Aberrations, Celestials, Elementals, Fey, and Fiends stay away after the
  // full minute.
  pure def spellEnds(
    creature: Creature, staysAwayAfterFullDuration: bool, end: SpellEnd
  ): Creature =
    if (creature.place != HarmlessDemiplane) creature
    else if (end == LastedFullDuration and staysAwayAfterFullDuration)
      { place: AnotherPlane, incapacitated: false }
    else PRESENT

  pure def canBeTargeted(creature: Creature): bool =
    creature.place == Battlefield

  pure def canAct(creature: Creature): bool =
    creature.place == Battlefield and not(creature.incapacitated)

  // In the demiplane its turns come and end, so that what lasts until one of
  // them runs out. On another plane they pass.
  pure def takesTurns(creature: Creature): bool =
    creature.place != AnotherPlane
}
