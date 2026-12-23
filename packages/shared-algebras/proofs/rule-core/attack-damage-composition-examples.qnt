// -*- mode: Bluespec; -*-

// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.light-extra-attack-damage-ability-modifier

module attackDamageCompositionExamples {
  import hitPointDamage.* from "./hit-point-damage"
  import zeroHitPointLifecycle.* from "./zero-hit-point-lifecycle"
  import hitPointRecovery.* from "./hit-point-recovery"
  import damageComponentAdjustments.* from "./damage-component-adjustments"
  import d20TestRollMode.* from "./d20-test-roll-mode"
  import attackRollDamageDiceCore.* from "./attack-roll-damage-dice-core"
  import attackDamageComposition.* from "./attack-damage-composition"

  run test_versatile_weapon_uses_its_two_handed_die_only_for_a_two_handed_melee_attack = {
    val longsword = {
      damageDieSize: 8,
      versatile: VersatileDamageDie(10),
      grip: OneHandedGrip,
      meleeAttack: true,
    }
    all {
      assert(weaponAttackDamageDieSize(longsword) == 8),
      assert(weaponAttackDamageDieSize(longsword.with("grip", TwoHandedGrip)) == 10),
      assert(weaponAttackDamageDieSize(
        longsword.with("grip", TwoHandedGrip).with("meleeAttack", false)
      ) == 8),
    }
  }

  run test_weapon_without_versatile_keeps_its_die_with_either_grip = {
    val greataxe = {
      damageDieSize: 12,
      versatile: NotVersatile,
      grip: TwoHandedGrip,
      meleeAttack: true,
    }
    all {
      assert(weaponAttackDamageDieSize(greataxe) == 12),
      assert(weaponAttackDamageDieSize(greataxe.with("grip", OneHandedGrip)) == 12),
    }
  }

  run test_two_handed_grip_holds_both_hands = all {
    assert(weaponGripHandsHeld(OneHandedGrip) == 1),
    assert(weaponGripHandsHeld(TwoHandedGrip) == 2),
  }

  pure val noAttackRollModeSources: D20TestRollModeSources = {
    advantage: false,
    disadvantage: false,
  }

  pure val advantageAttackRollModeSources: D20TestRollModeSources = {
    advantage: true,
    disadvantage: false,
  }

  pure def meleeTargetRangeFacts(distanceFeet: int): AttackTargetRangeFacts = {
    capability: MeleeReachRangeCapability({ reachFeet: 5 }),
    distanceFeet: distanceFeet,
  }

  pure def rangedTargetRangeFacts(distanceFeet: int): AttackTargetRangeFacts = {
    capability: NormalAndLongRangedRangeCapability({
      normalRangeFeet: 30,
      longRangeFeet: 120,
    }),
    distanceFeet: distanceFeet,
  }

  pure def rangedAttackWithRangeFacts(
    targetRangeFacts: AttackTargetRangeFacts,
    rollModeSources: D20TestRollModeSources,
  ): AttackProcedureResult =
    resolveAttackProcedure(
      ActionAvailable,
      targetRangeFacts,
      { naturalD20: 12, total: 17, armorClass: 15, criticalThreshold: 20 },
      rollModeSources,
      {
        kind: PlayerCharacter,
        hitPoints: 10,
        hitPointMaximum: 12,
        temporaryHitPoints: 0,
        dead: false,
        unconscious: false,
      },
      resetDeathSavingThrowLifecycle,
      {
        attackKind: RangedAttack,
        damageType: PiercingDamage,
        rolledDamage: 4,
        damageModifier: 0,
        targetAdjustments: noDamageAdjustmentFacts,
        disposition: OrdinaryAttackDamage,
      }
    )

  pure def rangedAttackAtDistance(
    distanceFeet: int,
    rollModeSources: D20TestRollModeSources,
  ): AttackProcedureResult =
    rangedAttackWithRangeFacts(
      rangedTargetRangeFacts(distanceFeet),
      rollModeSources,
    )

  run test_attack_roll_admits_high_totals_and_armor_class = {
    val roll = { naturalD20: 17, total: 41, armorClass: 41, criticalThreshold: 20 }
    all {
      assert(legalAttackRollProcedureFacts(roll)),
      assert(resolveAttackRoll(roll) == NormalHit),
      assert(resolveAttackRoll(roll.with("armorClass", 42)) == Miss),
    }
  }

