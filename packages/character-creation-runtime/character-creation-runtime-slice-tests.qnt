// -*- mode: Bluespec; -*-

module characterCreationRuntimeSliceTests {
  import characterCreationRuntimeSlice.* from "./character-creation-runtime-slice"

  run test_initial_hole_discovery = {
    all {
      assert(openCreationHoles(emptyDraft) == initialHoleIds),
      assert(holeKind(HProgression) == ProgressionHole),
    }
  }

  run test_initial_batch_rediscovery = {
    match fillCreationHoles(emptyDraft, 0, initialManifestFills) {
      | Accepted(v) =>
          all {
            assert(v.draft.revision == 1),
            assert(hasProgression(v.draft)),
            assert(v.holes == afterInitialHoleIds),
            assert(v.finalization == Incomplete),
          }
      | Rejected(_) => assert(false)
    }
  }

  run test_ordered_class_path_selects_fixed_hit_point_progression = {
    match fillCreationHoles(emptyDraft, 0, [
      FProgression({ hole: HProgression, classPath: [FighterClassUnit, FighterClassUnit] }),
    ]) {
      | Accepted(v) =>
          all {
            assert(v.draft.progression == SelectedProgression(fighterLevel2Progression)),
            assert(not(v.holes.contains(HProgression))),
            assert(characterProgressionTotalLevel(fighterLevel2Progression) == 2),
            assert(selectedProgressionClassLevel(v.draft.progression, FighterClassUnit) == 2),
            assert(selectedProgressionClassLevel(v.draft.progression, WizardClassUnit) == 0),
          }
      | Rejected(_) => assert(false)
    }
  }

  run test_complete_manifest_finalizes = {
    all {
      assert(completeManifestDraft.revision == 4),
      assert(openCreationHoles(completeManifestDraft) == Set()),
      assert(finalizeDraft(completeManifestDraft) == Ready),
    }
  }

  run test_unsupported_mixed_class_path_rejected_atomically = {
    match fillCreationHoles(emptyDraft, 0, [
      FProgression({ hole: HProgression, classPath: mixedClassPathPastWizardFrontier }),
    ]) {
      | Accepted(_) => assert(false)
      | Rejected(v) =>
          all {
            assert(v.draft == emptyDraft),
            assert(v.holes == initialHoleIds),
            assert(v.issues.batch == Set()),
            assert(v.issues.fills == Set({ fillIndex: 0, hole: HProgression, code: UnsupportedClassPath })),
            assert(v.finalization == Incomplete),
          }
    }
  }

  run test_stale_revision_rejected_atomically = {
    match fillCreationHoles(emptyDraft, 1, []) {
      | Accepted(_) => assert(false)
      | Rejected(v) =>
          all {
            assert(v.draft == emptyDraft),
            assert(v.holes == initialHoleIds),
            assert(v.issues.batch == Set(StaleRevision)),
            assert(v.issues.fills == Set()),
            assert(v.finalization == Incomplete),
          }
    }
  }

  run test_wrong_fill_kind_rejected_atomically = {
    match fillCreationHoles(emptyDraft, 0, [
      FAbilityScores({
        hole: HProgression,
        method: StandardArray,
        scores: fighterStandardArray,
      }),
    ]) {
      | Accepted(_) => assert(false)
      | Rejected(v) =>
          all {
            assert(v.draft == emptyDraft),
            assert(v.holes == initialHoleIds),
            assert(v.issues.batch == Set()),
            assert(v.issues.fills == Set({ fillIndex: 0, hole: HProgression, code: WrongFillKind })),
            assert(v.finalization == Incomplete),
          }
    }
  }

