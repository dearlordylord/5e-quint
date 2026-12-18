// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-spirit-guardians-moving-emanation spell.invocation-conjure-woodland-beings-moving-emanation

module movingEmanationExamples {
  import movingEmanation.* from "./moving-emanation"

  // Cleo casts the spell designating her ally Al; Gob is an enemy; Dee is a
  // second Cleric with the same spell.
  pure val cleo = 1
  pure val al = 2
  pure val gob = 3
  pure val dee = 4
  pure val spiritSpell = 100
  pure val otherSpell = 200

  pure val cast = castEmanation(cleo, spiritSpell, Set(al), 3)

  pure def resolved(result: EmanationSaveResult): { emanation: MovingEmanation, damage: int } =
    match result {
      | EmanationSaveRejected => { emanation: cast, damage: -1 }
      | EmanationSaveResolved(outcome) => outcome
    }

  pure def rejected(result: EmanationSaveResult): bool =
    match result {
      | EmanationSaveRejected => true
      | EmanationSaveResolved(_) => false
    }

  pure def settled(result: EmanationMembersResult): MovingEmanation =
    match result {
      | EmanationMembersRejected => cast
      | EmanationMembersSettled(emanation) => emanation
    }

  pure def membersRejected(result: EmanationMembersResult): bool =
    match result {
      | EmanationMembersRejected => true
      | EmanationMembersSettled(_) => false
    }

  run test_moving_emanation_full_damage_on_a_failure_half_on_a_success = all {
    assert(resolved(resolveSave(cast, gob, CreatureEntersEmanation, cleo, false, 18)).damage == 18),
    assert(resolved(resolveSave(cast, gob, EmanationEntersSpace, cleo, true, 17)).damage == 8),
    assert(resolved(resolveSave(cast, gob, CreatureEndsTurnInEmanation, gob, true, 12)).damage == 6),
  }

  run test_moving_emanation_save_once_per_turn = {
    val afterSave = resolved(resolveSave(cast, gob, EmanationEntersSpace, cleo, true, 10)).emanation
    all {
      assert(afterSave.savedThisTurn == Set(gob)),
      assert(rejected(resolveSave(afterSave, gob, CreatureEntersEmanation, cleo, false, 10))),
      assert(not(rejected(resolveSave(turnStarted(afterSave), gob, CreatureEntersEmanation, gob, false, 10)))),
    }
  }

  run test_moving_emanation_leaves_origin_and_designated_unaffected = all {
    assert(rejected(resolveSave(cast, cleo, CreatureEntersEmanation, cleo, false, 10))),
    assert(rejected(resolveSave(cast, al, CreatureEntersEmanation, cleo, false, 10))),
    assert(membersRejected(reportMembers(cast, Set(cleo)))),
    assert(membersRejected(reportMembers(cast, Set(gob, al)))),
    assert(settled(reportMembers(cast, Set(gob))).members == Set(gob)),
  }

  run test_moving_emanation_end_turn_save_only_on_its_own_turn = all {
    assert(rejected(resolveSave(cast, gob, CreatureEndsTurnInEmanation, cleo, false, 10))),
    assert(not(rejected(resolveSave(cast, gob, CreatureEndsTurnInEmanation, gob, false, 10)))),
  }

  run test_moving_emanation_higher_slot_adds_a_die = all {
    assert(cast.damageDice == 3),
    assert(castEmanation(cleo, spiritSpell, Set(), 5).damageDice == 5),
  }

  run test_moving_emanation_doubles_what_a_members_move_costs = {
    val inside = settled(reportMembers(cast, Set(gob)))
    all {
      assert(moveCostFeet(10, Set(cast), gob) == 10),
      assert(moveCostFeet(10, Set(inside), gob) == 20),
      assert(moveCostFeet(10, Set(inside), al) == 10),
      assert(moveCostFeet(10, Set(settled(reportMembers(inside, Set()))), gob) == 10),
    }
  }

  run test_moving_emanation_halves_the_movement_left_on_entering = {
    val inside = settled(reportMembers(cast, Set(gob)))
    all {
      assert(remainingMovementFeet(30, 20) == 10),
      assert(canMove(5, 30, 20, Set(inside), gob)),
      assert(not(canMove(10, 30, 20, Set(inside), gob))),
      assert(canMove(10, 30, 20, Set(cast), gob)),
    }
  }

  run test_moving_emanation_castings_of_one_spell_dont_combine = {
    val cleoInside = settled(reportMembers(cast, Set(gob)))
    val deeInside = { ...castEmanation(dee, spiritSpell, Set(), 3), members: Set(gob) }
    val otherInside = { ...castEmanation(dee, otherSpell, Set(), 3), members: Set(gob) }
    all {
      assert(moveCostFeet(10, Set(cleoInside, deeInside), gob) == 20),
      assert(moveCostFeet(10, Set(cleoInside, otherInside), gob) == 40),
    }
  }
}
