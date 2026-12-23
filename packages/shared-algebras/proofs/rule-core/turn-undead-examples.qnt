// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.feature-failed-save-damage-roll
// -*- mode: Bluespec; -*-

module turnUndeadExamples {
  import actionTurnProcedures.* from "./action-turn-procedures"
  import savingThrowModifierCollectorCore as save from "./saving-throw-modifier-collector-core"
  import spellCastingTime as time from "./spell-casting-time"
  import turnUndead.* from "./turn-undead"

  pure val pool = { usesRemaining: 2, maximumUses: 2 }
  pure val atBoundary = { undead: true, distanceFeet: 30 }
  pure val useFacts = {
    useRef: 20,
    earned: true,
    presentsHolySymbol: true,
    source: SourceAble,
    targets: Map(1 -> atBoundary, 2 -> { undead: true, distanceFeet: 5 }, 3 -> atBoundary),
    succeededOnWisdomSave: Map(1 -> false, 2 -> true, 3 -> false),
    searEarned: true,
    wisdomModifier: 2,
    sear: SearRolled(List(2, 7)),
  }

  run test_turn_undead_pays_once_and_sears_each_failed_target_from_one_roll = {
    val settled = settleTurnUndead(initialTurnProcedureState, pool, useFacts)
    val failed = {
      effect: ActiveTurnUndeadEffect(useFacts.useRef),
      searDamage: SearUndeadRadiantDamage({ useRef: useFacts.useRef, radiantRollTotal: 9 }),
    }
    val succeeded = { effect: NoTurnUndeadEffect, searDamage: NoSearUndeadDamage }
    all {
      assert(turnUndeadSavingThrowAbility == save::WisdomSave),
      assert(settled == TurnUndeadUseSettled({
        turn: spendActionCost(initialTurnProcedureState, StandardActionCost(MagicAction)).turn,
        pool: { usesRemaining: 1, maximumUses: 2 },
        targets: Map(1 -> failed, 2 -> succeeded, 3 -> failed),
      })),
      assert(turnUndeadConditionContributions(failed.effect) == Set(TurnUndeadFrightened, TurnUndeadIncapacitated)),
      assert(turnUndeadConditionContributions(succeeded.effect) == Set()),
      assert(turnUndeadRequiresRetreat(failed.effect, true)),
      assert(not(turnUndeadRequiresRetreat(failed.effect, false))),
      assert(not(turnUndeadRequiresRetreat(succeeded.effect, true))),
    }
  }

  run test_immunity_to_both_conditions_keeps_retreat = {
    val effect = ActiveTurnUndeadEffect(20)
    all {
      assert(turnUndeadConditionsAfterImmunity(effect, Set(TurnUndeadFrightened, TurnUndeadIncapacitated)) == Set()),
      assert(turnUndeadRequiresRetreat(effect, true)),
      assert(not(turnUndeadRequiresRetreat(NoTurnUndeadEffect, true))),
    }
  }

  run test_turn_undead_rejects_incoherent_targets_outcomes_and_payment = {
    val turn = initialTurnProcedureState
    all {
      assert(settleTurnUndead(turn, pool, useFacts.with("earned", false)) == TurnUndeadUseRejected),
      assert(settleTurnUndead(turn, pool, useFacts.with("presentsHolySymbol", false)) == TurnUndeadUseRejected),
      assert(settleTurnUndead(turn, pool, useFacts.with("source", SourceIncapacitated)) == TurnUndeadUseRejected),
      assert(settleTurnUndead(turn, pool.with("usesRemaining", 0), useFacts) == TurnUndeadUseRejected),
      assert(settleTurnUndead(spendActionCost(turn, turnUndeadActionCost).turn, pool, useFacts) == TurnUndeadUseRejected),
      assert(settleTurnUndead(turn, pool, useFacts.with("targets",
        useFacts.targets.set(1, atBoundary.with("undead", false)))) == TurnUndeadUseRejected),
      assert(settleTurnUndead(turn, pool, useFacts.with("targets",
        useFacts.targets.set(1, atBoundary.with("distanceFeet", 31)))) == TurnUndeadUseRejected),
      assert(settleTurnUndead(turn, pool, useFacts.with("succeededOnWisdomSave",
        Map(1 -> false, 2 -> true))) == TurnUndeadUseRejected),
      assert(settleTurnUndead(turn, pool, useFacts.with("succeededOnWisdomSave",
        Map(1 -> false, 2 -> true, 3 -> false, 4 -> false))) == TurnUndeadUseRejected),
    }
  }

