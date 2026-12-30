module heroicInspirationWeaponDamageCoreExamples {
  import heroicInspirationRerollCore as Inspiration from "./heroic-inspiration-reroll-core"
  import heroicInspirationWeaponDamageCore.* from "./heroic-inspiration-weapon-damage-core"
  import attackDamageComposition as Attack from "./attack-damage-composition"
  import damageComponentAdjustments as Damage from "./damage-component-adjustments"

  pure val weaponGroup = { damageType: Damage::SlashingDamage, count: 2, sides: 6 }
  pure val riderGroup = { damageType: Damage::FireDamage, count: 1, sides: 6 }
  pure val facts: DamageRollFacts = {
    playerCharacter: true,
    inspiration: Inspiration::HeroicInspirationAvailable,
    groups: List(weaponGroup),
  }
  pure val original: RolledDamage = { groups: facts.groups, faces: List(List(5, 4)) }
  pure val awaitingOriginal = AwaitDamageRoll(facts)
  pure val awaitingChoice = stepDamageRoll(awaitingOriginal, RollDamage(original.faces)).phase
  pure val awaitingReplacement =
    stepDamageRoll(awaitingChoice, ChooseDamageDie({ groupIndex: 0, dieIndex: 0 })).phase

  run test_heroic_damage_decline_preserves_dice_and_inspiration = {
    val kept = stepDamageRoll(awaitingChoice, KeepDamageRoll)
    val expected = { roll: original, inspiration: Inspiration::HeroicInspirationAvailable }
    all {
      assert(awaitingChoice == AwaitDamageDieChoice(original)),
      assert(kept == { phase: ReadyDamageRoll(expected), settled: false }),
      assert(stepDamageRoll(kept.phase, SettleDamageRoll) ==
        { phase: SettledDamageRoll(expected), settled: true }),
    }
  }

  run test_heroic_damage_mandatory_lower_face_feeds_existing_damage_composition = {
    val accepted = stepDamageRoll(awaitingReplacement, RollReplacementDamageDie(1))
    val settled = stepDamageRoll(accepted.phase, SettleDamageRoll)
    match settled.phase {
      | SettledDamageRoll(roll) =>
          match damageDiceByType(roll.roll) {
            | DamageDiceByType(typed) => all {
                assert(settled.settled),
                assert(roll.roll == original.with("faces", List(List(1, 4)))),
                assert(roll.inspiration == Inspiration::NoHeroicInspiration),
                assert(Attack::damageAmountBeforeHitPoints({
                  attackKind: Attack::MeleeAttack,
                  damageType: Damage::SlashingDamage,
                  rolledDamage: Damage::damageAmountForType(typed, Damage::SlashingDamage),
                  damageModifier: 3,
                  targetAdjustments: Damage::noDamageAdjustmentFacts,
                  disposition: Attack::OrdinaryAttackDamage,
                }) == 8),
              }
            | InvalidDamageDice => assert(false)
          }
      | _ => assert(false)
    }
  }

  run test_heroic_damage_rejects_bad_plan_selection_and_replacement = all {
    assert(stepDamageRoll(awaitingOriginal, RollDamage(List(List(5)))).phase == awaitingOriginal),
    assert(stepDamageRoll(awaitingOriginal, RollDamage(List(List(7, 4)))).phase == awaitingOriginal),
    assert(stepDamageRoll(awaitingChoice, ChooseDamageDie({ groupIndex: -1, dieIndex: 0 })).phase == awaitingChoice),
    assert(stepDamageRoll(awaitingChoice, ChooseDamageDie({ groupIndex: 0, dieIndex: 2 })).phase == awaitingChoice),
    assert(stepDamageRoll(awaitingReplacement, RollReplacementDamageDie(0)).phase == awaitingReplacement),
    assert(stepDamageRoll(awaitingReplacement, RollReplacementDamageDie(7)).phase == awaitingReplacement),
    assert(stepDamageRoll(awaitingReplacement, KeepDamageRoll).phase == awaitingReplacement),
    assert(not(stepDamageRoll(awaitingReplacement, SettleDamageRoll).settled)),
  }

  run test_heroic_damage_same_size_groups_keep_their_damage_type_and_position = {
    val groups = List(weaponGroup, riderGroup)
    val start = AwaitDamageRoll(facts.with("groups", groups))
    val choice = stepDamageRoll(start, RollDamage(List(List(5, 4), List(5)))).phase
    val pending = stepDamageRoll(choice, ChooseDamageDie({ groupIndex: 1, dieIndex: 0 })).phase
    val settled = stepDamageRoll(stepDamageRoll(pending, RollReplacementDamageDie(2)).phase, SettleDamageRoll)
    match settled.phase {
      | SettledDamageRoll(roll) =>
          match damageDiceByType(roll.roll) {
            | DamageDiceByType(typed) => all {
                assert(roll.roll.groups == groups),
                assert(roll.roll.faces == List(List(5, 4), List(2))),
                assert(Damage::damageAmountForType(typed, Damage::SlashingDamage) == 9),
                assert(Damage::damageAmountForType(typed, Damage::FireDamage) == 2),
              }
            | InvalidDamageDice => assert(false)
          }
      | _ => assert(false)
    }
  }

  run test_heroic_damage_uses_selected_groups_die_size = {
    val groups = List(weaponGroup, riderGroup.with("sides", 8))
    val start = AwaitDamageRoll(facts.with("groups", groups))
    val choice = stepDamageRoll(start, RollDamage(List(List(5, 4), List(5)))).phase
    val pending = stepDamageRoll(choice, ChooseDamageDie({ groupIndex: 1, dieIndex: 0 })).phase
    assert(stepDamageRoll(pending, RollReplacementDamageDie(8)).phase ==
      ReadyDamageRoll({
        roll: { groups: groups, faces: List(List(5, 4), List(8)) },
        inspiration: Inspiration::NoHeroicInspiration,
      }))
  }

  run test_heroic_damage_malformed_retained_pending_is_unchanged = {
    val badGroup = AwaitReplacementDamageDie({ original: original, position: { groupIndex: 5, dieIndex: 0 } })
    val badDie = AwaitReplacementDamageDie({ original: original, position: { groupIndex: 0, dieIndex: -1 } })
    val missingFaces = AwaitReplacementDamageDie({
      original: original.with("faces", List()),
      position: { groupIndex: 0, dieIndex: 0 },
    })
    all {
      assert(stepDamageRoll(badGroup, RollReplacementDamageDie(3)) == { phase: badGroup, settled: false }),
      assert(stepDamageRoll(badDie, RollReplacementDamageDie(3)) == { phase: badDie, settled: false }),
      assert(stepDamageRoll(missingFaces, RollReplacementDamageDie(3)) == { phase: missingFaces, settled: false }),
    }
  }

  run test_heroic_damage_replay_cannot_spend_or_settle_twice = {
    val accepted = stepDamageRoll(awaitingReplacement, RollReplacementDamageDie(2)).phase
    val settled = stepDamageRoll(accepted, SettleDamageRoll)
    all {
      assert(settled.settled),
      assert(stepDamageRoll(accepted, RollReplacementDamageDie(6)) == { phase: accepted, settled: false }),
      assert(stepDamageRoll(settled.phase, RollReplacementDamageDie(6)) == { phase: settled.phase, settled: false }),
      assert(stepDamageRoll(settled.phase, SettleDamageRoll) == { phase: settled.phase, settled: false }),
    }
  }

  // The same attack can go on to a saving throw of its attacker (Deflect Attacks).
  pure def saveRerollAfterDamage(phase: DamageRollPhase): bool =
    match phase {
      | ReadyDamageRoll(damage) => Inspiration::resolveHeroicInspirationD20Reroll({
          playerCharacter: true,
          inspiration: damage.inspiration,
          originalD20: 2,
          rolledD20s: Inspiration::OneD20,
          decision: Inspiration::HeroicInspirationD20RerollSelected({ replacementD20: 15 }),
        }).admitted
      | _ => false
    }

  run test_heroic_damage_reroll_leaves_no_inspiration_for_a_later_save = all {
    assert(not(saveRerollAfterDamage(stepDamageRoll(awaitingReplacement, RollReplacementDamageDie(1)).phase))),
    assert(saveRerollAfterDamage(stepDamageRoll(awaitingChoice, KeepDamageRoll).phase)),
  }

  run test_heroic_damage_requires_player_character_and_available_inspiration = {
    val empty: RolledDamage = { groups: List(), faces: List() }
    all {
      assert(stepDamageRoll(AwaitDamageRoll(facts.with("playerCharacter", false)), RollDamage(original.faces)).phase ==
        ReadyDamageRoll({ roll: original, inspiration: Inspiration::HeroicInspirationAvailable })),
      assert(stepDamageRoll(AwaitDamageRoll(facts.with("inspiration", Inspiration::NoHeroicInspiration)), RollDamage(original.faces)).phase ==
        ReadyDamageRoll({ roll: original, inspiration: Inspiration::NoHeroicInspiration })),
      assert(stepDamageRoll(AwaitDamageRoll(facts.with("groups", List())), RollDamage(List())).phase ==
        ReadyDamageRoll({ roll: empty, inspiration: Inspiration::HeroicInspirationAvailable })),
    }
  }
}
