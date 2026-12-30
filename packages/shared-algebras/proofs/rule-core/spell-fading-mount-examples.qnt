// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-creature-summoning

module spellFadingMountExamples {
  import spellFadingMount.* from "./spell-fading-mount"

  pure val ORDER: Order = [
    { id: "ally", count: 20 },
    { id: "caster", count: 12 },
    { id: "enemy", count: 12 },
    { id: "slow", count: 3 },
  ]

  pure def ids(order: Order): List[str] =
    order.foldl([], (names, place) => names.append(place.id))

  run test_fading_mount_appears_on_its_own_count = all {
    assert(ids(orderAfterAppearing(ORDER, "mount", 15)) == ["ally", "mount", "caster", "enemy", "slow"]),
    // After everyone it ties with.
    assert(ids(orderAfterAppearing(ORDER, "mount", 12)) == ["ally", "caster", "enemy", "mount", "slow"]),
    assert(ids(orderAfterAppearing(ORDER, "mount", 1)) == ["ally", "caster", "enemy", "slow", "mount"]),
  }

  run test_fading_mount_takes_its_riders_count = {
    val early = orderAfterAppearing(ORDER, "mount", 22)
    val mounted = orderAfterMounting(early, "caster", "mount")
    all {
      assert(ids(mounted) == ["ally", "caster", "mount", "enemy", "slow"]),
      assert(mounted[2].count == 12),
      // Another rider takes it along to its own count.
      assert(ids(orderAfterMounting(mounted, "slow", "mount")) == ["ally", "caster", "enemy", "slow", "mount"]),
      // On the same count, one that acts before its rider moves too.
      assert(
        ids(orderAfterMounting(orderAfterMounting(early, "caster", "mount"), "enemy", "mount"))
          == ["ally", "caster", "enemy", "mount", "slow"]
      ),
    }
  }

  run test_fading_mount_that_ties_moves_past_those_between = {
    val tied = orderAfterAppearing(ORDER, "mount", 12)
    assert(ids(orderAfterMounting(tied, "caster", "mount")) == ["ally", "caster", "mount", "enemy", "slow"])
  }

  run test_fading_mount_has_one_turn_of_its_own_a_round = {
    val early = orderAfterAppearing(ORDER, "mount", 22)
    val late = orderAfterAppearing(ORDER, "mount", 1)
    val afterItsTurn = turnWhenMounted(NotMounted, early, "caster", "mount")
    val beforeItsTurn = turnWhenMounted(NotMounted, late, "caster", "mount")
    all {
      // Its rider directs it in either case.
      assert(canBeDirected(afterItsTurn)),
      assert(canBeDirected(beforeItsTurn)),
      assert(not(hasTurnOfItsOwn(afterItsTurn, false))),
      assert(hasTurnOfItsOwn(beforeItsTurn, false)),
      assert(not(hasTurnOfItsOwn(beforeItsTurn, true))),
      assert(not(hasTurnOfItsOwn(turnWhenDirected(beforeItsTurn), false))),
      assert(not(canBeDirected(turnWhenDirected(beforeItsTurn)))),
      // Off and on again in one turn gives nothing back.
      assert(turnWhenMounted(turnWhenDirected(beforeItsTurn), late, "caster", "mount") == turnWhenDirected(beforeItsTurn)),
      assert(hasTurnOfItsOwn(NotMounted, false)),
    }
  }

  run test_fading_mount_takes_its_summoner_or_a_chosen_rider_while_the_spell_lasts = all {
    assert(takesNewRider(Lasting(5), true, false)),
    assert(takesNewRider(Lasting(5), false, true)),
    assert(not(takesNewRider(Lasting(5), false, false))),
    assert(not(takesNewRider(Fading(5), true, true))),
    assert(not(takesNewRider(Gone, true, true))),
  }

  run test_fading_mount_stays_a_minute_after_its_spell = all {
    assert(afterDamage(Lasting(600), 1) == Fading(10)),
    assert(afterDamage(Lasting(600), 0) == Lasting(600)),
    assert(afterDamage(Fading(4), 9) == Fading(4)),
    assert(afterSpellEnds(Lasting(600)) == Fading(10)),
    assert(afterRoundStarts(Lasting(2)) == Lasting(1)),
    assert(afterRoundStarts(Lasting(1)) == Fading(10)),
    assert(isInBattle(afterRoundStarts(Fading(2)))),
    assert(not(isInBattle(afterRoundStarts(Fading(1))))),
  }
}
