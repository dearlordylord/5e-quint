// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-creature-type-warded-area

module spellCreatureTypeWardedAreaCoreExamples {
  import spellCreatureTypeWardedAreaCore.* from "./spell-creature-type-warded-area-core"

  pure val fiendInside = { ofWardedType: true, inside: true }
  pure val fiendOutside = { ofWardedType: true, inside: false }
  pure val otherInside = { ofWardedType: false, inside: true }
  pure val otherOutside = { ofWardedType: false, inside: false }
  pure val everyCreature = Set(fiendInside, fiendOutside, otherInside, otherOutside)
  pure val bothDirections = Set(KeepsOut, KeepsIn)

  run test_keeping_out_protects_the_targets_inside = all {
    assert(everyCreature.filter(target => protects(KeepsOut, fiendOutside, target)) == Set(fiendInside, otherInside)),
    // A creature of the type that got in is still hampered against them.
    assert(everyCreature.filter(target => protects(KeepsOut, fiendInside, target)) == Set(fiendInside, otherInside)),
  }

  run test_keeping_in_protects_the_targets_outside_from_those_it_holds = all {
    assert(everyCreature.filter(target => protects(KeepsIn, fiendInside, target)) == Set(fiendOutside, otherOutside)),
    assert(not(everyCreature.exists(target => protects(KeepsIn, fiendOutside, target)))),
  }

  run test_other_creature_types_are_never_affected = assert(
    bothDirections.forall(direction => Set(otherInside, otherOutside).forall(creature => all {
      not(bars(direction, creature)),
      everyCreature.forall(target => not(protects(direction, creature, target))),
    }))
  )

  run test_willing_crossing_is_barred_one_way = all {
    assert(creatureAfterCrossing(KeepsOut, fiendOutside, Willing, false) == fiendOutside),
    assert(creatureAfterCrossing(KeepsOut, fiendInside, Willing, false) == fiendOutside),
    assert(creatureAfterCrossing(KeepsIn, fiendInside, Willing, false) == fiendInside),
    assert(creatureAfterCrossing(KeepsIn, fiendOutside, Willing, false) == fiendInside),
    assert(creatureAfterCrossing(KeepsOut, otherOutside, Willing, false) == otherInside),
  }

  run test_forced_movement_crosses_the_ward = assert(
    bothDirections.forall(direction => everyCreature.forall(creature =>
      creatureAfterCrossing(direction, creature, Forced, false).inside != creature.inside))
  )

  run test_magical_crossing_takes_a_save_only_where_the_ward_bars = all {
    assert(everyCreature.filter(creature => crossingNeedsSave(KeepsOut, creature, Magical)) == Set(fiendOutside)),
    assert(everyCreature.filter(creature => crossingNeedsSave(KeepsIn, creature, Magical)) == Set(fiendInside)),
    assert(creatureAfterCrossing(KeepsOut, fiendOutside, Magical, true) == fiendInside),
    assert(creatureAfterCrossing(KeepsOut, fiendOutside, Magical, false) == fiendOutside),
    assert(creatureAfterCrossing(KeepsIn, fiendInside, Magical, true) == fiendOutside),
    assert(creatureAfterCrossing(KeepsIn, fiendInside, Magical, false) == fiendInside),
    assert(creatureAfterCrossing(KeepsIn, fiendOutside, Magical, false) == fiendInside),
  }

  run test_each_slot_level_above_3_adds_an_hour = all {
    assert(standsAfterRounds(3, 599)),
    assert(not(standsAfterRounds(3, 600))),
    assert(3.to(9).forall(level => durationRounds(level + 1) - durationRounds(level) == roundsPerHour)),
    assert(durationRounds(9) == 7 * roundsPerHour),
  }
}
