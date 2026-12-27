// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-soundless-area

module spellSoundlessAreaCoreExamples {
  import spellSoundlessAreaCore.* from "./spell-soundless-area-core"

  pure val ogreInside =
    { caster: "caster", inside: Set("ogre"), suppressed: false, roundsLeft: durationRounds }
  pure val bothInside = { ...ogreInside, caster: "bard", inside: Set("ogre", "caster") }
  pure val ogreInsideSuppressed = { ...ogreInside, suppressed: true }
  pure val everyCast = tuples(Set(true, false), Set(true, false))
    .map(((verbal, subtle)) => { hasVerbalComponent: verbal, subtle: subtle })

  run test_only_creatures_inside_are_immune_to_thunder = all {
    assert(damageTaken(Set(ogreInside), "ogre", "thunder", 8) == 0),
    assert(damageTaken(Set(ogreInside), "caster", "thunder", 8) == 8),
    assert(damageTaken(Set(ogreInside), "ogre", "fire", 8) == 8),
  }

  run test_only_creatures_inside_are_deafened = all {
    assert(deafenedByArea(Set(ogreInside), "ogre")),
    assert(not(deafenedByArea(Set(ogreInside), "caster"))),
    assert(not(deafenedByArea(Set(), "ogre"))),
  }

  run test_inside_only_a_cast_that_takes_a_verbal_component_is_impossible = all {
    assert(everyCast.filter(cast => not(canCast(Set(bothInside), "caster", cast))) ==
      Set({ hasVerbalComponent: true, subtle: false })),
    assert(everyCast.forall(cast => canCast(Set(ogreInside), "caster", cast))),
  }

  run test_a_suppressed_area_does_nothing = all {
    assert(not(deafenedByArea(Set(ogreInsideSuppressed), "ogre"))),
    assert(damageTaken(Set(ogreInsideSuppressed), "ogre", "thunder", 8) == 8),
    assert(everyCast.forall(cast => canCast(Set(ogreInsideSuppressed), "ogre", cast))),
    // Another area that isn't suppressed still does.
    assert(deafenedByArea(Set(ogreInsideSuppressed, bothInside), "ogre")),
  }

  run test_a_report_changes_who_is_inside_that_area_only = all {
    assert(areasAfterReport(Set(ogreInside, bothInside), "caster", Set()) ==
      Set({ ...ogreInside, inside: Set() }, bothInside)),
    assert(not(deafenedByArea(areasAfterReport(Set(ogreInside), "caster", Set("caster")), "ogre"))),
    assert(deafenedByArea(areasAfterReport(Set(ogreInside), "caster", Set("caster")), "caster")),
  }

  // Two casters' areas stay two, also with the same creatures inside.
  run test_a_creature_left_in_another_area_is_still_deafened = {
    val sameCreatures = { ...ogreInside, caster: "bard" }
    assert(deafenedByArea(
      areasAfterReport(Set(ogreInside, sameCreatures), "caster", Set()), "ogre"))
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