  run test_negative_adjusted_attack_total_is_a_miss = {
    val roll = { naturalD20: 2, total: -1, armorClass: 10, criticalThreshold: 20 }
    all {
      assert(legalAttackRollProcedureFacts(roll)),
      assert(resolveAttackRoll(roll) == Miss),
    }
  }

  run test_natural_one_misses_regardless_of_total = {
    val outcome = resolveAttackRoll({
      naturalD20: 1,
      total: 40,
      armorClass: 10,
      criticalThreshold: 20,
    })
    all {
      assert(not(attackRollOutcomeHits(outcome))),
      assert(outcome == Miss),
    }
  }

  run test_natural_twenty_hits_and_is_critical = {
    val outcome = resolveAttackRoll({
      naturalD20: 20,
      total: 1,
      armorClass: 30,
      criticalThreshold: 20,
    })
    all {
      assert(outcome == CriticalHit),
    }
  }

  run test_critical_threshold_nineteen_hits_and_is_critical = {
    val outcome = resolveAttackRoll({
      naturalD20: 19,
      total: 1,
      armorClass: 30,
      criticalThreshold: 19,
    })
    all {
      assert(outcome == CriticalHit),
    }
  }

  run test_adjacent_unconscious_attack_roll_hit_is_critical = {
    val outcome = resolveAttackRollAgainstTarget(
      {
        naturalD20: 10,
        total: 20,
        armorClass: 19,
        criticalThreshold: 20,
      },
      { paralyzed: false, unconscious: true, distanceFeet: 5 },
    )
    all {
      assert(outcome == CriticalHit),
    }
  }

  run test_nonadjacent_unconscious_attack_roll_hit_is_not_critical = {
    val outcome = resolveAttackRollAgainstTarget(
      {
        naturalD20: 10,
        total: 20,
        armorClass: 19,
        criticalThreshold: 20,
      },
      { paralyzed: false, unconscious: true, distanceFeet: 10 },
    )
    all {
      assert(outcome == NormalHit),
    }
  }

  run test_adjacent_paralyzed_attack_roll_hit_is_critical = {
    val outcome = resolveAttackRollAgainstTarget(
      {
        naturalD20: 10,
        total: 20,
        armorClass: 19,
        criticalThreshold: 20,
      },
      { paralyzed: true, unconscious: false, distanceFeet: 5 },
    )
    all {
      assert(outcome == CriticalHit),
    }
  }

  run test_nonadjacent_paralyzed_attack_roll_hit_is_not_critical = {
    val outcome = resolveAttackRollAgainstTarget(
      {
        naturalD20: 10,
        total: 20,
        armorClass: 19,
        criticalThreshold: 20,
      },
      { paralyzed: true, unconscious: false, distanceFeet: 10 },
    )
    all {
      assert(outcome == NormalHit),
    }
  }

  run test_critical_damage_requires_doubled_dice_count = {
    all {
      assert(damageDiceCountMatchesCritical(1, 1, false)),
      assert(damageDiceCountMatchesCritical(1, 2, true)),
      assert(not(damageDiceCountMatchesCritical(1, 1, true))),
    }
  }