  run test_unopened_protocol_hole_rejected_as_unknown_hole = {
    match fillCreationHoles(emptyDraft, 0, [
      FChoice({ hole: HLoadoutArmor, options: [OLoadoutWorn] }),
    ]) {
      | Accepted(_) => assert(false)
      | Rejected(v) =>
          all {
            assert(v.draft == emptyDraft),
            assert(v.holes == initialHoleIds),
            assert(v.issues.batch == Set()),
            assert(v.issues.fills == Set({ fillIndex: 0, hole: HLoadoutArmor, code: UnknownHole })),
            assert(v.finalization == Incomplete),
          }
    }
  }

  run test_closed_initial_hole_rejected_as_unknown_hole = {
    match fillCreationHoles(afterInitialManifest, 1, [
      FProgression({ hole: HProgression, classPath: [FighterClassUnit] }),
    ]) {
      | Accepted(_) => assert(false)
      | Rejected(v) =>
          all {
            assert(v.draft == afterInitialManifest),
            assert(v.holes == afterInitialHoleIds),
            assert(v.issues.batch == Set()),
            assert(v.issues.fills == Set({ fillIndex: 0, hole: HProgression, code: UnknownHole })),
            assert(v.finalization == Incomplete),
          }
    }
  }

  run test_unsupported_language_fill_rejected_atomically = {
    match fillCreationHoles(emptyDraft, 0, [
      FChoice({ hole: HLanguages, options: [OLanguageDwarvish, OLanguageElvish] }),
    ]) {
      | Accepted(_) => assert(false)
      | Rejected(v) =>
          all {
            assert(v.draft == emptyDraft),
            assert(v.issues.fills == Set({ fillIndex: 0, hole: HLanguages, code: UnsupportedChoice })),
          }
    }
  }

  run test_duplicate_choice_option_rejected_atomically = {
    match fillCreationHoles(emptyDraft, 0, [
      FChoice({ hole: HLanguages, options: [OLanguageDwarvish, OLanguageDwarvish] }),
    ]) {
      | Accepted(_) => assert(false)
      | Rejected(v) =>
          all {
            assert(v.draft == emptyDraft),
            assert(v.issues.fills == Set({ fillIndex: 0, hole: HLanguages, code: InvalidChoice })),
          }
    }
  }

  run test_duplicate_fill_rejected_atomically = {
    match fillCreationHoles(emptyDraft, 0, [
      FChoice({ hole: HLanguages, options: [OLanguageDwarvish, OLanguageGoblin] }),
      FChoice({ hole: HLanguages, options: [OLanguageDwarvish, OLanguageGoblin] }),
    ]) {
      | Accepted(_) => assert(false)
      | Rejected(v) =>
          all {
            assert(v.draft == emptyDraft),
            assert(v.holes == initialHoleIds),
            assert(v.issues.batch == Set()),
            assert(v.issues.fills == Set({ fillIndex: 1, hole: HLanguages, code: DuplicateFill })),
            assert(v.finalization == Incomplete),
          }
    }
  }

  run test_standard_array_assignment_accepts_any_ability_order = {
    match fillCreationHoles(emptyDraft, 0, [
      FAbilityScores({
        hole: HAbilityScores,
        method: StandardArray,
        scores: {
          strength: 14,
          dexterity: 15,
          constitution: 13,
          intelligence: 8,
          wisdom: 10,
          charisma: 12,
        },
      }),
    ]) {
      | Accepted(v) =>
          all {
            assert(v.draft.abilityScores),
            assert(v.draft.revision == 1),
          }
      | Rejected(_) => assert(false)
    }
  }

  run test_point_buy_assignment_accepts_with_literal_scores = {
    match fillCreationHoles(emptyDraft, 0, [
      FAbilityScores({
        hole: HAbilityScores,
        method: PointBuy,
        scores: {
          strength: 13,
          dexterity: 13,
          constitution: 13,
          intelligence: 12,
          wisdom: 12,
          charisma: 12,
        },
      }),
    ]) {
      | Accepted(v) =>
          all {
            assert(v.draft.revision == 1),
            assert(v.draft.abilityScores),
            assert(v.draft.startingCurrencyCp == 0),
            assert(v.draft.purchaseCostCp == 0),
            assert(v.holes.contains(HProgression)),
            assert(v.finalization == Incomplete),
          }
      | Rejected(_) => assert(false)
    }
  }

