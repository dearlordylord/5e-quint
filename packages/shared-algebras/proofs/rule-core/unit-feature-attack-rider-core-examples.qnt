// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.attack-damage-die-floor

module unitFeatureAttackRiderCoreExamples {
  import unitFeatureWeaponDamageProofFixtures.* from "./unit-feature-weapon-damage-proof-fixtures"
  import attackRollDamageDiceCore.* from "./attack-roll-damage-dice-core"
  import attackDamageComposition.* from "./attack-damage-composition"
  import damageComponentAdjustments.* from "./damage-component-adjustments"
  import unitFeatureAttackRiderCore.* from "./unit-feature-attack-rider-core"
  import unitFeatureWeaponDamageDiceRollChoiceCore.* from "./unit-feature-weapon-damage-dice-roll-choice-core"

  run test_champion_improved_critical_is_weapon_or_unarmed_threshold_nineteen_fact = {
    val weaponOutcome = resolveAttackRoll({
      naturalD20: 19,
      total: 1,
      armorClass: 30,
      criticalThreshold: attackCriticalThreshold({ attackForm: ChampionWeaponAttack, tier: ImprovedCriticalTier }),
    })
    val unarmedOutcome = resolveAttackRoll({
      naturalD20: 19,
      total: 1,
      armorClass: 30,
      criticalThreshold: attackCriticalThreshold({ attackForm: ChampionUnarmedStrikeAttack, tier: ImprovedCriticalTier }),
    })
    val nonEligibleAttackOutcome = resolveAttackRoll({
      naturalD20: 19,
      total: 1,
      armorClass: 30,
      criticalThreshold: attackCriticalThreshold({ attackForm: ChampionWeaponAttack, tier: StandardCriticalTier }),
    })
    all {
      assert(weaponOutcome == CriticalHit),
      assert(unarmedOutcome == CriticalHit),
      assert(nonEligibleAttackOutcome == Miss),
    }
  }

  run test_champion_superior_critical_admits_weapon_and_unarmed_attack_rolls = {
    Set(ChampionWeaponAttack, ChampionUnarmedStrikeAttack).forall(attackForm => {
      val profile = { attackForm: attackForm, tier: SuperiorCriticalTier }
      val threshold = attackCriticalThreshold(profile)
      val naturalEighteen = {
        naturalD20: 18,
        total: 18,
        armorClass: 30,
      }
      val resolution = resolveProfiledAttackRoll(naturalEighteen, profile)
      all {
        assert(threshold == 18),
        assert(resolution == ProfiledAttackRollResolved(CriticalHit)),
        assert(match resolution {
          | InvalidProfiledAttackRoll => false
          | ProfiledAttackRollResolved(outcome) =>
              criticalDamageDiceCount(2, attackRollOutcomeIsCriticalHit(outcome)) == 4
        }),
        assert(resolveProfiledAttackRoll({ ...naturalEighteen, naturalD20: 17 }, profile) == ProfiledAttackRollResolved(Miss)),
        assert(resolveProfiledAttackRoll({ ...naturalEighteen, naturalD20: 17, total: 30 }, profile) == ProfiledAttackRollResolved(NormalHit)),
        assert(resolveProfiledAttackRoll({ ...naturalEighteen, naturalD20: 1, total: 30 }, profile) == ProfiledAttackRollResolved(Miss)),
      }
    })
  }

