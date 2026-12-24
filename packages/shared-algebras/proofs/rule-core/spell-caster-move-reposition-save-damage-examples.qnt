// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-caster-move-reposition-save-damage

module spellCasterMoveRepositionSaveDamageExamples {
  import spellCasterMoveRepositionSaveDamage.* from "./spell-caster-move-reposition-save-damage"

  pure val CASTER = 0
  pure val PACK = appeared(CASTER)

  // Creature 1 enters on its own turn, seen by the caster, and fails.
  pure val ENTERS: Occurrence = {
    creature: 1,
    moment: CreatureEnters,
    currentActor: 1,
    casterSeesCreature: true,
    succeeded: false,
    rolledDamage: 16,
  }

  // The caster has walked 5 feet and moves the pack as far as it goes.
  pure val FULL_MOVE: PackMove = {
    currentActor: CASTER,
    casterMovedFeet: 5,
    distanceFeet: 30,
    casterSeesDestination: true,
  }

  pure def damageOf(result: SaveResult): int =
    match result {
      | NoSave => 0
      | Saved(saved) => saved.damageTaken
    }

  pure def afterSave(pack: Pack, occurrence: Occurrence): Pack =
    match saveAgainst(pack, occurrence) {
      | NoSave => pack
      | Saved(saved) => saved.pack
    }

  pure def afterMove(pack: Pack, move: PackMove): Pack =
    match movePack(pack, move) {
      | CannotMove => pack
      | Moved(moved) => moved
    }

  pure val MOVED_PACK = afterMove(PACK, FULL_MOVE)

  // Creature 1 is on the way as the caster moves the pack.
  pure val REACHED: Occurrence =
    { ...ENTERS, moment: PackMovesNear, currentActor: CASTER }

  run test_caster_moved_pack_saves_at_three_moments =
    all {
      assert(damageOf(saveAgainst(PACK, ENTERS)) == 16),
      assert(damageOf(saveAgainst(MOVED_PACK, REACHED)) == 16),
      assert(damageOf(saveAgainst(PACK, { ...ENTERS, moment: CreatureEndsTurn })) == 16),
      assert(saveAgainst(PACK, { ...ENTERS, moment: PackAppears }) == NoSave),
      assert(saveAgainst(Ended, ENTERS) == NoSave),
    }

  run test_caster_moved_pack_reaches_a_creature_only_by_moving =
    all {
      assert(saveAgainst(PACK, REACHED) == NoSave),
      assert(saveAgainst(onNextTurn(MOVED_PACK), REACHED) == NoSave),
    }

  run test_caster_moved_pack_on_the_casters_turn = {
    val onCastersTurn = { ...ENTERS, currentActor: CASTER }
    all {
      assert(damageOf(saveAgainst(PACK, onCastersTurn)) == 16),
      assert(saveAgainst(PACK, { ...onCastersTurn, moment: CreatureEndsTurn }) == NoSave),
    }
  }

  run test_caster_moved_pack_needs_sight_of_the_creature =
    assert(saveAgainst(PACK, { ...ENTERS, casterSeesCreature: false }) == NoSave)

  run test_caster_moved_pack_one_save_a_turn_whichever_trigger = {
    val passed = afterSave(MOVED_PACK, REACHED)
    all {
      assert(saveAgainst(passed, ENTERS) == NoSave),
      assert(saveAgainst(passed, { ...ENTERS, moment: CreatureEndsTurn }) == NoSave),
      assert(damageOf(saveAgainst(passed, { ...ENTERS, creature: 2 })) == 16),
      assert(damageOf(saveAgainst(onNextTurn(passed), ENTERS)) == 16),
    }
  }

  run test_caster_moved_pack_success_escapes_the_damage = {
    val succeeds = { ...ENTERS, succeeded: true }
    all {
      assert(saveAgainst(PACK, succeeds) != NoSave),
      assert(damageOf(saveAgainst(PACK, succeeds)) == 0),
      assert(saveAgainst(afterSave(PACK, succeeds), ENTERS) == NoSave),
    }
  }

  run test_caster_moved_pack_higher_slots_add_dice =
    all {
      assert(damageDice(3) == 3),
      assert(damageDice(5) == 5),
      assert(damageDice(9) == 9),
    }

  run test_caster_moved_pack_moves_once_its_caster_has =
    all {
      assert(movePack(PACK, FULL_MOVE) != CannotMove),
      assert(movePack(PACK, { ...FULL_MOVE, casterMovedFeet: 0 }) == CannotMove),
      assert(movePack(PACK, { ...FULL_MOVE, currentActor: 1 }) == CannotMove),
      assert(movePack(PACK, { ...FULL_MOVE, casterSeesDestination: false }) == CannotMove),
      assert(movePack(PACK, { ...FULL_MOVE, distanceFeet: 0 }) == CannotMove),
      assert(movePack(Ended, FULL_MOVE) == CannotMove),
    }

  run test_caster_moved_pack_shares_its_distance_over_a_turn = {
    val part = afterMove(PACK, { ...FULL_MOVE, distanceFeet: 20 })
    all {
      assert(movePack(part, { ...FULL_MOVE, distanceFeet: 11 }) == CannotMove),
      assert(movePack(part, { ...FULL_MOVE, distanceFeet: 10 }) != CannotMove),
      assert(movePack(afterMove(PACK, FULL_MOVE), { ...FULL_MOVE, distanceFeet: 1 }) == CannotMove),
      assert(movePack(onNextTurn(part), FULL_MOVE) != CannotMove),
    }
  }

  run test_caster_moved_pack_gives_its_caster_strength_save_advantage =
    all {
      assert(givesSaveAdvantage(PACK, CASTER, true, StrengthSave)),
      assert(not(givesSaveAdvantage(PACK, CASTER, false, StrengthSave))),
      assert(not(givesSaveAdvantage(PACK, CASTER, true, OtherSave))),
      assert(not(givesSaveAdvantage(PACK, 1, true, StrengthSave))),
      assert(not(givesSaveAdvantage(Ended, CASTER, true, StrengthSave))),
    }
}