  run test_turn_undead_sear_is_optional_and_requires_earned_legal_dice = {
    val turn = initialTurnProcedureState
    val declined = settleTurnUndead(turn, pool, { ...useFacts, searEarned: false, sear: SearUnused })
    val minimum = settleTurnUndead(turn, pool, { ...useFacts, wisdomModifier: -1, sear: SearRolled(List(8)) })
    all {
      assert(settleTurnUndead(turn, pool, useFacts.with("searEarned", false)) == TurnUndeadUseRejected),
      assert(settleTurnUndead(turn, pool, useFacts.with("sear", SearRolled(List(1)))) == TurnUndeadUseRejected),
      assert(settleTurnUndead(turn, pool, useFacts.with("sear", SearRolled(List(2, 9)))) == TurnUndeadUseRejected),
      assert(match declined {
        | TurnUndeadUseSettled(settlement) => settlement.targets.get(1) == {
            effect: ActiveTurnUndeadEffect(useFacts.useRef), searDamage: NoSearUndeadDamage,
          }
        | _ => false
      }),
      assert(match minimum {
        | TurnUndeadUseSettled(settlement) => settlement.targets.get(1) == {
            effect: ActiveTurnUndeadEffect(useFacts.useRef),
            searDamage: SearUndeadRadiantDamage({ useRef: useFacts.useRef, radiantRollTotal: 8 }),
          }
        | _ => false
      }),
    }
  }

  run test_turn_undead_only_same_use_sear_damage_is_exempt_from_early_end = {
    val effect = ActiveTurnUndeadEffect(useFacts.useRef)
    val zero = { amount: 0, origin: OtherDamage }
    val ordinary = { amount: 1, origin: OtherDamage }
    val settled = settleTurnUndead(initialTurnProcedureState, pool, useFacts)
    val differentUseSear = { amount: 9, origin: SearUndeadDamageFromUse(useFacts.useRef + 1) }
    val lastRound = time::roundsPerMinute - 1
    val able = { useRef: useFacts.useRef, state: SourceAble }
    val unrelatedDead = { useRef: useFacts.useRef + 1, state: SourceDead }
    val ended = turnUndeadAfterEvents(effect, 1, able, ordinary)
    all {
      assert(turnUndeadAfterEvents(effect, lastRound, able, zero) == effect),
      assert(match settled {
        | TurnUndeadUseSettled(settlement) => {
            val failed = settlement.targets.get(1)
            match failed.searDamage {
              | NoSearUndeadDamage => false
              | SearUndeadRadiantDamage(sear) =>
                  turnUndeadAfterEvents(failed.effect, 0, able, observedSearUndeadDamage(sear, 1)) == failed.effect
            }
          }
        | _ => false
      }),
      assert(turnUndeadAfterEvents(effect, 0, able, differentUseSear) == NoTurnUndeadEffect),
      assert(ended == NoTurnUndeadEffect),
      assert(turnUndeadAfterEvents(ended, 2, able, zero) == NoTurnUndeadEffect),
      assert(turnUndeadAfterEvents(effect, lastRound, able.with("state", SourceIncapacitated), zero) == NoTurnUndeadEffect),
      assert(turnUndeadAfterEvents(effect, lastRound, able.with("state", SourceDead), zero) == NoTurnUndeadEffect),
      assert(turnUndeadAfterEvents(effect, lastRound, unrelatedDead, zero) == effect),
      assert(turnUndeadAfterEvents(effect, time::roundsPerMinute, able, zero) == NoTurnUndeadEffect),
    }
  }
}