  run test_light_property_extra_attack_damage_modifier_respects_two_weapon_fighting = {
    all {
      assert(
        lightPropertyExtraAttackDamageModifier(
          3,
          LightExtraAttackNoExistingDamageAbilityModifier,
          false,
          DeclineLightExtraAttackDamageAbilityModifier
        ) == 0
      ),
      assert(
        lightPropertyExtraAttackDamageModifier(
          0,
          LightExtraAttackNoExistingDamageAbilityModifier,
          false,
          DeclineLightExtraAttackDamageAbilityModifier
        ) == 0
      ),
      assert(
        lightPropertyExtraAttackDamageModifier(
          -1,
          LightExtraAttackNoExistingDamageAbilityModifier,
          false,
          DeclineLightExtraAttackDamageAbilityModifier
        ) == -1
      ),
      assert(
        lightPropertyExtraAttackDamageModifier(
          3,
          LightExtraAttackExistingDamageAbilityModifier(2),
          false,
          DeclineLightExtraAttackDamageAbilityModifier
        ) == 0
      ),
      assert(
        lightPropertyExtraAttackDamageModifier(
          3,
          LightExtraAttackExistingDamageAbilityModifier(-2),
          false,
          DeclineLightExtraAttackDamageAbilityModifier
        ) == -2
      ),
      assert(
        lightPropertyExtraAttackDamageAbilityModifierChoiceRequired(
          3,
          LightExtraAttackNoExistingDamageAbilityModifier,
          true
        )
      ),
      assert(not(
        lightPropertyExtraAttackDamageAbilityModifierChoiceRequired(
          3,
          LightExtraAttackExistingDamageAbilityModifier(2),
          true
        )
      )),
      assert(
        lightPropertyExtraAttackDamageModifier(
          3,
          LightExtraAttackNoExistingDamageAbilityModifier,
          true,
          ApplyLightExtraAttackDamageAbilityModifier
        ) == 3
      ),
      assert(
        lightPropertyExtraAttackDamageModifier(
          3,
          LightExtraAttackNoExistingDamageAbilityModifier,
          true,
          DeclineLightExtraAttackDamageAbilityModifier
        ) == 0
      ),
      assert(
        lightPropertyExtraAttackDamageModifier(
          3,
          LightExtraAttackExistingDamageAbilityModifier(2),
          true,
          DeclineLightExtraAttackDamageAbilityModifier
        ) == 2
      ),
      assert(
        lightPropertyExtraAttackDamageAmount(
          4,
          3,
          LightExtraAttackNoExistingDamageAbilityModifier,
          false,
          DeclineLightExtraAttackDamageAbilityModifier
        ) == 4
      ),
      assert(
        lightPropertyExtraAttackDamageAmount(
          4,
          -1,
          LightExtraAttackNoExistingDamageAbilityModifier,
          false,
          DeclineLightExtraAttackDamageAbilityModifier
        ) == 3
      ),
      assert(
        lightPropertyExtraAttackDamageAmount(
          4,
          3,
          LightExtraAttackExistingDamageAbilityModifier(2),
          false,
          DeclineLightExtraAttackDamageAbilityModifier
        ) == 4
      ),
      assert(
        lightPropertyExtraAttackDamageAmount(
          4,
          3,
          LightExtraAttackExistingDamageAbilityModifier(-2),
          false,
          DeclineLightExtraAttackDamageAbilityModifier
        ) == 2
      ),
      assert(
        lightPropertyExtraAttackDamageAmount(
          4,
          3,
          LightExtraAttackNoExistingDamageAbilityModifier,
          true,
          ApplyLightExtraAttackDamageAbilityModifier
        ) == 7
      ),
      assert(
        lightPropertyExtraAttackDamageAmount(
          4,
          3,
          LightExtraAttackNoExistingDamageAbilityModifier,
          true,
          DeclineLightExtraAttackDamageAbilityModifier
        ) == 4
      ),
      assert(
        lightPropertyExtraAttackDamageAmount(
          4,
          3,
          LightExtraAttackExistingDamageAbilityModifier(2),
          true,
          DeclineLightExtraAttackDamageAbilityModifier
        ) == 6
      ),
    }
  }

  run test_ordinary_attack_damage_composes_adjustments_and_hp_damage = {
    val result = resolveAttackProcedure(
      ActionAvailable,
      meleeTargetRangeFacts(5),
      { naturalD20: 12, total: 17, armorClass: 15, criticalThreshold: 20 },
      noAttackRollModeSources,
      {
        kind: PlayerCharacter,
        hitPoints: 10,
        hitPointMaximum: 12,
        temporaryHitPoints: 2,
        dead: false,
        unconscious: false,
      },
      resetDeathSavingThrowLifecycle,
      {
        attackKind: MeleeAttack,
        damageType: SlashingDamage,
        rolledDamage: 4,
        damageModifier: 0,
        targetAdjustments: noDamageAdjustmentFacts,
        disposition: OrdinaryAttackDamage,
      }
    )
    all {
      assert(result.actionQuota == ActionSpent),
      assert(result.attackRollOutcome == NormalHit),
      assert(result.damageResult.vitals.hitPoints == 8),
      assert(result.damageResult.vitals.temporaryHitPoints == 0),
      assert(legalHitPointRecoveryState(
        result.damageResult.vitals,
        result.damageResult.deathSavingThrows,
        result.damageResult.positiveHitPointUnconsciousRecovery
      )),
    }
  }

