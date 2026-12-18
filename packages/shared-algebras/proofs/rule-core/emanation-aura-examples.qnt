// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.emanation-aura unit-feature.emanation-aura-radius unit-feature.emanation-aura-member-grant

module emanationAuraExamples {
  import savingThrowModifierCollectorCore as save from "./saving-throw-modifier-collector-core"
  import d20TestRollMode.* from "./d20-test-roll-mode"
  import emanationAura.* from "./emanation-aura"

  // Two Paladins' Auras of Protection (one feature) and another feature's
  // aura. Ana has Charisma +3 and Aura of Courage and Aura of Devotion; Ben
  // has Charisma -1, so his aura gives the +1 minimum; Cy is their ally.
  pure val ana = 1
  pure val ben = 2
  pure val cy = 3
  pure val anaAura = 10
  pure val benAura = 20
  pure val otherAura = 30
  pure val protection = 100
  pure val otherFeature = 200

  pure val initialBattle: AuraBattle = {
    auras: Map(
      anaAura -> { originId: ana, feature: protection, baseRadiusFeet: 10, expandedRadiiFeet: Set(30), originModifier: 3, minimumBonus: 1, conditionImmunities: Set(AuraFrightened, AuraCharmed) },
      benAura -> { originId: ben, feature: protection, baseRadiusFeet: 10, expandedRadiiFeet: Set(), originModifier: -1, minimumBonus: 1, conditionImmunities: Set() },
      otherAura -> { originId: ben, feature: otherFeature, baseRadiusFeet: 10, expandedRadiiFeet: Set(), originModifier: 2, minimumBonus: 1, conditionImmunities: Set() },
    ),
    members: Map(),
    incapacitated: Set(),
  }

  pure def settled(result: AuraMembersReportResult): AuraBattle =
    match result {
      | AuraMembersReportRejected => initialBattle
      | AuraMembersReportSettled(battle) => battle
    }

  pure def bonusTotal(bonuses: List[int]): int = bonuses.foldl(0, (total, bonus) => total + bonus)

  run test_emanation_aura_radius_takes_the_largest_size = all {
    assert(auraRadiusFeet(initialBattle.auras.get(anaAura)) == 30),
    assert(auraRadiusFeet(initialBattle.auras.get(benAura)) == 10),
  }

  run test_emanation_aura_origin_benefits_from_its_own_aura_unreported = all {
    assert(aurasBenefiting(initialBattle, ana) == Set(anaAura)),
    assert(bonusTotal(auraSavingThrowBonuses(initialBattle, ana)) == 3),
    assert(aurasBenefiting(initialBattle, ben) == Set(benAura, otherAura)),
    assert(bonusTotal(auraSavingThrowBonuses(initialBattle, ben)) == 3),
    assert(aurasBenefiting(initialBattle, cy) == Set()),
    assert(auraSavingThrowBonuses(initialBattle, cy) == List()),
  }

  run test_emanation_aura_reported_ally_moves_between_auras_of_one_feature = {
    val inAna = settled(reportAuraMembers(initialBattle, { auraId: anaAura, memberIds: Set(cy) }))
    val inBen = settled(reportAuraMembers(inAna, { auraId: benAura, memberIds: Set(cy) }))
    val alsoOther = settled(reportAuraMembers(inBen, { auraId: otherAura, memberIds: Set(cy) }))
    all {
      assert(bonusTotal(auraSavingThrowBonuses(inAna, cy)) == 3),
      assert(aurasBenefiting(inBen, cy) == Set(benAura)),
      assert(reportedMembers(inBen, anaAura) == Set()),
      assert(bonusTotal(auraSavingThrowBonuses(inBen, cy)) == 1),
      // Another feature's aura keeps its members and adds its own bonus.
      assert(aurasBenefiting(alsoOther, cy) == Set(benAura, otherAura)),
      assert(reportedMembers(alsoOther, benAura) == Set(cy)),
      assert(bonusTotal(auraSavingThrowBonuses(alsoOther, cy)) == 3),
      assert(benefitsFromOneAuraPerFeature(inAna, cy)),
      assert(benefitsFromOneAuraPerFeature(inBen, cy)),
      assert(benefitsFromOneAuraPerFeature(alsoOther, cy)),
    }
  }

