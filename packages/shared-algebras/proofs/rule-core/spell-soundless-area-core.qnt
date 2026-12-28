// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.SOUNDLESS_AREA
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-soundless-area

module spellSoundlessAreaCore {
  // SRD 5.2.1 spells.md, Silence. The table says which creatures are entirely
  // inside each area. An area lasts by its caster's Concentration, so a creature
  // keeps up one at most.
  type Area = { caster: str, inside: Set[str], roundsLeft: int }

  // Where the magic of an area reaches: the areas there are, and the creatures in
  // the aura of an Antimagic Field ("Areas of effect created by spells or other
  // magic can't extend into the aura").
  type Place = { areas: Set[Area], inAntimagic: Set[str] }

  pure def withoutAntimagic(areas: Set[Area]): Place = { areas: areas, inAntimagic: Set() }

  type Cast = { hasVerbalComponent: bool, subtle: bool }

  pure def silenced(place: Place, creature: str): bool =
    place.areas.exists(area => area.inside.contains(creature)) and
      not(place.inAntimagic.contains(creature))

  // "Any creature or object entirely inside the Sphere has Immunity to Thunder
  // damage".
  pure def damageTaken(place: Place, creature: str, damageType: str, amount: int): int =
    if (damageType == "thunder" and silenced(place, creature)) 0 else amount

  // "creatures have the Deafened condition while entirely inside it".
  pure def deafenedByArea(place: Place, creature: str): bool =
    silenced(place, creature)

  // classes.md, Subtle Spell: "you can spend 1 Sorcery Point to cast it without
  // any Verbal, Somatic, or Material components".
  pure def takesVerbalComponent(cast: Cast): bool =
    cast.hasVerbalComponent and not(cast.subtle)

  // "Casting a spell that includes a Verbal component is impossible there."
  pure def canCast(place: Place, caster: str, cast: Cast): bool =
    not(silenced(place, caster) and takesVerbalComponent(cast))

  // "Concentration, up to 10 minutes".
  pure val durationRounds = 100

  // rules-glossary.md, Another Concentration Effect: "You lose Concentration on an
  // effect the moment you start casting a spell that requires Concentration".
  pure def areasAfterCast(areas: Set[Area], caster: str, inside: Set[str]): Set[Area] =
    areasWithoutConcentration(areas, caster).union(Set({
      caster: caster,
      inside: inside,
      roundsLeft: durationRounds,
    }))

  pure def areasWithoutConcentration(areas: Set[Area], caster: str): Set[Area] =
    areas.filter(area => area.caster != caster)

  // The table's report replaces who is inside one area.
  pure def areasAfterReport(areas: Set[Area], caster: str, inside: Set[str]): Set[Area] =
    areas.map(area => if (area.caster == caster) { ...area, inside: inside } else area)

  // playing-the-game.md: "A round represents about 6 seconds in the game world".
  // The battle counts time by its rounds, whoever cast the spell.
  pure def areasAfterRound(areas: Set[Area]): Set[Area] =
    areas
      .map(area => { ...area, roundsLeft: area.roundsLeft - 1 })
      .filter(area => area.roundsLeft > 0)
}