  run test_superior_critical_leaves_ordinary_attack_roll_admission_intact = {
    val naturalEighteen = { naturalD20: 18, total: 18, armorClass: 30 }
    val improved = { attackForm: ChampionWeaponAttack, tier: ImprovedCriticalTier }
    val standard = { attackForm: ChampionWeaponAttack, tier: StandardCriticalTier }
    val priorProfiles = Set(improved, standard).forall(profile => {
      val facts = {
        naturalD20: naturalEighteen.naturalD20,
        total: naturalEighteen.total,
        armorClass: naturalEighteen.armorClass,
        criticalThreshold: attackCriticalThreshold(profile),
      }
      all {
        assert(legalAttackRollProcedureFacts(facts)),
        assert(resolveAttackRoll(facts) == Miss),
        assert(resolveProfiledAttackRoll(naturalEighteen, profile) == ProfiledAttackRollResolved(Miss)),
        assert(resolveAttackRoll({ ...facts, total: 30 }) == NormalHit),
      }
    })
    all {
      priorProfiles,
      assert(not(legalAttackRollProcedureFacts({ naturalD20: 18, total: 18, armorClass: 30, criticalThreshold: 18 }))),
      assert(resolveProfiledAttackRoll(
        { ...naturalEighteen, naturalD20: 0 },
        standard,
      ) == InvalidProfiledAttackRoll),
      assert(not(legalAttackRollProcedureFacts({ naturalD20: 18, total: 18, armorClass: 30, criticalThreshold: 17 }))),
      assert(not(legalAttackRollProcedureFacts({ naturalD20: 18, total: 18, armorClass: 30, criticalThreshold: 21 }))),
    }
  }

  run test_sneak_attack_uses_attack_roll_weapon_and_once_per_turn_facts = {
    val result = resolveSneakAttack({
      hitWithAttackRoll: true,
      weaponKind: FinesseWeapon,
      hasAdvantage: true,
      hasDisadvantage: false,
      allyWithinFiveFeet: false,
      allyIncapacitated: false,
      usedThisTurn: false,
      rogueLevel: 5,
      weaponDamageType: SlashingDamage,
    })
    val repeated = resolveSneakAttack({
      hitWithAttackRoll: true,
      weaponKind: FinesseWeapon,
      hasAdvantage: true,
      hasDisadvantage: false,
      allyWithinFiveFeet: false,
      allyIncapacitated: false,
      usedThisTurn: result.usedThisTurn,
      rogueLevel: 5,
      weaponDamageType: SlashingDamage,
    })
    all {
      assert(result.admitted),
      assert(result.damageDice == 3),
      assert(result.damageType == SlashingDamage),
      assert(result.usedThisTurn),
      assert(not(repeated.admitted)),
    }
  }

  run test_sneak_attack_ally_branch_requires_no_disadvantage_and_active_ally = {
    val admitted = resolveSneakAttack({
      hitWithAttackRoll: true,
      weaponKind: RangedWeapon,
      hasAdvantage: false,
      hasDisadvantage: false,
      allyWithinFiveFeet: true,
      allyIncapacitated: false,
      usedThisTurn: false,
      rogueLevel: 7,
      weaponDamageType: PoisonDamage,
    })
    val blocked = resolveSneakAttack({
      hitWithAttackRoll: true,
      weaponKind: RangedWeapon,
      hasAdvantage: false,
      hasDisadvantage: true,
      allyWithinFiveFeet: true,
      allyIncapacitated: false,
      usedThisTurn: false,
      rogueLevel: 7,
      weaponDamageType: PoisonDamage,
    })
    val canceledAdvantage = resolveSneakAttack({
      hitWithAttackRoll: true,
      weaponKind: RangedWeapon,
      hasAdvantage: true,
      hasDisadvantage: true,
      allyWithinFiveFeet: false,
      allyIncapacitated: false,
      usedThisTurn: false,
      rogueLevel: 7,
      weaponDamageType: PoisonDamage,
    })
    all {
      assert(admitted.admitted),
      assert(admitted.damageDice == 4),
      assert(not(blocked.admitted)),
      assert(not(canceledAdvantage.admitted)),
    }
  }

  pure def damageDie(dieSize: int, face: int, choice: AttackDamageDieFloorChoice): AttackDamageDieFloorSelection =
    { original: { dieSize: dieSize, face: face }, choice: choice }

