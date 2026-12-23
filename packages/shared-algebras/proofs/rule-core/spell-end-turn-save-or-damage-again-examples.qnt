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
      assert(casterConcentrates(FAILED_CAST.effect)),
      assert(endTurnSaveIsDue(FAILED_CAST.effect)),
    }

  run test_end_turn_save_or_damage_successful_cast_halves_and_ends = {
    val outcome = castingSave(KILLER, 4, true, 21)
    all {
      assert(outcome.damage == 10),
      assert(outcome.effect == Ended),
      assert(not(casterConcentrates(outcome.effect))),
    }
  }

  run test_end_turn_save_or_damage_hinders_attacks_and_checks_only =
    all {
      assert(hasDisadvantage(FAILED_CAST.effect, AttackRoll)),
      assert(hasDisadvantage(FAILED_CAST.effect, AbilityCheck)),
      assert(not(hasDisadvantage(FAILED_CAST.effect, SavingThrow))),
      assert(not(hasDisadvantage(Ended, AttackRoll))),
      assert(not(hasDisadvantage(Ended, AbilityCheck))),
    }

  run test_end_turn_save_or_damage_failure_deals_the_new_roll_and_goes_on = {
    val outcome = endTurnSave(FAILED_CAST.effect, false, 33)
    all {
      assert(outcome.damage == 33),
      assert(outcome.effect == FAILED_CAST.effect),
    }
  }

  run test_end_turn_save_or_damage_success_deals_nothing_and_ends = {
    val outcome = endTurnSave(FAILED_CAST.effect, true, 33)
    all {
      assert(outcome == { damage: 0, effect: Ended }),
      assert(not(endTurnSaveIsDue(outcome.effect))),
    }
  }

  run test_end_turn_save_or_damage_ends_with_concentration_or_time = {
    val lastRound = 2.to(10).fold(FAILED_CAST.effect, (effect, _) => roundPasses(effect))
    all {
      assert(endTurnSaveIsDue(lastRound)),
      assert(roundPasses(lastRound) == Ended),
      assert(roundPasses(Ended) == Ended),
      assert(concentrationEnds(FAILED_CAST.effect) == Ended),
      assert(endTurnSave(Ended, false, 33) == { damage: 0, effect: Ended }),
    }
  }
  run test_recurring_castings_choose_potency_then_recency_and_restore = all {
    assert(not(recurringCastingApplies(["spell", "spell"], [4, 4], [10, 10], 0))),
    assert(recurringCastingApplies(["spell", "spell"], [4, 4], [10, 10], 1)),
    assert(recurringCastingApplies(["spell", "spell"], [6, 4], [10, 10], 0)),
    assert(not(recurringCastingApplies(["spell", "spell"], [6, 4], [10, 10], 1))),
    assert(recurringCastingApplies(["spell"], [4], [10], 0)),
    assert(recurringCastingApplies(["one", "two"], [4, 4], [10, 10], 0)),
    assert(recurringCastingApplies(["one", "two"], [4, 4], [10, 10], 1)),
  }
}