  run test_random_generation_assignment_accepts_rolled_scores = {
    match fillCreationHoles(emptyDraft, 0, [
      FAbilityScores({
        hole: HAbilityScores,
        method: RandomGeneration,
        scores: {
          strength: 18,
          dexterity: 3,
          constitution: 16,
          intelligence: 9,
          wisdom: 12,
          charisma: 11,
        },
      }),
    ]) {
      | Accepted(v) =>
          all {
            assert(v.draft.revision == 1),
            assert(v.draft.abilityScores),
          }
      | Rejected(_) => assert(false)
    }
  }

  run test_random_generation_assignment_rejects_score_outside_three_to_eighteen = {
    match fillCreationHoles(emptyDraft, 0, [
      FAbilityScores({
        hole: HAbilityScores,
        method: RandomGeneration,
        scores: {
          strength: 19,
          dexterity: 3,
          constitution: 16,
          intelligence: 9,
          wisdom: 12,
          charisma: 11,
        },
      }),
    ]) {
      | Accepted(_) => assert(false)
      | Rejected(v) =>
          all {
            assert(v.draft == emptyDraft),
            assert(v.issues.fills == Set({ fillIndex: 0, hole: HAbilityScores, code: InvalidAbilityScores })),
          }
    }
  }

  run test_valid_but_profile_unsupported_alignment_rejects_atomically = {
    match fillCreationHoles(emptyDraft, 0, [
      FChoice({ hole: HAlignment, options: [OAlignmentNeutralGood] }),
    ]) {
      | Accepted(_) => assert(false)
      | Rejected(v) =>
          all {
            assert(v.draft == emptyDraft),
            assert(v.holes == initialHoleIds),
            assert(v.issues.batch == Set()),
            assert(v.issues.fills == Set({ fillIndex: 0, hole: HAlignment, code: UnsupportedChoice })),
            assert(v.finalization == Incomplete),
          }
    }
  }

  run test_cardinality_issues_are_distinct = {
    val tooFew = fillCreationHoles(emptyDraft, 0, [
      FChoice({ hole: HLanguages, options: [OLanguageDwarvish] }),
    ])
    val tooMany = fillCreationHoles(emptyDraft, 0, [
      FChoice({
        hole: HLanguages,
        options: [OLanguageDwarvish, OLanguageGoblin, OLanguageElvish],
      }),
    ])
    all {
      match tooFew {
        | Accepted(_) => assert(false)
        | Rejected(v) => assert(v.issues.fills == Set({ fillIndex: 0, hole: HLanguages, code: TooFewChoices }))
      },
      match tooMany {
        | Accepted(_) => assert(false)
        | Rejected(v) => assert(v.issues.fills == Set({ fillIndex: 0, hole: HLanguages, code: TooManyChoices }, { fillIndex: 0, hole: HLanguages, code: UnsupportedChoice }))
      },
    }
  }

  run test_later_hole_valid_but_unsupported_options_are_distinct = {
    match fillCreationHoles(afterInitialManifest, 1, [
      FChoice({ hole: HClassSkills, options: [OSkillPerception, OSkillAthletics] }),
      FChoice({ hole: HBackgroundEquipment, options: [OBackgroundEquipmentPack] }),
    ]) {
      | Accepted(_) => assert(false)
      | Rejected(v) =>
          assert(v.issues.fills == Set(
            { fillIndex: 0, hole: HClassSkills, code: UnsupportedChoice },
          ))
    }
  }

  run test_class_item_bundle_is_supported = {
    match fillCreationHoles(afterInitialManifest, 1, [
      FChoice({ hole: HClassEquipment, options: [OClassEquipmentPackageA] }),
    ]) {
      | Accepted(v) =>
          all {
            assert(hasClassEquipment(v.draft)),
            assert(v.draft.classEquipment == ClassEquipmentItemBundleWithCurrency),
          }
      | Rejected(_) => assert(false)
    }
  }