  run test_emanation_aura_origin_reported_in_another_aura_leaves_its_own = {
    val anaInBen = settled(reportAuraMembers(initialBattle, { auraId: benAura, memberIds: Set(ana, cy) }))
    val cleared = settled(reportAuraMembers(anaInBen, { auraId: benAura, memberIds: Set() }))
    all {
      assert(aurasBenefiting(anaInBen, ana) == Set(benAura)),
      assert(bonusTotal(auraSavingThrowBonuses(anaInBen, ana)) == 1),
      assert(benefitsFromOneAuraPerFeature(anaInBen, ana)),
      // An empty report clears the aura: Ana is back in her own.
      assert(aurasBenefiting(cleared, ana) == Set(anaAura)),
      assert(aurasBenefiting(cleared, cy) == Set()),
    }
  }

  run test_emanation_aura_inactive_while_origin_incapacitated = {
    val inAna = settled(reportAuraMembers(initialBattle, { auraId: anaAura, memberIds: Set(cy) }))
    val anaDown = { ...inAna, incapacitated: Set(ana) }
    all {
      assert(not(auraActive(anaDown, anaAura))),
      assert(aurasBenefiting(anaDown, cy) == Set(anaAura)),
      assert(auraSavingThrowBonuses(anaDown, cy) == List()),
      assert(auraSavingThrowBonuses(anaDown, ana) == List()),
      assert(bonusTotal(auraSavingThrowBonuses(anaDown, ben)) == 3),
    }
  }

  run test_emanation_aura_report_rejects_its_origin_and_unknown_auras = all {
    assert(reportAuraMembers(initialBattle, { auraId: anaAura, memberIds: Set(ana, cy) }) == AuraMembersReportRejected),
    assert(reportAuraMembers(initialBattle, { auraId: 99, memberIds: Set(cy) }) == AuraMembersReportRejected),
  }

  run test_emanation_aura_bonus_reaches_the_rolled_save = {
    val inAna = settled(reportAuraMembers(initialBattle, { auraId: anaAura, memberIds: Set(cy) }))
    val circumstances: save::SavingThrowCircumstances = {
      ability: save::WisdomSave,
      dodgeBenefit: false,
      restrained: false,
      failsStrengthAndDexteritySaves: false,
      succeedsAutomatically: false,
      otherAdvantageSources: 0,
      otherDisadvantageSources: 0,
      bonuses: List(1),
    }
    all {
      assert(save::savingThrowRequirement(withAuraSavingThrowBonuses(inAna, cy, circumstances))
        == save::RolledSave({ mode: NormalD20TestRoll, bonus: 4 })),
      assert(save::savingThrowRequirement(withAuraSavingThrowBonuses(initialBattle, cy, circumstances))
        == save::RolledSave({ mode: NormalD20TestRoll, bonus: 1 })),
    }
  }

  run test_emanation_aura_immunity_suppresses_and_prevents_conditions = {
    val inAna = settled(reportAuraMembers(initialBattle, { auraId: anaAura, memberIds: Set(cy) }))
    val inBen = settled(reportAuraMembers(inAna, { auraId: benAura, memberIds: Set(cy) }))
    val anaDown = { ...inAna, incapacitated: Set(ana) }
    val cyHas = Set(AuraFrightened, AuraOtherCondition)
    all {
      // Ana is in her own aura unreported.
      assert(auraPreventsCondition(initialBattle, ana, AuraCharmed)),
      assert(not(auraPreventsCondition(initialBattle, cy, AuraFrightened))),
      // Cy's Frightened has no effect while in Ana's aura and is kept.
      assert(conditionsUnderAuras(initialBattle, cy, cyHas) == cyHas),
      assert(conditionsUnderAuras(inAna, cy, cyHas) == Set(AuraOtherCondition)),
      assert(auraPreventsCondition(inAna, cy, AuraFrightened)),
      assert(auraPreventsCondition(inAna, cy, AuraCharmed)),
      assert(not(auraPreventsCondition(inAna, cy, AuraOtherCondition))),
      // Choosing Ben's aura, which has neither, gives up Ana's Immunities.
      assert(conditionsUnderAuras(inBen, cy, cyHas) == cyHas),
      assert(not(auraPreventsCondition(inBen, cy, AuraFrightened))),
      // An inactive aura gives no Immunity.
      assert(conditionsUnderAuras(anaDown, cy, cyHas) == cyHas),
      assert(not(auraPreventsCondition(anaDown, ana, AuraFrightened))),
    }
  }
}