  run test_adjacent_unconscious_ordinary_attack_hit_is_critical = {
    val result = resolveAttackProcedure(
      ActionAvailable,
      meleeTargetRangeFacts(5),
      { naturalD20: 10, total: 17, armorClass: 15, criticalThreshold: 20 },
      noAttackRollModeSources,
      {
        kind: PlayerCharacter,
        hitPoints: 6,
        hitPointMaximum: 12,
        temporaryHitPoints: 0,
        dead: false,
        unconscious: true,
      },
      resetDeathSavingThrowLifecycle,
      {
        attackKind: MeleeAttack,
        damageType: SlashingDamage,
        rolledDamage: 4,
        damageModifier: 0,
        targetAdjustments: noDamageAdjustmentFacts,
        disposition: OrdinaryAttackDamage,
      }
    )
    all {
      assert(result.actionQuota == ActionSpent),
      assert(result.attackRollOutcome == CriticalHit),
    }
  }

  run test_missed_attack_spends_action_without_damage = {
    val vitals = {
      kind: PlayerCharacter,
      hitPoints: 10,
      hitPointMaximum: 12,
      temporaryHitPoints: 0,
      dead: false,
      unconscious: false,
    }
    val result = resolveAttackProcedure(
      ActionAvailable,
      meleeTargetRangeFacts(5),
      { naturalD20: 2, total: 8, armorClass: 15, criticalThreshold: 20 },
      noAttackRollModeSources,
      vitals,
      resetDeathSavingThrowLifecycle,
      {
        attackKind: MeleeAttack,
        damageType: SlashingDamage,
        rolledDamage: 8,
        damageModifier: 0,
        targetAdjustments: noDamageAdjustmentFacts,
        disposition: OrdinaryAttackDamage,
      }
    )
    all {
      assert(result.actionQuota == ActionSpent),
      assert(result.attackRollOutcome == Miss),
      assert(result.damageResult.vitals == vitals),
    }
  }

  run test_out_of_range_attack_does_not_spend_action = {
    val result = resolveAttackProcedure(
      ActionAvailable,
      meleeTargetRangeFacts(100),
      { naturalD20: 12, total: 17, armorClass: 15, criticalThreshold: 20 },
      noAttackRollModeSources,
      {
        kind: PlayerCharacter,
        hitPoints: 10,
        hitPointMaximum: 12,
        temporaryHitPoints: 0,
        dead: false,
        unconscious: false,
      },
      resetDeathSavingThrowLifecycle,
      {
        attackKind: MeleeAttack,
        damageType: SlashingDamage,
        rolledDamage: 8,
        damageModifier: 0,
        targetAdjustments: noDamageAdjustmentFacts,
        disposition: OrdinaryAttackDamage,
      }
    )
    assert(result.actionQuota == ActionAvailable)
  }

  run test_melee_knock_out_disposition_composes_qcore3 = {
    val result = resolveAttackProcedure(
      ActionAvailable,
      meleeTargetRangeFacts(5),
      { naturalD20: 12, total: 17, armorClass: 15, criticalThreshold: 20 },
      noAttackRollModeSources,
      {
        kind: MonsterCreature,
        hitPoints: 4,
        hitPointMaximum: 10,
        temporaryHitPoints: 0,
        dead: false,
        unconscious: false,
      },
      resetDeathSavingThrowLifecycle,
      {
        attackKind: MeleeAttack,
        damageType: SlashingDamage,
        rolledDamage: 4,
        damageModifier: 0,
        targetAdjustments: noDamageAdjustmentFacts,
        disposition: KnockOutAttackDamage,
      }
    )
    all {
      assert(result.damageResult.vitals.hitPoints == 1),
      assert(not(result.damageResult.vitals.dead)),
      assert(result.damageResult.vitals.unconscious),
      assert(result.damageResult.positiveHitPointUnconsciousRecovery == EndsWhenHitPointsRegained),
    }
  }

  run test_ranged_knock_out_disposition_is_not_legal = {
    val vitals = {
      kind: MonsterCreature,
      hitPoints: 4,
      hitPointMaximum: 10,
      temporaryHitPoints: 0,
      dead: false,
      unconscious: false,
    }
    val facts = {
      attackKind: RangedAttack,
      damageType: SlashingDamage,
      rolledDamage: 4,
      damageModifier: 0,
      targetAdjustments: noDamageAdjustmentFacts,
      disposition: KnockOutAttackDamage,
    }
    assert(not(attackDamageDispositionIsLegal(vitals, damageAmountBeforeHitPoints(facts), facts)))
  }