  run test_mixed_positive_currency_class_bundle_and_background_coin_opens_purchase = {
    match fillCreationHoles(afterInitialManifest, 1, [
      FChoice({ hole: HClassEquipment, options: [OClassEquipmentPackageA] }),
      FChoice({ hole: HBackgroundEquipment, options: [OBackgroundEquipmentCoins] }),
    ]) {
      | Accepted(v) =>
          all {
            assert(v.draft.classEquipment == ClassEquipmentItemBundleWithCurrency),
            assert(v.draft.backgroundEquipment == BackgroundEquipmentCoinGrant),
            assert(v.holes.contains(HEquipmentPurchase)),
          }
      | Rejected(_) => assert(false)
    }
  }

  run test_fighter_item_bundle_opens_owned_weapon_loadout = {
    val filled = requireAccepted(fillCreationHoles(afterInitialManifest, 1, mixedPositiveCurrencyManifestChoiceFills))
    all {
      assert(classEquipmentHasBundleWeapon(filled)),
      assert(openCreationHoles(filled) == Set(HEquipmentPurchase, HLoadoutArmor, HLoadoutWeapon)),
    }
  }

  run test_mixed_positive_currency_class_coin_and_background_bundle_opens_purchase = {
    match fillCreationHoles(afterInitialManifest, 1, [
      FChoice({ hole: HClassEquipment, options: [OClassEquipmentCoins] }),
      FChoice({ hole: HBackgroundEquipment, options: [OBackgroundEquipmentPack] }),
    ]) {
      | Accepted(v) =>
          all {
            assert(v.draft.classEquipment == ClassEquipmentCoinGrant),
            assert(v.draft.backgroundEquipment == BackgroundEquipmentItemBundleWithCurrency),
            assert(v.holes.contains(HEquipmentPurchase)),
          }
      | Rejected(_) => assert(false)
    }
  }

  run test_mixed_positive_currency_affordable_purchase_can_finalize = {
    val afterChoices = requireAccepted(fillCreationHoles(afterInitialManifest, 1, mixedPositiveCurrencyManifestChoiceFills))
    val afterPurchase = requireAccepted(fillCreationHoles(afterChoices, 2, mixedPositiveCurrencyManifestPurchaseFills))
    match fillCreationHoles(afterPurchase, 3, mixedPositiveCurrencyManifestLoadoutFills) {
      | Accepted(v) =>
          all {
            assert(v.draft.startingCurrencyCp == 5400),
            assert(v.draft.purchaseCostCp == 20),
            assert(v.holes == Set()),
            assert(v.finalization == Ready),
          }
      | Rejected(_) => assert(false)
    }
  }

  run test_mixed_positive_currency_over_budget_purchase_is_invalid = {
    val afterChoices = requireAccepted(fillCreationHoles(afterInitialManifest, 1, mixedPositiveCurrencyManifestChoiceFills))
    val afterPurchase = requireAccepted(fillCreationHoles(afterChoices, 2, manifestPurchaseFills))
    match fillCreationHoles(afterPurchase, 3, manifestLoadoutFills) {
      | Accepted(v) =>
          all {
            assert(v.draft.startingCurrencyCp == 5400),
            assert(v.draft.purchaseCostCp == 10000),
            assert(v.holes == Set()),
            assert(v.finalization == Invalid),
          }
      | Rejected(_) => assert(false)
    }
  }