  pure val savageAttackerWeaponRoll: WeaponDamageDiceRollChoiceFacts = {
    eligibleWeaponHit: true,
    criticalHit: false,
    usedThisTurn: false,
    greatWeaponFightingEligible: false,
    weaponDamageDieSizes: [8],
    weaponDamageDiceRoll: OrdinaryWeaponDamageDice([damageDie(8, 4, KeepOriginalDamageDie)]),
    weaponDamageType: SlashingDamage,
    weaponDamageModifier: 3,
    retainedDamage: [],
    targetAdjustments: noDamageAdjustmentFacts,
  }

  run test_savage_attacker_rolls_weapon_damage_dice_twice_and_chooses = {
    val candidates = {
      first: [damageDie(8, 2, KeepOriginalDamageDie)],
      second: [damageDie(8, 8, KeepOriginalDamageDie)],
      choice: SecondWeaponDamageRound,
    }
    val chooseSecond = { ...savageAttackerWeaponRoll, weaponDamageDiceRoll: ChosenWeaponDamageDice(candidates) }
    val chooseFirst = {
      ...chooseSecond,
      weaponDamageDiceRoll: ChosenWeaponDamageDice({ ...candidates, choice: FirstWeaponDamageRound }),
    }
    all {
      assert(resolveWeaponDamageDiceRollChoice(chooseSecond) == ResolvedWeaponDamageDiceRoll({
        admitted: true,
        usedThisTurn: true,
        weaponDamageDiceRolledPerCandidate: 1,
        selectedWeaponDamageDiceTotal: 8,
        effectiveDamage: 11,
      })),
      assert(resolveWeaponDamageDiceRollChoice(chooseFirst) == ResolvedWeaponDamageDiceRoll({
        admitted: true,
        usedThisTurn: true,
        weaponDamageDiceRolledPerCandidate: 1,
        selectedWeaponDamageDiceTotal: 2,
        effectiveDamage: 5,
      })),
      assert(resolveWeaponDamageDiceRollChoice({ ...chooseSecond, usedThisTurn: true }) == InvalidWeaponDamageDiceRoll),
      assert(resolveWeaponDamageDiceRollChoice({ ...chooseSecond, eligibleWeaponHit: false }) == InvalidWeaponDamageDiceRoll),
      assert(resolveWeaponDamageDiceRollChoice({ ...savageAttackerWeaponRoll, usedThisTurn: true }) == ResolvedWeaponDamageDiceRoll({
        admitted: false,
        usedThisTurn: true,
        weaponDamageDiceRolledPerCandidate: 1,
        selectedWeaponDamageDiceTotal: 4,
        effectiveDamage: 7,
      })),
    }
  }

