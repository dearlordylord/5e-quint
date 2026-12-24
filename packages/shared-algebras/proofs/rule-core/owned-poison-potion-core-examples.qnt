// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.owned-consumable-poison
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.owned-consumable-poison
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.OWNED_CONSUMABLE_POISON

module ownedPoisonPotionCoreExamples {
  import actionTurnProcedures.* from "./action-turn-procedures"
  import damageComponentAdjustments.* from "./damage-component-adjustments"
  import hitPointDamage.* from "./hit-point-damage"
  import ownedPoisonPotionCore.* from "./owned-poison-potion-core"
  import ownedPotionUseCore.* from "./owned-potion-use-core"
  import zeroHitPointLifecycle.* from "./zero-hit-point-lifecycle"

  pure val potionOfPoison: PoisonPotion = { d6Count: 4, saveDC: 13, poisonedRounds: 600 }

  pure val potionHolder: OwnedPotionState[str] = {
    turn: initialTurnProcedureState,
    ownedVials: Set("first vial", "second vial"),
  }
  pure val selfUse: PotionUseFacts[str, str] = {
    offer: { occurrence: 1, vial: "first vial", recipient: "holder" },
    administrator: "holder",
    vialAccessible: true,
    recipientDistanceFeet: 0,
    recipientSwallowsPotion: true,
    recipientDead: false,
  }
  pure val healthy: PoisonRecipient = {
    vitals: {
      kind: PlayerCharacter,
      hitPoints: 20,
      hitPointMaximum: 20,
      temporaryHitPoints: 3,
      dead: false,
      unconscious: false,
    },
    deathSavingThrows: resetDeathSavingThrowLifecycle,
    adjustments: noDamageAdjustmentFacts,
    immuneToPoisoned: false,
    poisonedRoundsLeft: 0,
  }

  // The recipient after ten damage and a save with this total.
  pure def poisoned(recipient: PoisonRecipient, saveTotal: int): PoisonRecipient =
    match useOwnedPoisonPotion(potionHolder, selfUse, potionOfPoison, recipient, {
      d6s: [1, 2, 3, 4], save: PoisonSaveTotal(saveTotal),
    }) {
      | RejectedPoisonPotionUse => recipient
      | ResolvedPoisonPotionUse(result) => result.recipient
    }

  run test_poison_damages_whatever_the_save_and_poisons_on_a_failure = {
    val failed = poisoned(healthy, 12)
    val saved = poisoned(healthy, 13)
    all {
      assert(failed.vitals.hitPoints == 13),
      assert(failed.vitals.temporaryHitPoints == 0),
      assert(failed.poisonedRoundsLeft == 600),
      assert(saved.vitals == failed.vitals),
      assert(saved.poisonedRoundsLeft == 0),
      assert(range(0, 599).foldl(failed, (current, _) => afterPoisonedRound(current))
        .poisonedRoundsLeft == 1),
      assert(range(0, 600).foldl(failed, (current, _) => afterPoisonedRound(current))
        .poisonedRoundsLeft == 0),
    }
  }

  run test_poison_spends_the_bonus_action_and_its_own_vial = {
    assert(match useOwnedPoisonPotion(potionHolder, selfUse, potionOfPoison, healthy, {
      d6s: [6, 6, 6, 6], save: PoisonSaveTotal(20),
    }) {
      | RejectedPoisonPotionUse => false
      | ResolvedPoisonPotionUse(result) => all {
          result.state.turn == { ...potionHolder.turn, bonusActionAvailable: false },
          result.state.ownedVials == Set("second vial"),
          result.recipient.vitals.hitPoints == 0,
          result.recipient.vitals.unconscious,
        }
    })
  }

  run test_poison_resistance_halves_and_immunities_prevent = {
    val resistant = {
      ...healthy, adjustments: { ...noDamageAdjustmentFacts, resistances: Set(PoisonDamage) },
    }
    val immune = {
      ...healthy,
      adjustments: { ...noDamageAdjustmentFacts, immunities: Set(PoisonDamage) },
      immuneToPoisoned: true,
    }
    all {
      assert(poisoned(resistant, 13).vitals.hitPoints == 18),
      assert(poisoned(resistant, 1).poisonedRoundsLeft == 600),
      assert(match useOwnedPoisonPotion(potionHolder, selfUse, potionOfPoison, immune, {
        d6s: [6, 6, 6, 6], save: PoisonSaveTotal(1),
      }) {
        | RejectedPoisonPotionUse => false
        | ResolvedPoisonPotionUse(result) => result.recipient == immune
      }),
    }
  }

  run test_poison_kills_without_a_save = {
    val frail = {
      ...healthy,
      vitals: { ...healthy.vitals, hitPoints: 5, hitPointMaximum: 5, temporaryHitPoints: 0 },
    }
    val fatal = [6, 6, 6, 6]
    all {
      assert(useOwnedPoisonPotion(potionHolder, selfUse, potionOfPoison, frail, {
        d6s: fatal, save: PoisonSaveTotal(1),
      }) == RejectedPoisonPotionUse),
      assert(match useOwnedPoisonPotion(potionHolder, selfUse, potionOfPoison, frail, {
        d6s: fatal, save: NoPoisonSave,
      }) {
        | RejectedPoisonPotionUse => false
        | ResolvedPoisonPotionUse(result) => all {
            result.recipient.vitals.dead,
            result.recipient.deathSavingThrows == Dead,
            result.recipient.poisonedRoundsLeft == 0,
          }
      }),
    }
  }

  run test_poison_at_zero_hit_points_adds_one_death_saving_throw_failure = {
    val dying = {
      ...healthy,
      vitals: {
        ...healthy.vitals, hitPoints: 0, temporaryHitPoints: 0, unconscious: true,
      },
      deathSavingThrows: Dying({ successes: 1, failures: 1 }),
    }
    val after = poisoned(dying, 1)
    all {
      assert(after.deathSavingThrows == Dying({ successes: 1, failures: 2 })),
      assert(after.poisonedRoundsLeft == 600),
    }
  }

  run test_poison_refuses_wrong_dice_a_missing_save_and_a_creature_that_does_not_swallow = {
    val save = PoisonSaveTotal(13)
    all {
      assert(Set(
        { d6s: [1, 2, 3], save: save },
        { d6s: [1, 2, 3, 7], save: save },
        { d6s: [0, 2, 3, 4], save: save },
        { d6s: [1, 2, 3, 4], save: NoPoisonSave },
      ).forall(roll =>
        useOwnedPoisonPotion(potionHolder, selfUse, potionOfPoison, healthy, roll)
          == RejectedPoisonPotionUse)),
      assert(useOwnedPoisonPotion(
        potionHolder, { ...selfUse, recipientSwallowsPotion: false },
        potionOfPoison, healthy, { d6s: [1, 2, 3, 4], save: save },
      ) == RejectedPoisonPotionUse),
    }
  }
}
