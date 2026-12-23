// -*- mode: Bluespec; -*-

module savingThrowModifierCollectorCoreExamples {
  import d20TestRollMode.* from "./d20-test-roll-mode"
  import savingThrowModifierCollectorCore.* from "./saving-throw-modifier-collector-core"

  pure val plainDexteritySave: SavingThrowCircumstances = {
    ability: DexteritySave,
    dodgeBenefit: false,
    restrained: false,
    failsStrengthAndDexteritySaves: false,
    succeedsAutomatically: false,
    otherAdvantageSources: 0,
    otherDisadvantageSources: 0,
    bonuses: [],
  }

  pure def rolledWith(mode: D20TestRollMode, bonus: int): SavingThrowRequirement =
    RolledSave({ mode: mode, bonus: bonus })

  run restrainedHasDisadvantageOnlyOnDexterity = all {
    val restrained = { ...plainDexteritySave, restrained: true }
    all {
      assert(savingThrowRequirement(restrained) == rolledWith(DisadvantageD20TestRoll, 0)),
      assert(savingThrowRequirement({ ...restrained, ability: StrengthSave }) == rolledWith(NormalD20TestRoll, 0)),
    }
  }

  run dodgeGivesAdvantageOnlyOnDexterity = all {
    val dodging = { ...plainDexteritySave, dodgeBenefit: true }
    all {
      assert(savingThrowRequirement(dodging) == rolledWith(AdvantageD20TestRoll, 0)),
      assert(savingThrowRequirement({ ...dodging, ability: WisdomSave }) == rolledWith(NormalD20TestRoll, 0)),
    }
  }

  run oneSourceOfEachCancels = all {
    val restrainedWithHaste = { ...plainDexteritySave, restrained: true, otherAdvantageSources: 2 }
    assert(savingThrowRequirement(restrainedWithHaste) == rolledWith(NormalD20TestRoll, 0))
  }

  run bonusesAdd = all {
    val slowedInHalfCover = { ...plainDexteritySave, bonuses: [-2, 2, 1] }
    assert(savingThrowRequirement(slowedInHalfCover) == rolledWith(NormalD20TestRoll, 1))
  }

  run paralysisFailsStrengthAndDexteritySaves = all {
    val paralyzed = { ...plainDexteritySave, failsStrengthAndDexteritySaves: true, otherAdvantageSources: 1 }
    all {
      assert(savingThrowRequirement(paralyzed) == AutomaticallyFailedSave),
      assert(savingThrowRequirement({ ...paralyzed, ability: StrengthSave }) == AutomaticallyFailedSave),
      assert(savingThrowRequirement({ ...paralyzed, ability: ConstitutionSave }) == rolledWith(AdvantageD20TestRoll, 0)),
    }
  }

  run carefulSpellSuccessWinsOverAutomaticFailure = all {
    val protectedWhileUnconscious = {
      ...plainDexteritySave,
      failsStrengthAndDexteritySaves: true,
      succeedsAutomatically: true,
    }
    all {
      assert(savingThrowRequirement(protectedWhileUnconscious) == AutomaticallySucceededSave),
      assert(savingThrowRequirement({ ...protectedWhileUnconscious, succeedsAutomatically: false }) == AutomaticallyFailedSave),
    }
  }

  run spellFailsPlantSaveUnlessCarefulSpellProtectsIt = all {
    val plantConstitutionSave = {
      ...plainDexteritySave,
      ability: ConstitutionSave,
      otherAdvantageSources: 1,
    }
    all {
      assert(spellSavingThrowRequirement(plantConstitutionSave, true) == AutomaticallyFailedSave),
      assert(spellSavingThrowRequirement(plantConstitutionSave, false) == rolledWith(AdvantageD20TestRoll, 0)),
      assert(
        spellSavingThrowRequirement({ ...plantConstitutionSave, succeedsAutomatically: true }, true)
          == AutomaticallySucceededSave
      ),
    }
  }

  run magicResistanceGivesAdvantageOnlyAgainstMagic = all {
    val wisdomSave = { ...plainDexteritySave, ability: WisdomSave }
    all {
      assert(magicResistantSavingThrowRequirement(wisdomSave, true) == rolledWith(AdvantageD20TestRoll, 0)),
      assert(magicResistantSavingThrowRequirement(wisdomSave, false) == rolledWith(NormalD20TestRoll, 0)),
    }
  }

  run magicResistanceCancelsWithRestrained = all {
    val restrained = { ...plainDexteritySave, restrained: true }
    all {
      assert(magicResistantSavingThrowRequirement(restrained, true) == rolledWith(NormalD20TestRoll, 0)),
      assert(magicResistantSavingThrowRequirement(restrained, false) == rolledWith(DisadvantageD20TestRoll, 0)),
    }
  }

  run magicResistanceDoesNotPreventAnAutomaticFailure = all {
    val paralyzed = { ...plainDexteritySave, failsStrengthAndDexteritySaves: true }
    assert(magicResistantSavingThrowRequirement(paralyzed, true) == AutomaticallyFailedSave)
  }

  run bloodiedTraitGivesAdvantageOnEverySave = all {
    val restrained = { ...plainDexteritySave, restrained: true }
    all {
      assert(Set(StrengthSave, DexteritySave, ConstitutionSave, IntelligenceSave, WisdomSave, CharismaSave).forall(ability =>
        bloodiedAdvantageSavingThrowRequirement({ ...plainDexteritySave, ability: ability }, true) == rolledWith(AdvantageD20TestRoll, 0)
      )),
      assert(bloodiedAdvantageSavingThrowRequirement(plainDexteritySave, false) == rolledWith(NormalD20TestRoll, 0)),
      assert(bloodiedAdvantageSavingThrowRequirement(restrained, true) == rolledWith(NormalD20TestRoll, 0)),
    }
  }

  run sunlightWeaknessGivesDisadvantageOnEverySave = {
    val dodging = { ...plainDexteritySave, dodgeBenefit: true }
    all {
      assert(Set(StrengthSave, DexteritySave, ConstitutionSave, IntelligenceSave, WisdomSave, CharismaSave).forall(ability =>
        sunlightWeakSavingThrowRequirement({ ...plainDexteritySave, ability: ability }, true) == rolledWith(DisadvantageD20TestRoll, 0)
      )),
      assert(sunlightWeakSavingThrowRequirement(plainDexteritySave, false) == rolledWith(NormalD20TestRoll, 0)),
      assert(sunlightWeakSavingThrowRequirement(dodging, true) == rolledWith(NormalD20TestRoll, 0)),
    }
  }

  run grappleTargetChoosesBetweenStrengthAndDexterity = all {
    val restrained = { ...plainDexteritySave, restrained: true }
    val paralyzed = { ...plainDexteritySave, failsStrengthAndDexteritySaves: true }
    all {
      assert(strengthOrDexterityChoices(restrained) == [
        rolledWith(NormalD20TestRoll, 0),
        rolledWith(DisadvantageD20TestRoll, 0),
      ]),
      assert(strengthOrDexteritySaveCanSucceed(restrained)),
      assert(not(strengthOrDexteritySaveCanSucceed(paralyzed))),
    }
  }
}