  run test_savage_attacker_validates_both_critical_rounds_before_retaining_other_damage = {
    val first = [
      damageDie(2, 2, TreatLowDamageDieAsThree),
      damageDie(8, 1, KeepOriginalDamageDie),
      damageDie(2, 1, KeepOriginalDamageDie),
      damageDie(8, 2, TreatLowDamageDieAsThree),
    ]
    val second = [
      damageDie(2, 2, KeepOriginalDamageDie),
      damageDie(8, 8, KeepOriginalDamageDie),
      damageDie(2, 2, TreatLowDamageDieAsThree),
      damageDie(8, 8, KeepOriginalDamageDie),
    ]
    val candidates = { first: first, second: second, choice: FirstWeaponDamageRound }
    val facts = {
      ...savageAttackerWeaponRoll,
      criticalHit: true,
      greatWeaponFightingEligible: true,
      weaponDamageDieSizes: [2, 8],
      weaponDamageDiceRoll: ChosenWeaponDamageDice(candidates),
      retainedDamage: [
        { damageType: SlashingDamage, amount: 1 },
        { damageType: FireDamage, amount: 4 },
        { damageType: PoisonDamage, amount: 2 },
      ],
      targetAdjustments: {
        resistances: Set(SlashingDamage),
        vulnerabilities: Set(FireDamage),
        immunities: Set(PoisonDamage),
      },
    }
    val invalidFace = second.replaceAt(0, damageDie(2, 0, TreatLowDamageDieAsThree))
    val wrongDie = second.replaceAt(0, damageDie(6, 2, TreatLowDamageDieAsThree))
    all {
      assert(resolveWeaponDamageDiceRollChoice(facts) == ResolvedWeaponDamageDiceRoll({
        admitted: true,
        usedThisTurn: true,
        weaponDamageDiceRolledPerCandidate: 4,
        selectedWeaponDamageDiceTotal: 8,
        effectiveDamage: 14,
      })),
      assert(resolveWeaponDamageDiceRollChoice({
        ...facts,
        weaponDamageDiceRoll: ChosenWeaponDamageDice({ ...candidates, choice: SecondWeaponDamageRound }),
      }) == ResolvedWeaponDamageDiceRoll({
        admitted: true,
        usedThisTurn: true,
        weaponDamageDiceRolledPerCandidate: 4,
        selectedWeaponDamageDiceTotal: 21,
        effectiveDamage: 20,
      })),
      assert(resolveWeaponDamageDiceRollChoice({
        ...facts,
        weaponDamageDiceRoll: ChosenWeaponDamageDice({ ...candidates, second: invalidFace }),
      }) == InvalidWeaponDamageDiceRoll),
      assert(resolveWeaponDamageDiceRollChoice({
        ...facts,
        weaponDamageDiceRoll: ChosenWeaponDamageDice({ ...candidates, second: wrongDie }),
      }) == InvalidWeaponDamageDiceRoll),
      assert(resolveWeaponDamageDiceRollChoice({
        ...facts,
        weaponDamageDiceRoll: ChosenWeaponDamageDice({ ...candidates, second: [second[0], second[1]] }),
      }) == InvalidWeaponDamageDiceRoll),
      assert(resolveWeaponDamageDiceRollChoice({
        ...facts,
        weaponDamageDiceRoll: ChosenWeaponDamageDice({ ...candidates, second: second.concat([second[0]]) }),
      }) == InvalidWeaponDamageDiceRoll),
    }
  }

  run test_savage_attacker_admits_a_weapon_roll_with_five_d2s = {
    val keptOne = damageDie(2, 1, KeepOriginalDamageDie)
    val keptTwo = damageDie(2, 2, KeepOriginalDamageDie)
    val result = resolveWeaponDamageDiceRollChoice({
      ...savageAttackerWeaponRoll,
      weaponDamageDieSizes: [2, 2, 2, 2, 2],
      weaponDamageDiceRoll: ChosenWeaponDamageDice({
        first: [keptOne, keptOne, keptOne, keptOne, keptOne],
        second: [keptTwo, keptTwo, keptTwo, keptTwo, keptTwo],
        choice: FirstWeaponDamageRound,
      }),
    })
    assert(result == ResolvedWeaponDamageDiceRoll({
      admitted: true,
      usedThisTurn: true,
      weaponDamageDiceRolledPerCandidate: 5,
      selectedWeaponDamageDiceTotal: 5,
      effectiveDamage: 8,
    }))
  }

