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

  pure val climbing: LastingPotion = {
    temporaryHitPoints: 0,
    effects: [SpeedEqualToSpeed("climb"), ClimbingCheckAdvantage],
    rounds: roundsPerHour,
  }
  pure val flying: LastingPotion = {
    temporaryHitPoints: 0, effects: [SpeedEqualToSpeed("fly")], rounds: roundsPerHour,
  }
  pure def giantStrength(score: int): LastingPotion = {
    temporaryHitPoints: 0, effects: [StrengthAtLeast(score)], rounds: roundsPerHour,
  }

  pure val growth: LastingPotion = {
    temporaryHitPoints: 0,
    effects: [SizeChange({ increases: true })],
    rounds: 10 * roundsPerMinute,
  }
  pure def diminution(rolledHours: int): LastingPotion = {
    temporaryHitPoints: 0,
    effects: [SizeChange({ increases: false })],
    rounds: rolledHours * roundsPerHour,
  }
  // The effects of Haste, from the potion or a casting.
  pure val hasteEffects: List[LastingEffect] = [
    SpellSpeedMultiplier({ spellCombiningKey: "haste", factor: 2 }),
    SpellArmorClassBonus({ spellCombiningKey: "haste", bonus: 2 }),
    DexteritySaveAdvantage,
    SpellAdditionalAction("haste"),
  ]
  pure val speed: LastingPotion = {
    temporaryHitPoints: 0, effects: hasteEffects, rounds: roundsPerMinute,
  }

  pure val gaseousForm: LastingPotion = {
    temporaryHitPoints: 0, effects: [MistForm], rounds: roundsPerHour,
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

  run test_climbing_gives_a_climb_speed_and_advantage_on_checks_to_climb = {
    val climber = afterSwallowing(untouched, climbing)
    val hourLater = afterRounds(climber, roundsPerHour)
    all {
      assert(speedFromPotions(climber, "climb", 30) == 30),
      // A Speed that something lowers lowers the Climb Speed too.
      assert(speedFromPotions(climber, "climb", 15) == 15),
      assert(speedFromPotions(climber, "fly", 30) == 0),
      assert(athleticsCheckHasAdvantage(climber, true)),
      assert(not(athleticsCheckHasAdvantage(climber, false))),
      assert(speedFromPotions(hourLater, "climb", 30) == 0),
      assert(not(athleticsCheckHasAdvantage(hourLater, true))),
    }
  }

  run test_flying_lasts_an_hour_or_until_the_last_potion_wears_off = {
    val flier = afterSwallowing(untouched, flying)
    val lastRound = afterRounds(flier, roundsPerHour - 1)
    val renewed = afterSwallowing(lastRound, flying)
    all {
      assert(speedFromPotions(lastRound, "fly", 30) == 30),
      assert(not(flightWearsOff(flier, lastRound))),
      assert(flightWearsOff(lastRound, afterRound(lastRound))),
      assert(not(flightWearsOff(renewed, afterRound(renewed)))),
    }
  }

  run test_giant_strength_raises_a_lower_strength_and_the_highest_potion_counts = {
    val hill = afterSwallowing(untouched, giantStrength(21))
    val hillThenStorm = afterSwallowing(afterRound(hill), giantStrength(29))
    val stormThenHill = afterSwallowing(afterRound(
      afterSwallowing(untouched, giantStrength(29))), giantStrength(21))
    all {
      assert(strengthWithPotions(untouched, 12) == 12),
      assert(strengthWithPotions(hill, 12) == 21),
      assert(strengthWithPotions(hill, 21) == 21),
      assert(strengthWithPotions(hill, 24) == 24),
      assert(strengthWithPotions(hillThenStorm, 12) == 29),
      assert(strengthWithPotions(stormThenHill, 12) == 29),
      // The storm giant's hour is over one round before the hill giant's.
      assert(strengthWithPotions(afterRounds(stormThenHill, roundsPerHour - 1), 12) == 21),
      assert(strengthWithPotions(afterRounds(hill, roundsPerHour), 12) == 12),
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

  run test_the_latest_size_change_applies_and_an_earlier_one_comes_back = {
    val grown = afterSwallowing(untouched, growth)
    val shrunk = afterSwallowing(grown, diminution(1))
    val grownAfterShrinking = afterSwallowing(afterSwallowing(untouched, diminution(1)), growth)
    // A casting of Enlarge for a minute on a creature that a potion reduced.
    val castUpon = {
      val reduced = afterSwallowing(untouched, diminution(1))
      { ...reduced, effects:
        withLastingEffect(reduced.effects, SizeChange({ increases: true }), roundsPerMinute) }
    }
    all {
      assert(sizeSteps(untouched) == 0),
      assert(sizeSteps(grown) == 1),
      assert(sizeSteps(shrunk) == -1),
      // The growth wore off under the diminution, so nothing comes back.
      assert(sizeSteps(afterRounds(shrunk, roundsPerHour)) == 0),
      assert(sizeSteps(grownAfterShrinking) == 1),
      assert(sizeSteps(afterRounds(grownAfterShrinking, 10 * roundsPerMinute)) == -1),
      assert(sizeSteps(afterRounds(grownAfterShrinking, roundsPerHour)) == 0),
      assert(sizeSteps(castUpon) == 1),
      assert(sizeSteps(afterRounds(castUpon, roundsPerMinute)) == -1),
      assert(sizeSteps(afterSwallowing(grown, growth)) == 1),
      assert(sizeSteps(afterRounds(grown, 10 * roundsPerMinute - 1)) == 1),
      assert(sizeSteps(afterRounds(grown, 10 * roundsPerMinute)) == 0),
    }
  }

  run test_diminution_lasts_the_hours_its_die_shows = {
    all {
      assert(Set(1, 2, 3, 4).forall(rolled => rolledDurationIsLegal(rolled, 1, 4))),
      assert(Set(0, 5).forall(rolled => not(rolledDurationIsLegal(rolled, 1, 4)))),
      assert(Set(1, 2).forall(rolled => {
        val shrunk = afterSwallowing(untouched, diminution(rolled))
        and {
          sizeSteps(afterRounds(shrunk, rolled * roundsPerHour - 1)) == -1,
          sizeSteps(afterRounds(shrunk, rolled * roundsPerHour)) == 0,
        }
      })),
    }
  }

  run test_speed_gives_hastes_effects_for_a_minute = {
    val quick = afterSwallowing(untouched, speed)
    all {
      assert(speedWithPotions(quick, 30) == 60),
      assert(armorClassBonus(quick) == 2),
      assert(hasLastingEffect(quick, DexteritySaveAdvantage)),
      assert(actionsAddedAtOnce(untouched, speed) == 1),
      assert(additionalActions(afterRounds(quick, roundsPerMinute - 1)) == 1),
      // Nothing is left behind: no lethargy follows.
      assert(afterRounds(quick, roundsPerMinute) == untouched),
    }
  }

  run test_gaseous_form_lasts_an_hour_or_until_0_hit_points = {
    val misty = afterSwallowing(untouched, gaseousForm)
    all {
      assert(hasLastingEffect(afterRounds(misty, roundsPerHour - 1), MistForm)),
      assert(afterRounds(misty, roundsPerHour) == untouched),
      assert(afterDroppingToZeroHitPoints(misty) == untouched),
      assert(afterDroppingToZeroHitPoints(afterSwallowing(misty, flying))
        == afterSwallowing(untouched, flying)),
      assert(afterDying(misty) == untouched),
      // Attacks and spells end only the Invisible condition.
      assert(afterRecipientActs(misty) == misty),
    }
  }

  run test_a_creature_ends_gaseous_form_as_a_bonus_action = {
    val misty = afterSwallowing(untouched, gaseousForm)
    val turn = potionHolder.turn
    val spentTurn = { ...turn, bonusActionAvailable: false }
    val twice = afterSwallowing(afterSwallowing(afterRound(misty), flying), gaseousForm)
    all {
      assert(endOwnMistForm(turn, misty)
        == EndedOwnForm({ turn: spentTurn, recipient: untouched })),
      // Not on the turn whose Bonus Action drank the potion.
      assert(endOwnMistForm(spentTurn, misty) == NoOwnFormEnd),
      assert(endOwnMistForm(turn, afterSwallowing(untouched, flying)) == NoOwnFormEnd),
      // Of two potions, the later form ends.
      assert(endOwnMistForm(turn, twice) == EndedOwnForm({
        turn: spentTurn, recipient: afterSwallowing(afterRound(misty), flying),
      })),
    }
  }

  run test_gaseous_form_is_not_for_a_creature_held_in_its_true_form = {
    all {
      assert(potionIsFor(gaseousForm, false)),
      assert(not(potionIsFor(gaseousForm, true))),
      assert(potionIsFor(flying, true)),
    }
  }

  run test_speed_and_a_casting_of_haste_dont_add_up = {
    val hasted = { ...untouched, effects: hasteEffects.foldl(List(), (effects, effect) =>
      effects.append({ effect: effect, roundsLeft: roundsPerMinute })) }
    val both = afterSwallowing(afterRounds(hasted, 1), speed)
    all {
      assert(speedWithPotions(both, 30) == 60),
      assert(armorClassBonus(both) == 2),
      assert(additionalActions(both) == 1),
      assert(actionsAddedAtOnce(hasted, speed) == 0),
      // The casting ends first, and the potion's effects go on.
      assert(speedWithPotions(afterRounds(both, roundsPerMinute - 1), 30) == 60),
      assert(additionalActions(afterRounds(both, roundsPerMinute - 1)) == 1),
    }
  }
}
