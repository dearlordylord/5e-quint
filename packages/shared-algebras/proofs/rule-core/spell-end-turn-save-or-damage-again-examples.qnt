// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-end-turn-save-or-damage-again

module spellEndTurnSaveOrDamageAgainExamples {
  import spellEndTurnSaveOrDamageAgain.* from "./spell-end-turn-save-or-damage-again"

  // Level 4, 4d10 and 1d10 more for each slot level above it, for a minute.
  pure val KILLER: SpellRule = {
    level: 4,
    dice: 4,
    dicePerSlotLevel: 1,
    dieSize: 10,
    rounds: 10,
  }

  pure val FAILED_CAST = castingSave(KILLER, 4, false, 21)

  run test_end_turn_save_or_damage_slot_scales_the_dice =
    all {
      assert(castingDice(KILLER, 4) == 4),
      assert(castingDice(KILLER, 6) == 6),
      assert(isRollOf(KILLER, 4, 40)),
      assert(not(isRollOf(KILLER, 4, 41))),
      assert(isRollOf(KILLER, 6, 60)),
      assert(not(isRollOf(KILLER, 6, 5))),
    }

  run test_end_turn_save_or_damage_failed_cast_starts_it =
    all {
      assert(FAILED_CAST.damage == 21),
      assert(casterConcentrates(FAILED_CAST.haunting)),
      assert(endTurnSaveIsDue(FAILED_CAST.haunting)),
    }

  run test_end_turn_save_or_damage_successful_cast_halves_and_ends = {
    val outcome = castingSave(KILLER, 4, true, 21)
    all {
      assert(outcome.damage == 10),
      assert(outcome.haunting == Ended),
      assert(not(casterConcentrates(outcome.haunting))),
    }
  }

  run test_end_turn_save_or_damage_hinders_attacks_and_checks_only =
    all {
      assert(hasDisadvantage(FAILED_CAST.haunting, AttackRoll)),
      assert(hasDisadvantage(FAILED_CAST.haunting, AbilityCheck)),
      assert(not(hasDisadvantage(FAILED_CAST.haunting, SavingThrow))),
      assert(not(hasDisadvantage(Ended, AttackRoll))),
      assert(not(hasDisadvantage(Ended, AbilityCheck))),
    }

  run test_end_turn_save_or_damage_failure_deals_the_new_roll_and_goes_on = {
    val outcome = endTurnSave(FAILED_CAST.haunting, false, 33)
    all {
      assert(outcome.damage == 33),
      assert(outcome.haunting == FAILED_CAST.haunting),
    }
  }

  run test_end_turn_save_or_damage_success_deals_nothing_and_ends = {
    val outcome = endTurnSave(FAILED_CAST.haunting, true, 33)
    all {
      assert(outcome == { damage: 0, haunting: Ended }),
      assert(not(endTurnSaveIsDue(outcome.haunting))),
    }
  }

  run test_end_turn_save_or_damage_ends_with_concentration_or_time = {
    val lastRound = 2.to(10).fold(FAILED_CAST.haunting, (haunting, _) => roundPasses(haunting))
    all {
      assert(endTurnSaveIsDue(lastRound)),
      assert(roundPasses(lastRound) == Ended),
      assert(roundPasses(Ended) == Ended),
      assert(concentrationEnds(FAILED_CAST.haunting) == Ended),
      assert(endTurnSave(Ended, false, 33) == { damage: 0, haunting: Ended }),
    }
  }
}