  run test_great_weapon_fighting_floors_each_qualifying_attack_damage_die = {
    val allApply = {
      hitWithQualifyingAttack: true,
      damageDice: [
        damageDie(6, 1, TreatLowDamageDieAsThree),
        damageDie(6, 2, TreatLowDamageDieAsThree),
      ],
      damageModifier: 3,
    }
    val mixed = { ...allApply, damageDice: [
      damageDie(6, 1, TreatLowDamageDieAsThree),
      damageDie(6, 2, KeepOriginalDamageDie),
    ] }
    val allDecline = { ...allApply, damageDice: [
      damageDie(6, 1, KeepOriginalDamageDie),
      damageDie(6, 2, KeepOriginalDamageDie),
    ] }
    val notQualifying = { ...allApply, hitWithQualifyingAttack: false }
    val unchanged = ResolvedAttackDamageDieFloor({
      admitted: false,
      selectedAttackDamageDiceTotal: 3,
      effectiveDamage: 6,
    })
    all {
      assert(resolveAttackDamageDieFloor(allApply) == ResolvedAttackDamageDieFloor({
        admitted: true,
        selectedAttackDamageDiceTotal: 6,
        effectiveDamage: 9,
      })),
      assert(resolveAttackDamageDieFloor(mixed) == ResolvedAttackDamageDieFloor({
        admitted: true,
        selectedAttackDamageDiceTotal: 5,
        effectiveDamage: 8,
      })),
      assert(resolveAttackDamageDieFloor(allDecline) == unchanged),
      assert(resolveAttackDamageDieFloor(notQualifying) == unchanged),
    }
  }

  run test_great_weapon_fighting_checks_original_dice_before_applying_the_optional_floor = {
    val valid = {
      hitWithQualifyingAttack: true,
      damageDice: [
        damageDie(2, 2, TreatLowDamageDieAsThree),
        damageDie(20, 13, KeepOriginalDamageDie),
        damageDie(6, 2, KeepOriginalDamageDie),
        damageDie(8, 4, KeepOriginalDamageDie),
        damageDie(6, 1, TreatLowDamageDieAsThree),
      ],
      damageModifier: -1,
    }
    val invalidOriginalFaces = [
      damageDie(2, 0, TreatLowDamageDieAsThree),
      damageDie(1, 2, TreatLowDamageDieAsThree),
      damageDie(6, 4, TreatLowDamageDieAsThree),
    ]
    all {
      assert(resolveAttackDamageDieFloor(valid) == ResolvedAttackDamageDieFloor({
        admitted: true,
        selectedAttackDamageDiceTotal: 25,
        effectiveDamage: 24,
      })),
      assert(invalidOriginalFaces.foldl(true, (allInvalid, die) =>
        allInvalid and resolveAttackDamageDieFloor({ ...valid, damageDice: [die] }) == InvalidAttackDamageDice
      )),
      assert(resolveAttackDamageDieFloor({ ...valid, damageDice: [] }) == InvalidAttackDamageDice),
    }
  }

  run test_great_weapon_fighting_resolves_critical_dice_before_target_adjustments = {
    val criticalDice = [
      damageDie(6, 1, TreatLowDamageDieAsThree),
      damageDie(6, 2, KeepOriginalDamageDie),
      damageDie(6, 3, KeepOriginalDamageDie),
      damageDie(6, 1, KeepOriginalDamageDie),
    ]
    val floorResult = resolveAttackDamageDieFloor({
      hitWithQualifyingAttack: true,
      damageDice: criticalDice,
      damageModifier: 3,
    })
    val targetAdjustments = noDamageAdjustmentFacts.with("resistances", Set(SlashingDamage))
    all {
      assert(criticalDice.length() == criticalDamageDiceCount(2, true)),
      assert(match floorResult {
        | InvalidAttackDamageDice => false
        | ResolvedAttackDamageDieFloor(result) =>
            result.effectiveDamage == 12 and
            damageAmountAfterTargetAdjustments(result.effectiveDamage, SlashingDamage, targetAdjustments) == 6
      }),
    }
  }

