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

  pure val commonPotion: HealingPotion = { d4Count: 2, bonus: 2 }
  pure val greaterPotion: HealingPotion = { d4Count: 4, bonus: 4 }
  pure val superiorPotion: HealingPotion = { d4Count: 8, bonus: 8 }
  pure val supremePotion: HealingPotion = { d4Count: 10, bonus: 20 }

  pure val maximumRoll: HealingPotionRoll[str, str] = {
    offer: selfUse.offer, d4s: [4, 4],
  }

  run test_potion_self_use_spends_one_owned_vial_and_bonus_action_and_applies_exact_healing = {
    assert(match useOwnedHealingPotion(potionHolder, selfUse, commonPotion, maximumRoll) {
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

  run test_stronger_potion_restores_its_own_dice_and_bonus = {
    val injured = {
      ...selfUse,
      recipientVitals: { ...selfUse.recipientVitals, hitPointMaximum: 100 },
    }
    pure def regained(potion: HealingPotion, face: int): int = {
      val d4s = range(0, potion.d4Count).foldl(List(), (faces, _) => faces.append(face))
      match useOwnedHealingPotion(potionHolder, injured, potion, {
        offer: injured.offer, d4s: d4s,
      }) {
        | RejectedHealingPotionUse => -1
        | ResolvedHealingPotionUse(result) => result.recovery.hitPointsRegained
      }
    }
    all {
      assert(regained(commonPotion, 1) == 4),
      assert(regained(greaterPotion, 1) == 8),
      assert(regained(greaterPotion, 4) == 20),
      assert(regained(superiorPotion, 1) == 16),
      assert(regained(superiorPotion, 4) == 40),
      assert(regained(supremePotion, 1) == 30),
      assert(regained(supremePotion, 4) == 60),
    }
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
    val minimumRoll = { offer: administered.offer, d4s: [1, 1] }
    assert(match useOwnedHealingPotion(potionHolder, administered, commonPotion, minimumRoll) {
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
    assert(match useOwnedHealingPotion(potionHolder, selfUse, commonPotion, maximumRoll) {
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
            useOwnedHealingPotion(result.state, secondUse, commonPotion, nextRoll) == RejectedHealingPotionUse,
            useOwnedHealingPotion(nextTurn, selfUse, commonPotion, maximumRoll) == RejectedHealingPotionUse,
            useOwnedHealingPotion(nextTurn, secondUse, commonPotion, maximumRoll) == RejectedHealingPotionUse,
            useOwnedHealingPotion(nextTurn, secondUse, commonPotion, {
              ...nextRoll, offer: { ...secondUse.offer, occurrence: 1 },
            }) == RejectedHealingPotionUse,
            match useOwnedHealingPotion(nextTurn, secondUse, commonPotion, nextRoll) {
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
      }, commonPotion, maximumRoll) == RejectedHealingPotionUse),
      assert(useOwnedHealingPotion(potionHolder, {
        ...selfUse, recipientSwallowsPotion: false,
      }, commonPotion, maximumRoll) == RejectedHealingPotionUse),
      assert(useOwnedHealingPotion(potionHolder, tooFar, commonPotion, {
        ...maximumRoll, offer: tooFar.offer,
      }) == RejectedHealingPotionUse),
      assert(useOwnedHealingPotion(potionHolder, {
        ...selfUse,
        recipientVitals: { ...selfUse.recipientVitals, hitPoints: 0, dead: true },
        recipientDeathSavingThrows: Dead,
      }, commonPotion, maximumRoll) == RejectedHealingPotionUse),
      assert(useOwnedHealingPotion(potionHolder, selfUse, commonPotion, {
        ...maximumRoll, d4s: [0, 4],
      }) == RejectedHealingPotionUse),
      assert(useOwnedHealingPotion(potionHolder, selfUse, commonPotion, {
        ...maximumRoll, d4s: [1, 5],
      }) == RejectedHealingPotionUse),
      assert(useOwnedHealingPotion(potionHolder, selfUse, commonPotion, {
        ...maximumRoll, offer: { ...selfUse.offer, recipient: "other creature" },
      }) == RejectedHealingPotionUse),
      // A stronger potion's roll has more dice than the common one's.
      assert(useOwnedHealingPotion(potionHolder, selfUse, greaterPotion, maximumRoll)
        == RejectedHealingPotionUse),
    }
  }

  run test_potion_consumes_the_vial_when_a_living_recipient_already_has_full_hit_points = {
    assert(match useOwnedHealingPotion(potionHolder, {
      ...selfUse, recipientVitals: { ...selfUse.recipientVitals, hitPoints: 18 },
    }, commonPotion, maximumRoll) {
      | RejectedHealingPotionUse => false
      | ResolvedHealingPotionUse(result) => all {
          result.state.ownedVials == Set("second vial"),
          not(result.state.turn.bonusActionAvailable),
          result.recovery.hitPointsRegained == 0,
        }
    })
  }
}
