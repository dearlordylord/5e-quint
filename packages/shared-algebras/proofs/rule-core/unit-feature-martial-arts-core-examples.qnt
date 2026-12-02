// -*- mode: Bluespec; -*-

module unitFeatureMartialArtsCoreExamples {
  import actionTurnProcedures.* from "./action-turn-procedures"
  import unitFeatureMartialArtsCore.* from "./unit-feature-martial-arts-core"

  pure val ordinaryUnarmedAttack: MartialArtsAttackProjectionFacts = {
    eligibility: {
      unarmored: true,
      wieldingShield: false,
      attackForm: MartialArtsUnarmedStrike,
    },
    unarmedOrWieldingOnlyMonkWeapons: true,
    selection: { damage: KeepOrdinaryDamage, ability: RetainStrength },
    monkLevel: 1,
    strengthModifier: 2,
    dexterityModifier: 3,
    normalDamageDice: 0,
    normalDamageDieSize: 1,
    proficiencyBonus: 2,
  }

  run test_martial_arts_damage_and_ability_choices_are_independent = {
    Set(
      { selection: ordinaryUnarmedAttack.selection, count: 0, size: 1, modifier: 2 },
      { selection: { damage: UseMartialArtsDie, ability: RetainStrength },
        count: 1, size: 6, modifier: 2 },
      { selection: { damage: KeepOrdinaryDamage, ability: UseDexterousAttacks },
        count: 0, size: 1, modifier: 3 },
      { selection: { damage: UseMartialArtsDie, ability: UseDexterousAttacks },
        count: 1, size: 6, modifier: 3 },
    ).forall(example =>
      assert(resolveMartialArtsAttackProjection({
        ...ordinaryUnarmedAttack, selection: example.selection,
      }) == ResolvedMartialArtsAttackProjection({
        eligible: true,
        attackAbilityModifier: example.modifier,
        damageAbilityModifier: example.modifier,
        damageDice: example.count,
        damageDieSize: example.size,
        unarmedStrikeSaveDc: 10 + example.modifier,
      }))
    )
  }

  run test_martial_arts_can_keep_ordinary_weapon_damage_or_replace_it_at_each_tier = {
    val ordinaryMonkWeapon = {
      ...ordinaryUnarmedAttack,
      eligibility: { ...ordinaryUnarmedAttack.eligibility, attackForm: MartialArtsMonkWeapon },
      normalDamageDice: 1,
      normalDamageDieSize: 8,
      strengthModifier: 3,
      dexterityModifier: 2,
    }
    val chooseLowerDexterity = {
      ...ordinaryMonkWeapon, selection: { ...ordinaryMonkWeapon.selection, ability: UseDexterousAttacks },
    }
    all {
      assert(resolveMartialArtsAttackProjection(chooseLowerDexterity) ==
        ResolvedMartialArtsAttackProjection({
          eligible: true, attackAbilityModifier: 2, damageAbilityModifier: 2,
          damageDice: 1, damageDieSize: 8, unarmedStrikeSaveDc: 12,
        })),
      Set(
        { level: 1, size: 6 },
        { level: 5, size: 8 },
        { level: 11, size: 10 },
        { level: 17, size: 12 },
      ).forall(tier =>
        assert(resolveMartialArtsAttackProjection({
          ...chooseLowerDexterity,
          monkLevel: tier.level,
          selection: { ...chooseLowerDexterity.selection, damage: UseMartialArtsDie },
        }) == ResolvedMartialArtsAttackProjection({
          eligible: true, attackAbilityModifier: 2, damageAbilityModifier: 2,
          damageDice: 1, damageDieSize: tier.size, unarmedStrikeSaveDc: 12,
        }))
      ),
    }
  }

  run test_martial_arts_rejects_either_substitution_when_attack_or_loadout_is_ineligible = {
    val base = ordinaryUnarmedAttack
    Set(
      { ...base, eligibility: { ...base.eligibility, unarmored: false } },
      { ...base, eligibility: { ...base.eligibility, wieldingShield: true } },
      { ...base, eligibility: { ...base.eligibility, attackForm: MartialArtsOtherWeapon } },
      { ...base, unarmedOrWieldingOnlyMonkWeapons: false },
      { ...base, monkLevel: 0 },
    ).forall(ineligible => all {
      assert(resolveMartialArtsAttackProjection(ineligible) == ResolvedMartialArtsAttackProjection({
        eligible: false, attackAbilityModifier: 2, damageAbilityModifier: 2,
        damageDice: 0, damageDieSize: 1, unarmedStrikeSaveDc: 12,
      })),
      assert(resolveMartialArtsAttackProjection({
        ...ineligible, selection: { ...ineligible.selection, damage: UseMartialArtsDie },
      }) == RejectedMartialArtsAttackSelection),
      assert(resolveMartialArtsAttackProjection({
        ...ineligible, selection: { ...ineligible.selection, ability: UseDexterousAttacks },
      }) == RejectedMartialArtsAttackSelection),
    })
  }

  run test_martial_arts_bonus_unarmed_strike_spends_bonus_action = {
    val result = resolveMartialArtsBonusUnarmedStrike(
      initialTurnProcedureState,
      {
        unarmored: true,
        wieldingShield: false,
        attackForm: MartialArtsUnarmedStrike,
      },
    )
    val noBonusAction = resolveMartialArtsBonusUnarmedStrike(
      initialTurnProcedureState.with("bonusActionAvailable", false),
      {
        unarmored: true,
        wieldingShield: false,
        attackForm: MartialArtsUnarmedStrike,
      },
    )
    all {
      assert(result.admitted),
      assert(not(result.turn.bonusActionAvailable)),
      assert(not(noBonusAction.admitted)),
    }
  }
}
