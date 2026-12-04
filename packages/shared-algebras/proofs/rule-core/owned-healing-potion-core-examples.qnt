// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.owned-consumable-healing
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.owned-consumable-healing
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.OWNED_CONSUMABLE_HEALING

module ownedHealingPotionCoreExamples {
  import actionTurnProcedures.* from "./action-turn-procedures"
  import hitPointDamage.* from "./hit-point-damage"
  import hitPointRecovery.* from "./hit-point-recovery"
  import ownedHealingPotionCore.* from "./owned-healing-potion-core"
  import zeroHitPointLifecycle.* from "./zero-hit-point-lifecycle"

  pure val potionHolder: OwnedHealingPotionState[str] = {
    turn: initialTurnProcedureState,
    ownedVials: Set("first vial", "second vial"),
  }

  pure val selfUse: HealingPotionUseFacts[str, str] = {
    offer: { occurrence: 1, vial: "first vial", recipient: "holder" },
    administrator: "holder",
    vialAccessible: true,
    recipientDistanceFeet: 0,
    recipientSwallowsPotion: true,
    recipientVitals: {
      kind: PlayerCharacter,
      hitPoints: 5,
      hitPointMaximum: 18,
      temporaryHitPoints: 3,
      dead: false,
      unconscious: false,
    },
    recipientDeathSavingThrows: resetDeathSavingThrowLifecycle,
    recipientUnconsciousRecovery: NoPositiveHitPointUnconsciousRecovery,
  }

  pure val maximumRoll: HealingPotionRoll[str, str] = {
    offer: selfUse.offer, firstD4: 4, secondD4: 4,
  }

  run test_potion_self_use_spends_one_owned_vial_and_bonus_action_and_applies_exact_healing = {
    assert(match useOwnedHealingPotion(potionHolder, selfUse, maximumRoll) {
      | RejectedHealingPotionUse => false
      | ResolvedHealingPotionUse(result) => all {
          result.state.turn == { ...potionHolder.turn, bonusActionAvailable: false },
          result.state.ownedVials == Set("second vial"),
          result.recipient == "holder",
          result.recovery.hitPointsRegained == 10,
          result.recovery.vitals.hitPoints == 15,
          result.recovery.vitals.temporaryHitPoints == 3,
        }
    })
  }

  run test_potion_administered_at_five_feet_heals_a_living_recipient_from_zero = {
    val administered = {
      ...selfUse,
      offer: { ...selfUse.offer, recipient: "adjacent creature" },
      recipientDistanceFeet: 5,
      recipientVitals: {
        ...selfUse.recipientVitals,
        hitPoints: 0,
        hitPointMaximum: 3,
        unconscious: true,
      },
      recipientDeathSavingThrows: Dying({ successes: 1, failures: 2 }),
    }
    val minimumRoll = { offer: administered.offer, firstD4: 1, secondD4: 1 }
    assert(match useOwnedHealingPotion(potionHolder, administered, minimumRoll) {
      | RejectedHealingPotionUse => false
      | ResolvedHealingPotionUse(result) => all {
          result.recipient == "adjacent creature",
          result.recovery.hitPointsRegained == 3,
          result.recovery.vitals.hitPoints == 3,
          not(result.recovery.vitals.unconscious),
          result.recovery.deathSavingThrows == resetDeathSavingThrowLifecycle,
        }
    })
  }

  run test_potion_stale_roll_cannot_consume_another_vial_or_replenish_stock = {
    assert(match useOwnedHealingPotion(potionHolder, selfUse, maximumRoll) {
      | RejectedHealingPotionUse => false
      | ResolvedHealingPotionUse(result) => {
          val nextTurn = { ...result.state, turn: startTurn(result.state.turn) }
          val secondUse = {
            ...selfUse,
            offer: { occurrence: 2, vial: "second vial", recipient: "holder" },
            recipientVitals: result.recovery.vitals,
            recipientDeathSavingThrows: result.recovery.deathSavingThrows,
          }
          val nextRoll = { ...maximumRoll, offer: secondUse.offer }
          all {
            useOwnedHealingPotion(result.state, secondUse, nextRoll) == RejectedHealingPotionUse,
            useOwnedHealingPotion(nextTurn, selfUse, maximumRoll) == RejectedHealingPotionUse,
            useOwnedHealingPotion(nextTurn, secondUse, maximumRoll) == RejectedHealingPotionUse,
            useOwnedHealingPotion(nextTurn, secondUse, {
              ...nextRoll, offer: { ...secondUse.offer, occurrence: 1 },
            }) == RejectedHealingPotionUse,
            match useOwnedHealingPotion(nextTurn, secondUse, nextRoll) {
              | RejectedHealingPotionUse => false
              | ResolvedHealingPotionUse(secondResult) => all {
                  secondResult.state.ownedVials == Set(),
                  secondResult.recovery.hitPointsRegained == 3,
                  secondResult.recovery.vitals.hitPoints == 18,
                }
            },
          }
        }
    })
  }

  run test_potion_rejects_missing_access_swallow_distance_dead_recipient_and_invalid_faces = {
    val tooFar = {
      ...selfUse,
      offer: { ...selfUse.offer, recipient: "distant creature" },
      recipientDistanceFeet: 6,
    }
    all {
      assert(useOwnedHealingPotion(potionHolder, {
        ...selfUse, vialAccessible: false,
      }, maximumRoll) == RejectedHealingPotionUse),
      assert(useOwnedHealingPotion(potionHolder, {
        ...selfUse, recipientSwallowsPotion: false,
      }, maximumRoll) == RejectedHealingPotionUse),
      assert(useOwnedHealingPotion(potionHolder, tooFar, {
        ...maximumRoll, offer: tooFar.offer,
      }) == RejectedHealingPotionUse),
      assert(useOwnedHealingPotion(potionHolder, {
        ...selfUse,
        recipientVitals: { ...selfUse.recipientVitals, hitPoints: 0, dead: true },
        recipientDeathSavingThrows: Dead,
      }, maximumRoll) == RejectedHealingPotionUse),
      assert(useOwnedHealingPotion(potionHolder, selfUse, {
        ...maximumRoll, firstD4: 0, secondD4: 4,
      }) == RejectedHealingPotionUse),
      assert(useOwnedHealingPotion(potionHolder, selfUse, {
        ...maximumRoll, firstD4: 1, secondD4: 5,
      }) == RejectedHealingPotionUse),
      assert(useOwnedHealingPotion(potionHolder, selfUse, {
        ...maximumRoll, offer: { ...selfUse.offer, recipient: "other creature" },
      }) == RejectedHealingPotionUse),
    }
  }

  run test_potion_consumes_the_vial_when_a_living_recipient_already_has_full_hit_points = {
    assert(match useOwnedHealingPotion(potionHolder, {
      ...selfUse, recipientVitals: { ...selfUse.recipientVitals, hitPoints: 18 },
    }, maximumRoll) {
      | RejectedHealingPotionUse => false
      | ResolvedHealingPotionUse(result) => all {
          result.state.ownedVials == Set("second vial"),
          not(result.state.turn.bonusActionAvailable),
          result.recovery.hitPointsRegained == 0,
        }
    })
  }
}
