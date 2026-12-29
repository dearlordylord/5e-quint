// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-soundless-area

module spellSoundlessAreaCoreExamples {
  import spellSoundlessAreaCore.* from "./spell-soundless-area-core"

  pure val ogreInside =
    { caster: "caster", inside: Set("ogre"), roundsLeft: durationRounds }
  pure val bothInside = { ...ogreInside, caster: "bard", inside: Set("ogre", "caster") }
  pure val everyCast = tuples(Set(true, false), Set(true, false))
    .map(((verbal, subtle)) => { hasVerbalComponent: verbal, subtle: subtle })

  run test_only_creatures_inside_are_immune_to_thunder = all {
    assert(damageTaken(withoutAntimagic(Set(ogreInside)), "ogre", "thunder", 8) == 0),
    assert(damageTaken(withoutAntimagic(Set(ogreInside)), "caster", "thunder", 8) == 8),
    assert(damageTaken(withoutAntimagic(Set(ogreInside)), "ogre", "fire", 8) == 8),
  }

  run test_only_creatures_inside_are_deafened = all {
    assert(deafenedByArea(withoutAntimagic(Set(ogreInside)), "ogre")),
    assert(not(deafenedByArea(withoutAntimagic(Set(ogreInside)), "caster"))),
    assert(not(deafenedByArea(withoutAntimagic(Set()), "ogre"))),
  }

  run test_inside_only_a_cast_that_takes_a_verbal_component_is_impossible = all {
    assert(everyCast.filter(cast => not(canCast(withoutAntimagic(Set(bothInside)), "caster", cast))) ==
      Set({ hasVerbalComponent: true, subtle: false })),
    assert(everyCast.forall(cast => canCast(withoutAntimagic(Set(ogreInside)), "caster", cast))),
  }

  // The Ogre stands in an Antimagic Field's aura, and the caster outside of it.
  run test_only_a_creature_in_antimagic_is_free_of_the_area = {
    val place = { areas: Set(bothInside), inAntimagic: Set("ogre") }
    all {
      assert(not(deafenedByArea(place, "ogre"))),
      assert(damageTaken(place, "ogre", "thunder", 8) == 8),
      assert(deafenedByArea(place, "caster")),
      assert(damageTaken(place, "caster", "thunder", 8) == 0),
    }
  }

  run test_a_report_changes_who_is_inside_that_area_only = all {
    assert(areasAfterReport(Set(ogreInside, bothInside), "caster", Set()) ==
      Set({ ...ogreInside, inside: Set() }, bothInside)),
    assert(not(deafenedByArea(withoutAntimagic(areasAfterReport(Set(ogreInside), "caster", Set("caster"))), "ogre"))),
    assert(deafenedByArea(withoutAntimagic(areasAfterReport(Set(ogreInside), "caster", Set("caster"))), "caster")),
  }

  // Two casters' areas stay two, also with the same creatures inside.
  run test_a_creature_left_in_another_area_is_still_deafened = {
    val sameCreatures = { ...ogreInside, caster: "bard" }
    assert(deafenedByArea(
      withoutAntimagic(areasAfterReport(Set(ogreInside, sameCreatures), "caster", Set())), "ogre"))
  }

  run test_a_caster_keeps_up_one_area = all {
    assert(areasAfterCast(Set(ogreInside, bothInside), "caster", Set("caster")) ==
      Set({ ...ogreInside, inside: Set("caster") }, bothInside)),
    assert(areasWithoutConcentration(Set(ogreInside, bothInside), "caster") == Set(bothInside)),
  }

  pure def ogreInsideAfterRounds(rounds: int): Set[Area] =
    1.to(rounds).fold(Set(ogreInside), (areas, _round) => areasAfterRound(areas))

  run test_the_area_stands_for_ten_minutes = all {
    assert(ogreInsideAfterRounds(99) == Set({ ...ogreInside, roundsLeft: 1 })),
    assert(ogreInsideAfterRounds(100) == Set()),
  }
}