  run test_attack_at_normal_range_endpoint_has_normal_roll_mode = {
    val rangeResolution = resolveAttackRangeFacts(
      RangedAttack,
      rangedTargetRangeFacts(30),
    )
    val result = rangedAttackAtDistance(30, noAttackRollModeSources)
    all {
      assert(rangeResolution == AttackRangeResolved({ band: WithinNormalRange })),
      assert(result.attackRollMode == NormalD20TestRoll),
      assert(result.actionQuota == ActionSpent),
    }
  }

  run test_single_ranged_capability_admits_its_endpoint_without_disadvantage = {
    val rangeFacts: AttackTargetRangeFacts = {
      capability: SingleRangedRangeCapability({ rangeFeet: 30 }),
      distanceFeet: 30,
    }
    val rangeResolution = resolveAttackRangeFacts(RangedAttack, rangeFacts)
    val result = rangedAttackWithRangeFacts(rangeFacts, noAttackRollModeSources)
    all {
      assert(rangeResolution == AttackRangeResolved({ band: WithinSingleRange })),
      assert(result.attackRollMode == NormalD20TestRoll),
      assert(result.actionQuota == ActionSpent),
    }
  }

  run test_attack_beyond_normal_range_has_disadvantage = {
    val rangeResolution = resolveAttackRangeFacts(
      RangedAttack,
      rangedTargetRangeFacts(60),
    )
    val result = rangedAttackAtDistance(60, noAttackRollModeSources)
    all {
      assert(rangeResolution == AttackRangeResolved({ band: WithinLongRange })),
      assert(result.attackRollMode == DisadvantageD20TestRoll),
      assert(result.actionQuota == ActionSpent),
    }
  }

  run test_attack_at_long_range_endpoint_has_disadvantage = {
    val rangeResolution = resolveAttackRangeFacts(
      RangedAttack,
      rangedTargetRangeFacts(120),
    )
    val result = rangedAttackAtDistance(120, noAttackRollModeSources)
    all {
      assert(rangeResolution == AttackRangeResolved({ band: WithinLongRange })),
      assert(result.attackRollMode == DisadvantageD20TestRoll),
      assert(result.actionQuota == ActionSpent),
    }
  }

  run test_attack_beyond_long_range_is_not_admitted = {
    val rangeResolution = resolveAttackRangeFacts(
      RangedAttack,
      rangedTargetRangeFacts(121),
    )
    val result = rangedAttackAtDistance(121, noAttackRollModeSources)
    all {
      assert(rangeResolution == AttackRangeResolved({ band: BeyondRange })),
      assert(not(legalAttackTargetFact(RangedAttack, rangeResolution))),
      assert(result.actionQuota == ActionAvailable),
    }
  }

  run test_long_range_disadvantage_cancels_with_advantage = {
    val result = rangedAttackAtDistance(60, advantageAttackRollModeSources)
    assert(result.attackRollMode == NormalD20TestRoll)
  }

  pure val dyingTarget: CreatureVitals = {
    kind: PlayerCharacter,
    hitPoints: 0,
    hitPointMaximum: 12,
    temporaryHitPoints: 0,
    dead: false,
    unconscious: true,
  }

  pure def ordinaryDamageFacts(attackKind: AttackKind, rolledDamage: int): AttackDamageProcedureFacts = {
    attackKind: attackKind,
    damageType: SlashingDamage,
    rolledDamage: rolledDamage,
    damageModifier: 0,
    targetAdjustments: noDamageAdjustmentFacts,
    disposition: OrdinaryAttackDamage,
  }

  run test_adjacent_hit_on_a_dying_target_adds_two_failures = {
    val result = resolveAttackProcedure(
      ActionAvailable,
      meleeTargetRangeFacts(5),
      { naturalD20: 10, total: 17, armorClass: 15, criticalThreshold: 20 },
      noAttackRollModeSources,
      dyingTarget,
      Dying({ successes: 1, failures: 0 }),
      ordinaryDamageFacts(MeleeAttack, 4),
    )
    all {
      assert(result.actionQuota == ActionSpent),
      assert(result.attackRollOutcome == CriticalHit),
      assert(result.damageResult.vitals.hitPoints == 0),
      assert(not(result.damageResult.vitals.dead)),
      assert(result.damageResult.deathSavingThrows == Dying({ successes: 1, failures: 2 })),
      assert(legalHitPointRecoveryState(
        result.damageResult.vitals,
        result.damageResult.deathSavingThrows,
        result.damageResult.positiveHitPointUnconsciousRecovery
      )),
    }
  }