  run test_attack_roll_miss_to_hit_replacement_turns_one_miss_into_hit = {
    val replaced = resolveAttackRollMissToHitReplacement({
      naturalD20: 2,
      total: 10,
      armorClass: 16,
      usedSinceTurnStart: false,
      choosesFeature: true,
    })
    val declined = resolveAttackRollMissToHitReplacement({
      naturalD20: 2,
      total: 10,
      armorClass: 16,
      usedSinceTurnStart: false,
      choosesFeature: false,
    })
    val reused = resolveAttackRollMissToHitReplacement({
      naturalD20: 2,
      total: 10,
      armorClass: 16,
      usedSinceTurnStart: true,
      choosesFeature: true,
    })
    val ordinaryHit = resolveAttackRollMissToHitReplacement({
      naturalD20: 10,
      total: 16,
      armorClass: 16,
      usedSinceTurnStart: false,
      choosesFeature: true,
    })
    all {
      assert(replaced.admitted),
      assert(not(replaced.ordinaryHits)),
      assert(replaced.effectiveHits),
      assert(replaced.usedSinceTurnStart),
      assert(not(replaced.critical)),
      assert(not(declined.effectiveHits)),
      assert(not(declined.usedSinceTurnStart)),
      assert(not(reused.admitted)),
      assert(not(reused.effectiveHits)),
      assert(ordinaryHit.ordinaryHits),
      assert(ordinaryHit.effectiveHits),
      assert(not(ordinaryHit.admitted)),
    }
  }
  pure def resolveWeaponDamageProofFixture(
    usedThisTurn: bool,
    criticalHit: bool,
    choice: WeaponDamageRoundChoice,
  ): WeaponDamageDiceRollChoiceResult = {
    val firstDie = { original: { dieSize: 8, face: 2 }, choice: KeepOriginalDamageDie }
    val secondDie = { original: { dieSize: 8, face: 8 }, choice: KeepOriginalDamageDie }
    val ordinaryDie = { original: { dieSize: 8, face: 4 }, choice: KeepOriginalDamageDie }
    val ordinaryExtraDie = { ...ordinaryDie, original: { ...ordinaryDie.original, face: 2 } }
    val secondExtraDie = { ...secondDie, original: { ...secondDie.original, face: 4 } }
    val roll = if (usedThisTurn)
      OrdinaryWeaponDamageDice(if (criticalHit) [ordinaryDie, ordinaryExtraDie] else [ordinaryDie])
      else ChosenWeaponDamageDice({
        first: if (criticalHit) [firstDie, firstDie] else [firstDie],
        second: if (criticalHit) [secondDie, secondExtraDie] else [secondDie],
        choice: choice,
      })
    resolveWeaponDamageDiceRollChoice({
      eligibleWeaponHit: true,
      criticalHit: criticalHit,
      usedThisTurn: usedThisTurn,
      greatWeaponFightingEligible: false,
      weaponDamageDieSizes: [8],
      weaponDamageDiceRoll: roll,
      weaponDamageType: SlashingDamage,
      weaponDamageModifier: 3,
      retainedDamage: [],
      targetAdjustments: noDamageAdjustmentFacts,
    })
  }

  run test_weapon_damage_proof_fixtures_match_canonical_resolver = {
    val expectedKeys = Set(
      (false, false, false), (false, false, true),
      (false, true, false), (false, true, true),
      (true, false, false), (true, true, false),
    )
    val fixtureKeys = weaponDamageProofFixtures.map(fixture =>
      (fixture.usedBefore, fixture.criticalHit, fixture.chooseSecond)
    )
    all {
      fixtureKeys == expectedKeys,
      weaponDamageProofFixtures.size() == expectedKeys.size(),
      weaponDamageProofFixtures.forall(fixture =>
        match resolveWeaponDamageProofFixture(
          fixture.usedBefore,
          fixture.criticalHit,
          if (fixture.chooseSecond) SecondWeaponDamageRound else FirstWeaponDamageRound,
        ) {
          | InvalidWeaponDamageDiceRoll => false
          | ResolvedWeaponDamageDiceRoll(resolved) =>
            resolved.usedThisTurn and
            resolved.effectiveDamage == fixture.damage and
            resolved.weaponDamageDiceRolledPerCandidate == fixture.dice
        }
      ),
    }
  }
}
