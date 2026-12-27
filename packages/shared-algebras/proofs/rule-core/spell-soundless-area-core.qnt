// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.SOUNDLESS_AREA
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-soundless-area

module spellSoundlessAreaCore {
  // SRD 5.2.1 spells.md, Silence. The table says which creatures are entirely
  // inside each area, and an Antimagic Field can suppress an area's magic. An
  // area lasts by its caster's Concentration, so a creature keeps up one at most.
  type Area = { caster: str, inside: Set[str], suppressed: bool, roundsLeft: int }

  type Cast = { hasVerbalComponent: bool, subtle: bool }

  pure def silenced(areas: Set[Area], creature: str): bool =
    areas.exists(area => not(area.suppressed) and area.inside.contains(creature))

  // "Any creature or object entirely inside the Sphere has Immunity to Thunder
  // damage".
  pure def damageTaken(areas: Set[Area], creature: str, damageType: str, amount: int): int =
    if (damageType == "thunder" and silenced(areas, creature)) 0 else amount

  // "creatures have the Deafened condition while entirely inside it".
  pure def deafenedByArea(areas: Set[Area], creature: str): bool =
    silenced(areas, creature)

  // classes.md, Subtle Spell: "you can spend 1 Sorcery Point to cast it without
  // any Verbal, Somatic, or Material components".
  pure def takesVerbalComponent(cast: Cast): bool =
    cast.hasVerbalComponent and not(cast.subtle)

  // "Casting a spell that includes a Verbal component is impossible there."
  pure def canCast(areas: Set[Area], caster: str, cast: Cast): bool =
    not(silenced(areas, caster) and takesVerbalComponent(cast))

  // "Concentration, up to 10 minutes".
  pure val durationRounds = 100

  // rules-glossary.md, Concentration: it "ends the moment you start casting
  // another spell that requires Concentration".
  pure def areasAfterCast(areas: Set[Area], caster: str, inside: Set[str]): Set[Area] =
    areasWithoutConcentration(areas, caster).union(Set({
      caster: caster,
      inside: inside,
      suppressed: false,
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