  run test_distant_hit_on_a_stable_target_adds_one_failure = {
    val result = resolveAttackProcedure(
      ActionAvailable,
      rangedTargetRangeFacts(30),
      { naturalD20: 10, total: 17, armorClass: 15, criticalThreshold: 20 },
      noAttackRollModeSources,
      dyingTarget,
      Stable,
      ordinaryDamageFacts(RangedAttack, 4),
    )
    all {
      assert(result.actionQuota == ActionSpent),
      assert(result.attackRollOutcome == NormalHit),
      assert(result.damageResult.deathSavingThrows == Dying({ successes: 0, failures: 1 })),
    }
  }

  run test_hit_on_a_dying_target_for_its_maximum_kills = {
    val result = resolveAttackProcedure(
      ActionAvailable,
      rangedTargetRangeFacts(30),
      { naturalD20: 10, total: 17, armorClass: 15, criticalThreshold: 20 },
      noAttackRollModeSources,
      dyingTarget,
      resetDeathSavingThrowLifecycle,
      ordinaryDamageFacts(RangedAttack, 12),
    )
    all {
      assert(result.damageResult.vitals.dead),
      assert(result.damageResult.deathSavingThrows == Dead),
    }
  }

  run test_knock_out_needs_a_target_with_hit_points = {
    val facts = ordinaryDamageFacts(MeleeAttack, 4).with("disposition", KnockOutAttackDamage)
    val result = resolveAttackProcedure(
      ActionAvailable,
      meleeTargetRangeFacts(5),
      { naturalD20: 10, total: 17, armorClass: 15, criticalThreshold: 20 },
      noAttackRollModeSources,
      dyingTarget,
      resetDeathSavingThrowLifecycle,
      facts,
    )
    all {
      assert(not(attackDamageDispositionIsLegal(dyingTarget, 4, facts))),
      assert(result.actionQuota == ActionAvailable),
      assert(result.damageResult.vitals == dyingTarget),
      assert(result.damageResult.deathSavingThrows == resetDeathSavingThrowLifecycle),
    }
  }

  run test_a_lifecycle_that_disagrees_with_the_target_is_not_admitted = {
    val woundedMonster: CreatureVitals = {
      kind: MonsterCreature,
      hitPoints: 7,
      hitPointMaximum: 12,
      temporaryHitPoints: 0,
      dead: false,
      unconscious: false,
    }
    val woundedCharacter = woundedMonster.with("kind", PlayerCharacter)
    val monsterAttack = resolveAttackProcedure(
      ActionAvailable,
      meleeTargetRangeFacts(5),
      { naturalD20: 10, total: 17, armorClass: 15, criticalThreshold: 20 },
      noAttackRollModeSources,
      woundedMonster,
      Dying({ successes: 0, failures: 2 }),
      ordinaryDamageFacts(MeleeAttack, 2),
    )
    val characterAttack = resolveAttackProcedure(
      ActionAvailable,
      meleeTargetRangeFacts(5),
      { naturalD20: 10, total: 17, armorClass: 15, criticalThreshold: 20 },
      noAttackRollModeSources,
      woundedCharacter,
      Stable,
      ordinaryDamageFacts(MeleeAttack, 2),
    )
    all {
      assert(not(attackTargetCanTakeDamage(woundedMonster, Dying({ successes: 0, failures: 2 })))),
      assert(not(attackTargetCanTakeDamage(woundedCharacter, Stable))),
      assert(attackTargetCanTakeDamage(woundedMonster, resetDeathSavingThrowLifecycle)),
      assert(monsterAttack.actionQuota == ActionAvailable),
      assert(monsterAttack.damageResult.vitals == woundedMonster),
      assert(characterAttack.actionQuota == ActionAvailable),
      assert(characterAttack.damageResult.vitals == woundedCharacter),
    }
  }
}
