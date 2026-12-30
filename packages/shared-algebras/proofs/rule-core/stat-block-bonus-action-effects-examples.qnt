// -*- mode: Bluespec; -*-

module statBlockBonusActionEffectsExamples {
  import statBlockBonusActionEffects.* from "./stat-block-bonus-action-effects"

  pure val READY: Taker =
    { uses: UsesLeft(1), canAct: true, limit: Unlimited, spent: NOTHING_SPENT }
  pure def under(limit: TurnLimit, spent: TurnSpent): Taker =
    { ...READY, limit: limit, spent: spent }

  pure val HAS_MOVED = afterSpending(NOTHING_SPENT, MovePart)
  pure val HAS_ACTED = afterSpending(NOTHING_SPENT, ActionPart)

  run test_a_bonus_action_effect_is_taken_once =
    all {
      assert(canTakeBonusActionEffect(READY)),
      assert(not(canTakeBonusActionEffect({ ...READY, uses: UsesLeft(0) }))),
      assert(not(canTakeBonusActionEffect({ ...READY, canAct: false }))),
      // A new turn doesn't bring the use back.
      assert(not(canTakeBonusActionEffect({
        ...afterTakingBonusActionEffect(READY),
        spent: NOTHING_SPENT,
      }))),
    }

  run test_a_turn_has_one_bonus_action_beside_its_move_and_action =
    all {
      assert(canTakeBonusActionEffect(under(Unlimited, HAS_ACTED))),
      assert(canTakeBonusActionEffect(under(Unlimited, HAS_MOVED))),
      assert(turnHasLeft(Unlimited, afterTakingBonusActionEffect(READY).spent, ActionPart)),
      // Another Bonus Action of the creature takes the turn's only one.
      assert(not(canTakeBonusActionEffect(
        under(Unlimited, afterSpending(NOTHING_SPENT, BonusActionPart))
      ))),
    }

  run test_a_bonus_action_at_will_is_taken_again_on_the_next_turn = {
    val taken = afterTakingBonusActionEffect({ ...READY, uses: AtWill })
    all {
      assert(not(canTakeBonusActionEffect(taken))),
      assert(canTakeBonusActionEffect({ ...taken, spent: NOTHING_SPENT })),
    }
  }

  run test_effects_limit_what_a_turn_has_left =
    all {
      assert(not(canTakeBonusActionEffect(under(NeitherActionNorBonusAction, NOTHING_SPENT)))),
      assert(turnHasLeft(NeitherActionNorBonusAction, NOTHING_SPENT, MovePart)),
      assert(canTakeBonusActionEffect(under(ActionOrBonusAction, HAS_MOVED))),
      assert(not(canTakeBonusActionEffect(under(ActionOrBonusAction, HAS_ACTED)))),
      assert(canTakeBonusActionEffect(under(OneOfThree, NOTHING_SPENT))),
      assert(not(canTakeBonusActionEffect(under(OneOfThree, HAS_MOVED)))),
      assert(not(canTakeBonusActionEffect(under(OneOfThree, HAS_ACTED)))),
      // A creature that has begun its move can go on with it.
      assert(turnHasLeft(OneOfThree, HAS_MOVED, MovePart)),
      assert(not(turnHasLeft(OneOfThree, HAS_ACTED, MovePart))),
    }

  run test_ranges =
    all {
      assert(canHeal(0, true, false)),
      assert(canHeal(5, false, false)),
      assert(not(canHeal(6, false, false))),
      assert(canGlareAt(60, false, true, false)),
      assert(not(canGlareAt(61, false, true, false))),
      assert(not(canGlareAt(5, false, false, false))),
      assert(not(canGlareAt(0, true, true, false))),
      assert(canSpewAt(10, false, true, false)),
      assert(not(canSpewAt(11, false, true, false))),
      assert(not(canSpewAt(5, false, false, false))),
      assert(canTeleportTo(60, true)),
      assert(not(canTeleportTo(61, true))),
      assert(not(canTeleportTo(0, true))),
      assert(not(canTeleportTo(30, false))),
    }

  run test_nothing_but_the_creature_itself_is_reached_from_a_barrier =
    all {
      assert(canHeal(0, true, true)),
      assert(not(canHeal(5, false, true))),
      assert(not(canGlareAt(5, false, true, true))),
    }

  run test_fear_lasts_until_the_end_of_the_summoners_next_turn = {
    val onSummonersTurn = fearAfterSave(NotAfraid, false, true)
    val afterwards = fearAfterSave(NotAfraid, false, false)
    all {
      assert(isAfraid(afterSummonersTurnEnds(onSummonersTurn))),
      assert(not(isAfraid(afterSummonersTurnEnds(afterSummonersTurnEnds(onSummonersTurn))))),
      assert(isAfraid(afterwards)),
      assert(not(isAfraid(afterSummonersTurnEnds(afterwards)))),
      assert(not(isAfraid(fearAfterSave(NotAfraid, true, true)))),
    }
  }

  run test_poison_lasts_until_the_poisoner_starts_its_next_turn = {
    val poisoned = poisonersAfterSave(Set(), "insect", false)
    all {
      assert(poisoned == Set("insect")),
      assert(poisonersAfterSave(Set(), "insect", true) == Set()),
      assert(poisonersAfterTurnStarts(poisoned, "target") == Set("insect")),
      assert(poisonersAfterTurnStarts(poisoned, "insect") == Set()),
      assert(poisonersStillThere(poisoned, Set("target")) == Set()),
    }
  }
}