  run test_wizard_item_bundle_currency_opens_purchase_and_weapon_loadout = {
    val wizardDraft = requireAccepted(fillCreationHoles(emptyDraft, 0, [
      FProgression({ hole: HProgression, classPath: [WizardClassUnit] }),
      FChoice({ hole: HBackground, options: [OBackgroundSoldier] }),
    ]))
    match fillCreationHoles(wizardDraft, 1, [
      FChoice({ hole: HClassEquipment, options: [OClassEquipmentPackageA] }),
      FChoice({ hole: HBackgroundEquipment, options: [OBackgroundEquipmentCoins] }),
    ]) {
      | Accepted(v) =>
          all {
            assert(classEquipmentHasBundleWeapon(v.draft)),
            assert(v.draft.classEquipment == ClassEquipmentItemBundleWithWeaponAndCurrency),
            assert(not(hasEquipmentPurchase(v.draft))),
            assert(v.holes.contains(HLoadoutWeapon)),
            assert(v.holes.contains(HEquipmentPurchase)),
          }
      | Rejected(_) => assert(false)
    }
  }

  run test_wizard_single_quarterstaff_purchase_requires_only_weapon_loadout = {
    val readyForPurchase = {
      ...emptyDraft,
      revision: 2,
      progression: SelectedProgression(wizardLevel1Progression),
      background: true,
      species: true,
      abilityScores: true,
      languages: true,
      alignment: true,
      classSkills: true,
      backgroundAbilityScoreIncrease: true,
      backgroundTool: true,
      classEquipment: ClassEquipmentCoinGrant,
      backgroundEquipment: BackgroundEquipmentCoinGrant,
      startingCurrencyCp: 10500,
      purchaseCostCp: 0,
    }
    val purchased = requireAccepted(fillCreationHoles(readyForPurchase, 2, [
      FChoice({ hole: HEquipmentPurchase, options: [OWeaponQuarterstaff] }),
    ]))
    match fillCreationHoles(purchased, 3, [
      FChoice({ hole: HLoadoutWeapon, options: [OLoadoutWieldedOneHanded] }),
    ]) {
      | Accepted(v) => all {
          assert(v.holes == Set()),
          assert(not(v.draft.purchasedArmor)),
          assert(not(v.draft.purchasedShield)),
          assert(v.draft.purchasedWeapon),
          assert(v.finalization == Ready),
        }
      | Rejected(_) => assert(false)
    }
  }

  run test_class_coin_and_background_bundle_asks_weapon_loadout_and_finalizes = {
    val afterChoices = requireAccepted(fillCreationHoles(afterInitialManifest, 1, reverseMixedPositiveCurrencyManifestChoiceFills))
    val afterPurchase = requireAccepted(fillCreationHoles(afterChoices, 2, manifestPurchaseFills))
    val complete = requireAccepted(fillCreationHoles(afterPurchase, 3, manifestLoadoutFills))
    all {
      assert(openCreationHoles(afterChoices) == Set(HEquipmentPurchase, HLoadoutWeapon)),
      assert(finalizeDraft(complete) == Ready),
    }
  }

  run test_two_handed_weapon_beside_shield_is_refused_in_either_order = {
    val purchased = requireAccepted(fillCreationHoles(afterManifestChoices, 2, manifestPurchaseFills))
    val shield = FChoice({ hole: HLoadoutShield, options: [OLoadoutWielded] })
    val twoHanded = FChoice({ hole: HLoadoutWeapon, options: [OLoadoutWieldedTwoHanded] })
    val shieldFirst = requireAccepted(fillCreationHoles(purchased, 3, [shield]))
    val weaponFirst = requireAccepted(fillCreationHoles(purchased, 3, [twoHanded]))
    all {
      assert(match fillCreationHoles(shieldFirst, 4, [twoHanded]) {
        | Accepted(_) => false
        | Rejected(v) => v.issues.fills == Set({ fillIndex: 0, hole: HLoadoutWeapon, code: InvalidChoice })
      }),
      assert(match fillCreationHoles(weaponFirst, 4, [shield]) {
        | Accepted(_) => false
        | Rejected(v) => v.issues.fills == Set({ fillIndex: 0, hole: HLoadoutShield, code: InvalidChoice })
      }),
    }
  }

}
