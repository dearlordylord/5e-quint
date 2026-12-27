// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.PROTOCOL.CONCENTRATION_BREAK_TEARDOWN
module battleRuntimeConcentrationLifecycleTests {
  import battleRuntimeConcentrationLifecycle.* from "./battle-runtime-concentration-lifecycle"
  import zeroHitPointLifecycle.* from "../shared-algebras/proofs/rule-core/zero-hit-point-lifecycle"

  pure val standing: ConcentrationBattle = {
    first: standingCreature(20, 20),
    second: standingCreature(20, 20),
    blaster: standingCreature(20, 20),
  }

  // Both casters shield the first one.
  pure val twoShields: ConcentrationBattle =
    afterSpellTakesHold(
      afterSpellTakesHold(standing, FirstCaster, ShieldOfFaith, Set(FirstCaster)),
      SecondCaster,
      ShieldOfFaith,
      Set(FirstCaster),
    )

  pure val allBlessed: ConcentrationBattle =
    afterSpellTakesHold(standing, FirstCaster, Bless, creatures)

  run test_two_castings_of_one_spell_add_once_and_end_apart = {
    val oneLeft = afterConcentrationEnds(twoShields, FirstCaster)
    all {
      assert(armorClassOf(twoShields, FirstCaster, 10) == 12),
      assert(armorClassOf(oneLeft, FirstCaster, 10) == 12),
      assert(concentrates(oneLeft, SecondCaster)),
      assert(armorClassOf(afterConcentrationEnds(oneLeft, SecondCaster), FirstCaster, 10) == 10),
    }
  }

  run test_a_new_casting_ends_the_old_spell_even_if_it_is_resisted = {
    val casting = afterCastingStarts(twoShields, SecondCaster)
    val resisted = afterSpellTakesHold(casting, SecondCaster, HoldPerson, Set())
    all {
      assert(not(concentrates(casting, SecondCaster))),
      assert(spellsOn(resisted, FirstCaster) == Set({ caster: FirstCaster, spell: ShieldOfFaith })),
      assert(not(concentrates(resisted, SecondCaster))),
    }
  }

  run test_a_paralyzed_caster_loses_bless_on_every_creature = {
    val held = afterSpellTakesHold(allBlessed, SecondCaster, HoldPerson, Set(FirstCaster))
    all {
      assert(creatures.forall(creature => isUnder(allBlessed, creature, Bless))),
      assert(creatures.forall(creature => not(isUnder(held, creature, Bless)))),
      assert(isParalyzed(held, FirstCaster)),
      assert(concentrates(held, SecondCaster)),
    }
  }

  run test_a_caster_who_holds_itself_loses_the_spell_at_once = {
    val held = afterSpellTakesHold(allBlessed, SecondCaster, HoldPerson, Set(SecondCaster))
    all {
      assert(not(isParalyzed(held, SecondCaster))),
      assert(not(concentrates(held, SecondCaster))),
      assert(concentrates(held, FirstCaster)),
    }
  }

  run test_damage_keeps_the_spell_only_with_a_save_and_a_hit_point = all {
    assert(concentrates(afterDamage(twoShields, FirstCaster, 19, true), FirstCaster)),
    assert(not(concentrates(afterDamage(twoShields, FirstCaster, 19, false), FirstCaster))),
    assert(not(concentrates(afterDamage(twoShields, FirstCaster, 20, true), FirstCaster))),
    assert(isDead(afterDamage(twoShields, FirstCaster, 40, true), FirstCaster)),
    assert(not(concentrates(afterDamage(twoShields, FirstCaster, 40, true), FirstCaster))),
  }

  run test_waking_up_does_not_bring_the_spell_back = {
    val woken = afterDeathSavingThrow(
      afterDamage(allBlessed, FirstCaster, 20, true),
      FirstCaster,
      unmodifiedDeathSavingThrowRoll(20),
    )
    all {
      assert(woken.first.vitals.hitPoints == 1),
      assert(not(isIncapacitated(woken, FirstCaster))),
      assert(not(concentrates(woken, FirstCaster))),
    }
  }

  run test_shaking_off_hold_person_frees_only_that_creature = {
    val held = afterSpellTakesHold(allBlessed, SecondCaster, HoldPerson, Set(FirstCaster, Blaster))
    val free = afterHoldPersonShakenOff(held, SecondCaster, Blaster)
    all {
      assert(not(isIncapacitated(free, Blaster))),
      assert(isParalyzed(free, FirstCaster)),
      assert(concentrates(free, SecondCaster)),
    }
  }

  run test_shaking_off_one_hold_person_leaves_that_of_another_caster = {
    val heldTwice = afterSpellTakesHold(
      afterSpellTakesHold(standing, FirstCaster, HoldPerson, Set(Blaster)),
      SecondCaster,
      HoldPerson,
      Set(Blaster),
    )
    val heldOnce = afterHoldPersonShakenOff(heldTwice, SecondCaster, Blaster)
    all {
      assert(not(concentrates(heldOnce, SecondCaster))),
      assert(concentrates(heldOnce, FirstCaster)),
      assert(isParalyzed(heldOnce, Blaster)),
    }
  }

  run test_concentration_outlasts_the_death_of_the_only_target = {
    val shielded = afterSpellTakesHold(standing, FirstCaster, ShieldOfFaith, Set(SecondCaster))
    val died = afterDamage(shielded, SecondCaster, 40, true)
    all {
      assert(isDead(died, SecondCaster)),
      assert(concentrates(died, FirstCaster)),
      assert(isUnder(died, SecondCaster, ShieldOfFaith)),
    }
  }
}
