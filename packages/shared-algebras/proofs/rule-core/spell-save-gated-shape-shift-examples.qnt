// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-save-gated-shape-shift

module spellSaveGatedShapeShiftExamples {
  import spellSaveGatedShapeShift.* from "./spell-save-gated-shape-shift"

  pure val RAT = { name: "rat", challengeRating: 0, hitPoints: 1 }
  pure val DIRE_WOLF = { name: "dire wolf", challengeRating: 8, hitPoints: 22 }
  pure val MAMMOTH = { name: "mammoth", challengeRating: 48, hitPoints: 126 }
  pure val FIGHTER: Creature = { hp: 40, tempHp: 0, form: TrueForm }

  run test_shape_shift_challenge_rating_limit =
    all {
      assert(canBecome(ChallengeRating(8), DIRE_WOLF)),
      assert(not(canBecome(ChallengeRating(4), DIRE_WOLF))),
      assert(canBecome(Level(1), DIRE_WOLF)),
      assert(canBecome(Level(6), MAMMOTH)),
      assert(not(canBecome(Level(5), MAMMOTH))),
      assert(canBecome(NoRating, RAT)),
      assert(not(canBecome(NoRating, DIRE_WOLF))),
    }

  run test_shape_shift_gives_the_beasts_hit_points_as_temporary_ones = {
    val wolf = inBeastForm(FIGHTER, DIRE_WOLF)
    all {
      assert(wolf.hp == 40 and wolf.tempHp == 22),
      assert(afterFormEnd(wolf, SpellEnds) == FIGHTER),
      assert(inBeastForm({ ...FIGHTER, tempHp: 5 }, DIRE_WOLF).tempHp == 22),
      assert(afterFormEnd(inBeastForm({ ...FIGHTER, tempHp: 5 }, DIRE_WOLF), SpellEnds) == FIGHTER),
    }
  }

  run test_shape_shift_keeps_more_temporary_hit_points = {
    val more = { ...FIGHTER, tempHp: 30 }
    all {
      assert(inBeastForm(more, DIRE_WOLF).tempHp == 30),
      assert(afterFormEnd(inBeastForm(more, DIRE_WOLF), SpellEnds) == more),
      assert(afterFormEnd(
        withTemporaryHitPoints(inBeastForm(FIGHTER, DIRE_WOLF), 25), SpellEnds
      ).tempHp == 25),
    }
  }

  run test_shape_shift_ends_with_its_last_temporary_hit_point = {
    val wolf = inBeastForm(FIGHTER, DIRE_WOLF)
    all {
      assert(afterDamage(wolf, 21) == { ...wolf, tempHp: 1 }),
      assert(afterDamage(wolf, 22) == FIGHTER),
      assert(afterDamage(wolf, 30) == { ...FIGHTER, hp: 32 }),
      assert(afterDamage(wolf, 100) == { ...FIGHTER, hp: 0 }),
      assert(afterDamage(wolf, 0) == wolf),
      assert(afterDamage(FIGHTER, 8) == { ...FIGHTER, hp: 32 }),
    }
  }

  run test_shape_shift_new_form_replaces_the_first = {
    val wolf = inBeastForm(FIGHTER, DIRE_WOLF)
    all {
      assert(inBeastForm(wolf, RAT) == inBeastForm(FIGHTER, RAT)),
      assert(afterFormEnd(inBeastForm(wolf, RAT), SpellEnds) == FIGHTER),
    }
  }

  run test_shape_shift_ends_with_death =
    assert(afterFormEnd(inBeastForm(FIGHTER, DIRE_WOLF), CreatureDies) == { ...FIGHTER, hp: 0 })

  run test_shape_shift_limits_what_the_creature_does = {
    val wolf = inBeastForm(FIGHTER, DIRE_WOLF)
    all {
      assert(Set(CastSpell, UseOwnGear, UseOwnFeature).forall(a =>
        canDo(FIGHTER, a) and not(canDo(wolf, a)))),
      assert(canDo(wolf, UseBeastAttack) and not(canDo(FIGHTER, UseBeastAttack))),
      assert(canDo(wolf, EndOwnConcentration)),
      assert(canDo(wolf, OtherActivity("dash"))),
    }
  }
}
