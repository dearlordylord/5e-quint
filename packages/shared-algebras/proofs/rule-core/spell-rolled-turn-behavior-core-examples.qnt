// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-confusion

module spellRolledTurnBehaviorCoreExamples {
  import spellRolledTurnBehaviorCore.* from "./spell-rolled-turn-behavior-core"

  run test_a_one_moves_the_creature_in_the_direction_it_rolls = all {
    assert(turnBehavior(1, 1) == MovesInDirection(North)),
    assert(turnBehavior(1, 2) == MovesInDirection(East)),
    assert(turnBehavior(1, 3) == MovesInDirection(South)),
    assert(turnBehavior(1, 4) == MovesInDirection(West)),
  }

  run test_the_direction_die_changes_no_other_roll =
    assert(2.to(10).forall(d10 => 1.to(4).forall(d4 =>
      turnBehavior(d10, d4) == turnBehavior(d10, 1))))

  run test_the_table_covers_every_face = all {
    assert(2.to(6).forall(d10 => turnBehavior(d10, 1) == NeitherMovesNorActs)),
    assert(7.to(8).forall(d10 => turnBehavior(d10, 1) == MakesOneMeleeAttack)),
    assert(9.to(10).forall(d10 => turnBehavior(d10, 1) == ChoosesItsBehavior)),
  }

  run test_only_a_one_a_nine_or_a_ten_leaves_movement =
    assert(1.to(10).filter(d10 => mayMove(turnBehavior(d10, 1))) == Set(1, 9, 10))

  run test_a_seven_or_eight_allows_one_attack_despite_extra_attack = all {
    assert(mayMakeMeleeAttack(MakesOneMeleeAttack, 0, 2)),
    assert(not(mayMakeMeleeAttack(MakesOneMeleeAttack, 1, 2))),
    assert(not(mayTakeAnyAction(MakesOneMeleeAttack))),
    assert(mayMakeMeleeAttack(ChoosesItsBehavior, 1, 2)),
    assert(not(mayMakeMeleeAttack(ChoosesItsBehavior, 2, 2))),
  }

  run test_each_casting_ends_with_its_own_save = {
    val castings = [1, 2]
    all {
      assert(castingRolledFor(castings) == 2),
      assert(castingRolledFor(castingsAfterSaves(castings, Set(2))) == 1),
      assert(not(mayTakeBonusActionOrReaction(castingsAfterSaves(castings, Set(1))))),
      assert(mayTakeBonusActionOrReaction(castingsAfterSaves(castings, Set(1, 2)))),
    }
  }

  run test_a_higher_slot_widens_the_sphere = all {
    assert(sphereRadiusFeet(4) == 10),
    assert(sphereRadiusFeet(5) == 15),
    assert(sphereRadiusFeet(9) == 35),
  }

  // spells.md:1157-1181, Confusion: one turn of a creature with Extra Attack and
  // one casting on it, then its save at the end of that turn.
  run test_turn_on_a_one_and_a_three = {
    val behavior = turnBehavior(1, 3)
    val remaining = castingsAfterSaves([1], Set())
    all {
      assert(behavior == MovesInDirection(South)),
      assert(mayMove(behavior) == true),
      assert(mayTakeAnyAction(behavior) == false),
      assert(mayMakeMeleeAttack(behavior, 0, 2) == false),
      assert(mayMakeMeleeAttack(behavior, 1, 2) == false),
      assert(not(mayTakeBonusActionOrReaction([1]))),
      assert(remaining == [1]),
      assert(mayTakeBonusActionOrReaction(remaining) == false),
    }
  }

  run test_turn_on_a_six = {
    val behavior = turnBehavior(6, 1)
    val remaining = castingsAfterSaves([1], Set())
    all {
      assert(behavior == NeitherMovesNorActs),
      assert(mayMove(behavior) == false),
      assert(mayTakeAnyAction(behavior) == false),
      assert(mayMakeMeleeAttack(behavior, 0, 2) == false),
      assert(mayMakeMeleeAttack(behavior, 1, 2) == false),
      assert(not(mayTakeBonusActionOrReaction([1]))),
      assert(remaining == [1]),
      assert(mayTakeBonusActionOrReaction(remaining) == false),
    }
  }

  run test_turn_on_a_seven = {
    val behavior = turnBehavior(7, 1)
    val remaining = castingsAfterSaves([1], Set())
    all {
      assert(behavior == MakesOneMeleeAttack),
      assert(mayMove(behavior) == false),
      assert(mayTakeAnyAction(behavior) == false),
      assert(mayMakeMeleeAttack(behavior, 0, 2) == true),
      assert(mayMakeMeleeAttack(behavior, 1, 2) == false),
      assert(not(mayTakeBonusActionOrReaction([1]))),
      assert(remaining == [1]),
      assert(mayTakeBonusActionOrReaction(remaining) == false),
    }
  }

  run test_turn_on_a_nine_then_a_successful_save = {
    val behavior = turnBehavior(9, 1)
    val remaining = castingsAfterSaves([1], Set(1))
    all {
      assert(behavior == ChoosesItsBehavior),
      assert(mayMove(behavior) == true),
      assert(mayTakeAnyAction(behavior) == true),
      assert(mayMakeMeleeAttack(behavior, 0, 2) == true),
      assert(mayMakeMeleeAttack(behavior, 1, 2) == true),
      assert(not(mayTakeBonusActionOrReaction([1]))),
      assert(remaining == []),
      assert(mayTakeBonusActionOrReaction(remaining) == true),
    }
  }
}
