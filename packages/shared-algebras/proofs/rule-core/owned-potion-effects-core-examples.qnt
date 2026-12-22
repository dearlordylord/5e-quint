// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.owned-consumable-effects
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.owned-consumable-effects
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS

module ownedPotionEffectsCoreExamples {
  import actionTurnProcedures.* from "./action-turn-procedures"
  import ownedPotionEffectsCore.* from "./owned-potion-effects-core"
  import ownedPotionUseCore.* from "./owned-potion-use-core"

  pure val roundsPerMinute = 10
  pure val roundsPerHour = 600

  pure val blessDie = SpellRollDie({ spellCombiningKey: "bless", dieSize: 4 })

  pure val heroism: LastingPotion = {
    temporaryHitPoints: 10, effects: [blessDie], rounds: roundsPerHour,
  }
  pure val invisibility: LastingPotion = {
    temporaryHitPoints: 0, effects: [InvisibleUntilTargetActs], rounds: roundsPerHour,
  }
  pure val invulnerability: LastingPotion = {
    temporaryHitPoints: 0,
    effects: [DamageResistance("fire"), DamageResistance("slashing")],
    rounds: roundsPerMinute,
  }
  pure val fireResistance: LastingPotion = {
    temporaryHitPoints: 0, effects: [DamageResistance("fire")], rounds: roundsPerHour,
  }

  pure val potionHolder: OwnedPotionState[str] = {
    turn: initialTurnProcedureState,
    ownedVials: Set("first vial", "second vial"),
  }
  pure val untouched: PotionRecipient = { temporaryHitPoints: 3, effects: [] }

  pure val selfUse: PotionUseFacts[str, str] = {
    offer: { occurrence: 1, vial: "first vial", recipient: "holder" },
    administrator: "holder",
    vialAccessible: true,
    recipientDistanceFeet: 0,
    recipientSwallowsPotion: true,
    recipientDead: false,
  }
  pure val administered: PotionUseFacts[str, str] = {
    ...selfUse,
    offer: { ...selfUse.offer, recipient: "adjacent creature" },
    recipientDistanceFeet: 5,
  }

  pure def afterRounds(recipient: PotionRecipient, rounds: int): PotionRecipient =
    range(0, rounds).foldl(recipient, (current, _) => afterRound(current))

  run test_lasting_potion_spends_the_bonus_action_and_its_own_vial = {
    assert(Set(selfUse, administered).forall(facts =>
      match useOwnedLastingPotion(potionHolder, facts, heroism, untouched) {
        | RejectedPotionEffectsUse => false
        | ResolvedPotionEffectsUse(result) => all {
            result.state.turn == { ...potionHolder.turn, bonusActionAvailable: false },
            result.state.ownedVials == Set("second vial"),
            result.recipient.temporaryHitPoints == 10,
            rollDiceCount(result.recipient) == 1,
            useOwnedLastingPotion(result.state, facts, heroism, result.recipient)
              == RejectedPotionEffectsUse,
          }
      }))
  }

  run test_lasting_potion_needs_reach_access_and_a_living_creature_that_swallows_it = {
    assert(Set(
      { ...administered, recipientDistanceFeet: 6 },
      { ...selfUse, vialAccessible: false },
      { ...selfUse, recipientSwallowsPotion: false },
      { ...selfUse, recipientDead: true },
      { ...selfUse, offer: { ...selfUse.offer, vial: "a vial never owned" } },
    ).forall(facts =>
      useOwnedLastingPotion(potionHolder, facts, heroism, untouched) == RejectedPotionEffectsUse))
  }

  run test_heroism_keeps_the_larger_temporary_hit_points = {
    all {
      assert(afterSwallowing({ ...untouched, temporaryHitPoints: 12 }, heroism)
        .temporaryHitPoints == 12),
      assert(afterSwallowing(untouched, invisibility).temporaryHitPoints == 3),
    }
  }

  run test_heroism_and_a_casting_of_bless_add_one_die = {
    val blessed = { ...untouched, effects: [{ effect: blessDie, roundsLeft: roundsPerMinute }] }
    val both = afterSwallowing(blessed, heroism)
    val otherSpell = { ...untouched, effects: [{
      effect: SpellRollDie({ spellCombiningKey: "another spell", dieSize: 4 }),
      roundsLeft: roundsPerMinute,
    }] }
    all {
      assert(rollDiceCount(blessed) == 1),
      assert(rollDiceCount(both) == 1),
      // The casting ends first, and the potion's effect goes on.
      assert(rollDiceCount(afterRounds(both, roundsPerMinute)) == 1),
      assert(rollDiceCount(afterSwallowing(otherSpell, heroism)) == 2),
    }
  }

  run test_resistance_halves_damage_once_until_the_potion_wears_off = {
    val both = afterSwallowing(afterSwallowing(untouched, fireResistance), invulnerability)
    all {
      assert(damageAfterPotions(both, "fire", 9) == 4),
      assert(damageAfterPotions(both, "slashing", 9) == 4),
      assert(damageAfterPotions(afterSwallowing(untouched, fireResistance), "cold", 9) == 9),
      assert(damageAfterPotions(afterRounds(both, 9), "slashing", 9) == 4),
      assert(damageAfterPotions(afterRounds(both, 10), "slashing", 9) == 9),
      assert(damageAfterPotions(afterRounds(both, 10), "fire", 9) == 4),
    }
  }

  run test_invisibility_ends_when_the_creature_acts_and_leaves_other_effects = {
    val drinker = afterSwallowing(afterSwallowing(untouched, heroism), invisibility)
    all {
      assert(hasLastingEffect(drinker, InvisibleUntilTargetActs)),
      assert(not(hasLastingEffect(afterRecipientActs(drinker), InvisibleUntilTargetActs))),
      assert(rollDiceCount(afterRecipientActs(drinker)) == 1),
      assert(afterRecipientActs(drinker).temporaryHitPoints == 10),
    }
  }
}
