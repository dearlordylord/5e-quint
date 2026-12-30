// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner CREATION.DRAFT.FILL_BATCH_SLICE_REPLAY CREATION.CHOICE_DISCOVERY_CARDINALITY

module characterCreationRuntimeSlice {
  import startingCurrencyFinalization.* from "../shared-algebras/proofs/rule-core/starting-currency-finalization"

  // SRD traceability for this character-creation parity model:
  // - character-creation.md lines 126-187, 104-123, 143-187, 205-233,
  //   and 239-245: background/species/languages, Standard Array, alignment,
  //   background ASI, starting equipment, and character-build details.
  // - character-creation.md, Gaining a Level and Creating a Higher-Level
  //   Character: choose each gained class and apply fixed higher-level HP.
  // - classes.md lines 4581-4610, 17-20, 29-31, and 56-74:
  //   Fighter level-1 traits, skill choices, Fighting Style, Second Wind,
  //   Weapon Mastery, and starting-equipment options A-C.
  // - character-origins.md lines 21-29, 57-63, and 245-259:
  //   Soldier background and Orc species facts.
  // - equipment.md lines 90-93, 123-135, 143, 149, 195, 199, and 334-337:
  //   starting-equipment purchases, selected weapon mastery metadata, and
  //   Dice Set tool option.
  //
  // This model intentionally covers the Orc Soldier Fighter manifest path
  // exercised by character-creation-runtime.mbt.qnt. Other class and feature
  // mechanics have their own obligation-shaped QNT coverage; they are not
  // modeled here as full character-creation draft/fill-batch paths.
  // The modeled starting-equipment choices retain positive GP on both
  // coin-grant and item-bundle records. Starting-equipment purchase admission
  // therefore depends on either selected source having positive currency;
  // choosing an item bundle does not discard its currency.
  //
  // This slice is a protocol bridge: it projects selected option ids into the
  // canonical starting-currency facts, while conversion, summation, and
  // affordability remain owned by startingCurrencyFinalization.
  //
  // TODO(CAM follow-up): this parity model currently checks hole/status protocol
  // more deeply than finalized build values. Before widening character creation
  // beyond the first manifest, add parity coverage for selected Unit refs,
  // HP/Hit Die derivation, proficiencies, resources, and loadout identity.

  type HoleId =
    | HProgression
    | HBackground
    | HSpecies
    | HAbilityScores
    | HLanguages
    | HAlignment
    | HClassSkills
    | HFighterFightingStyle
    | HFighterWeaponMastery
    | HBackgroundAbilityScoreIncrease
    | HBackgroundTool
    | HClassEquipment
    | HBackgroundEquipment
    | HEquipmentPurchase
    | HLoadoutArmor
    | HLoadoutShield
    | HLoadoutWeapon

  type HoleKind = ChoiceHole | AbilityScoreHole | ProgressionHole

  type ChoiceOptionId =
    | OBackgroundSoldier
    | OSpeciesOrc
    | OLanguageCommonSignLanguage
    | OLanguageDraconic
    | OLanguageDwarvish
    | OLanguageElvish
    | OLanguageGiant
    | OLanguageGnomish
    | OLanguageGoblin
    | OLanguageHalfling
    | OLanguageOrc
    | OAlignmentLawfulGood
    | OAlignmentNeutralGood
    | OAlignmentChaoticGood
    | OAlignmentLawfulNeutral
    | OAlignmentNeutralNeutral
    | OAlignmentChaoticNeutral
    | OAlignmentLawfulEvil
    | OAlignmentNeutralEvil
    | OAlignmentChaoticEvil
    | OSkillAcrobatics
    | OSkillAnimalHandling
    | OSkillAthletics
    | OSkillHistory
    | OSkillInsight
    | OSkillIntimidation
    | OSkillPersuasion
    | OSkillPerception
    | OSkillSurvival
    | OFightingStyleDefense
    | OWeaponLongsword
    | OWeaponDagger
    | OWeaponSpear
    | OWeaponFlail
    | OWeaponQuarterstaff
    | OWeaponShortbow
    | OBackgroundAsiStrDex
    | OBackgroundAsiStrCon
    | OBackgroundAsiDexStr
    | OBackgroundAsiDexCon
    | OBackgroundAsiConStr
    | OBackgroundAsiConDex
    | OBackgroundAsiOneEach
    | OToolDiceSet
    | OClassEquipmentPackageA
    | OClassEquipmentPackageB
    | OClassEquipmentCoins
    | OBackgroundEquipmentPack
    | OBackgroundEquipmentCoins
    | OArmorChainMail
    | OEquipmentShield
    | OLoadoutWorn
    | OLoadoutWielded
    | OLoadoutWieldedOneHanded
    | OLoadoutWieldedTwoHanded

  type AbilityScores = {
    strength: int,
    dexterity: int,
    constitution: int,
    intelligence: int,
    wisdom: int,
    charisma: int,
  }

  type SupportedAbilityScoreMethod = StandardArray | PointBuy | RandomGeneration

  type ProgressionClassUnit = FighterClassUnit | WizardClassUnit

  type AdvancementHitPointRule = | FixedHigherLevelGain

  type LevelOneProgressionShape = {
    startingClass: ProgressionClassUnit,
  }

  type FighterLevelTwoProgressionShape = {
    advancementHitPointRule: AdvancementHitPointRule,
  }

  type CharacterProgression =
    | LevelOneProgression(LevelOneProgressionShape)
    | FighterLevelTwoProgression(FighterLevelTwoProgressionShape)

  type ProgressionSelection =
    | NoProgression
    | SelectedProgression(CharacterProgression)

  type ClassEquipmentSelection =
    | NoClassEquipment
    | ClassEquipmentCoinGrant
    | ClassEquipmentItemBundle
    | ClassEquipmentItemBundleWithCurrency
    | ClassEquipmentItemBundleWithWeapon
    | ClassEquipmentItemBundleWithWeaponAndCurrency

  type BackgroundEquipmentSelection =
    | NoBackgroundEquipment
    | BackgroundEquipmentCoinGrant
    | BackgroundEquipmentItemBundle
    | BackgroundEquipmentItemBundleWithCurrency

  type Fill =
    | FChoice({ hole: HoleId, options: List[ChoiceOptionId] })
    | FAbilityScores({ hole: HoleId, method: SupportedAbilityScoreMethod, scores: AbilityScores })
    | FProgression({ hole: HoleId, classPath: List[ProgressionClassUnit] })

  type FillIssueCode =
    | UnknownHole
    | DuplicateFill
    | WrongFillKind
    | InvalidChoice
    | InvalidAbilityScores
    | TooFewChoices
    | TooManyChoices
    | UnsupportedChoice
    | UnsupportedClassPath

  type BatchIssueCode = | StaleRevision

  type FillIssue = {
    fillIndex: int,
    hole: HoleId,
    code: FillIssueCode,
  }

  type CreationIssues = {
    batch: Set[BatchIssueCode],
    fills: Set[FillIssue],
  }

  type Draft = {
    revision: int,
    progression: ProgressionSelection,
    background: bool,
    species: bool,
    abilityScores: bool,
    languages: bool,
    alignment: bool,
    classSkills: bool,
    fighterFightingStyle: bool,
    fighterWeaponMastery: bool,
    backgroundAbilityScoreIncrease: bool,
    backgroundTool: bool,
    classEquipment: ClassEquipmentSelection,
    backgroundEquipment: BackgroundEquipmentSelection,
    purchasedArmor: bool,
    purchasedShield: bool,
    purchasedWeapon: bool,
    startingCurrencyCp: int,
    purchaseCostCp: int,
    loadoutArmor: bool,
    loadoutShield: bool,
    loadoutWeapon: bool,
    loadoutWeaponTwoHanded: bool,
  }

  type FillBatchResult =
    | Accepted({ draft: Draft, holes: Set[HoleId], finalization: FinalizationStatus })
    | Rejected({ draft: Draft, holes: Set[HoleId], issues: CreationIssues, finalization: FinalizationStatus })

  type FinalizationStatus = Ready | Incomplete | Invalid

  pure val emptyDraft: Draft = {
    revision: 0,
    progression: NoProgression,
    background: false,
    species: false,
    abilityScores: false,
    languages: false,
    alignment: false,
    classSkills: false,
    fighterFightingStyle: false,
    fighterWeaponMastery: false,
    backgroundAbilityScoreIncrease: false,
    backgroundTool: false,
    classEquipment: NoClassEquipment,
    backgroundEquipment: NoBackgroundEquipment,
    purchasedArmor: false,
    purchasedShield: false,
    purchasedWeapon: false,
    startingCurrencyCp: 0,
    purchaseCostCp: 0,
    loadoutArmor: false,
    loadoutShield: false,
    loadoutWeapon: false,
    loadoutWeaponTwoHanded: false,
  }

  pure val fighterLevel2Progression: CharacterProgression =
    FighterLevelTwoProgression({
      advancementHitPointRule: FixedHigherLevelGain,
    })

  pure val wizardLevel1Progression: CharacterProgression =
    LevelOneProgression({ startingClass: WizardClassUnit })

  pure def characterProgressionTotalLevel(progression: CharacterProgression): int = match progression {
    | LevelOneProgression(_) => 1
    | FighterLevelTwoProgression(_) => 2
  }

  pure def characterProgressionClassLevel(progression: CharacterProgression, classUnit: ProgressionClassUnit): int =
    match progression {
      | LevelOneProgression(v) =>
          if (v.startingClass == classUnit) 1 else 0
      | FighterLevelTwoProgression(_) =>
          if (classUnit == FighterClassUnit) 2 else 0
    }

  pure def hasProgression(draft: Draft): bool = match draft.progression {
    | NoProgression => false
    | SelectedProgression(_) => true
  }

  pure def selectedProgressionClassLevel(selection: ProgressionSelection, classUnit: ProgressionClassUnit): int =
    match selection {
      | NoProgression => 0
      | SelectedProgression(progression) => characterProgressionClassLevel(progression, classUnit)
    }

  pure def hasFighterProgression(draft: Draft): bool =
    selectedProgressionClassLevel(draft.progression, FighterClassUnit) > 0

  pure def hasWizardProgression(draft: Draft): bool =
    selectedProgressionClassLevel(draft.progression, WizardClassUnit) > 0

  pure def hasClassEquipment(draft: Draft): bool =
    draft.classEquipment != NoClassEquipment

  pure def classEquipmentHasBundleArmor(draft: Draft): bool =
    hasFighterProgression(draft)
      and draft.classEquipment == ClassEquipmentItemBundleWithCurrency

  pure def classEquipmentHasBundleWeapon(draft: Draft): bool =
    draft.classEquipment == ClassEquipmentItemBundleWithWeapon
      or draft.classEquipment == ClassEquipmentItemBundleWithWeaponAndCurrency
      or (hasFighterProgression(draft)
        and draft.classEquipment == ClassEquipmentItemBundleWithCurrency)

  pure def backgroundEquipmentHasBundleWeapon(draft: Draft): bool =
    draft.backgroundEquipment == BackgroundEquipmentItemBundleWithCurrency

  pure def ownsWeapon(draft: Draft): bool =
    draft.purchasedWeapon or classEquipmentHasBundleWeapon(draft) or backgroundEquipmentHasBundleWeapon(draft)

  pure def classEquipmentHasStartingCurrency(draft: Draft): bool = match draft.classEquipment {
    | ClassEquipmentCoinGrant => true
    | ClassEquipmentItemBundleWithCurrency => true
    | ClassEquipmentItemBundleWithWeaponAndCurrency => true
    | _ => false
  }

  pure def hasBackgroundEquipment(draft: Draft): bool =
    draft.backgroundEquipment != NoBackgroundEquipment

  pure def backgroundEquipmentHasStartingCurrency(draft: Draft): bool = match draft.backgroundEquipment {
    | BackgroundEquipmentCoinGrant => true
    | BackgroundEquipmentItemBundleWithCurrency => true
    | _ => false
  }

  pure def classStartingCurrencyCp(draft: Draft, options: List[ChoiceOptionId]): int =
    if (hasWizardProgression(draft))
      if (optionSelected(options, OClassEquipmentPackageA)) 500 else 5500
    else if (optionSelected(options, OClassEquipmentCoins)) 15500
    else if (optionSelected(options, OClassEquipmentPackageA)) 400
    else 1100

  pure def backgroundStartingCurrencyCp(options: List[ChoiceOptionId]): int =
    if (optionSelected(options, OBackgroundEquipmentCoins)) 5000 else 1400

  pure def backgroundSelectionStartingCurrencyCp(selection: BackgroundEquipmentSelection): int = match selection {
    | BackgroundEquipmentCoinGrant => 5000
    | BackgroundEquipmentItemBundleWithCurrency => 1400
    | _ => 0
  }

  pure def purchaseOptionCostCp(option: ChoiceOptionId): int = match option {
    | OArmorChainMail => 7500
    | OWeaponLongsword => 1500
    | OWeaponDagger => 200
    | OWeaponFlail => 1000
    | OWeaponQuarterstaff => 20
    | OEquipmentShield => 1000
    | _ => 0
  }

  pure def purchaseCostCp(options: List[ChoiceOptionId]): int =
    options.foldl(0, (total, option) => total + purchaseOptionCostCp(option))

  pure def draftStartingCurrencyFinalization(draft: Draft): StartingCurrencyFinalization =
    startingCurrencyAfterAvailableCopperPieces(
      draft.startingCurrencyCp,
      [draft.purchaseCostCp],
    )

  pure def draftPurchasesAreAffordable(draft: Draft): bool = match draftStartingCurrencyFinalization(draft) {
    | StartingCurrencyReady(_) => true
    | UnsupportedCurrencyFacts => false
    | PurchasesExceedStartingCurrency => false
  }

  pure def hasPositiveCurrencyEquipmentPath(draft: Draft): bool =
    hasClassEquipment(draft)
      and hasBackgroundEquipment(draft)
      and (
        classEquipmentHasStartingCurrency(draft)
          or backgroundEquipmentHasStartingCurrency(draft)
      )

  pure def hasEquipmentPurchase(draft: Draft): bool =
    draft.purchasedArmor or draft.purchasedShield or draft.purchasedWeapon

  pure val fighterStandardArray: AbilityScores = {
    strength: 15,
    dexterity: 14,
    constitution: 13,
    intelligence: 8,
    wisdom: 10,
    charisma: 12,
  }

  pure val standardArrayScoreSet: Set[int] = Set(15, 14, 13, 12, 10, 8)

  pure def abilityScoreSet(scores: AbilityScores): Set[int] =
    Set(scores.strength, scores.dexterity, scores.constitution, scores.intelligence, scores.wisdom, scores.charisma)

  pure def isStandardArrayAssignment(scores: AbilityScores): bool =
    abilityScoreSet(scores) == standardArrayScoreSet

  pure def pointBuyCost(score: int): int =
    if (score == 8) 0
    else if (score == 9) 1
    else if (score == 10) 2
    else if (score == 11) 3
    else if (score == 12) 4
    else if (score == 13) 5
    else if (score == 14) 7
    else if (score == 15) 9
    else 0

  pure def isPointBuyScore(score: int): bool =
    score >= 8 and score <= 15

  pure def pointBuyTotalCost(scores: AbilityScores): int =
    pointBuyCost(scores.strength)
      + pointBuyCost(scores.dexterity)
      + pointBuyCost(scores.constitution)
      + pointBuyCost(scores.intelligence)
      + pointBuyCost(scores.wisdom)
      + pointBuyCost(scores.charisma)

  pure def isPointBuyAssignment(scores: AbilityScores): bool =
    isPointBuyScore(scores.strength)
      and isPointBuyScore(scores.dexterity)
      and isPointBuyScore(scores.constitution)
      and isPointBuyScore(scores.intelligence)
      and isPointBuyScore(scores.wisdom)
      and isPointBuyScore(scores.charisma)
      and pointBuyTotalCost(scores) <= 27

  // Random Generation: each score is the total of the highest three of four d6s.
  pure def isRandomGenerationScore(score: int): bool =
    score >= 3 and score <= 18

  pure def isRandomGenerationAssignment(scores: AbilityScores): bool =
    isRandomGenerationScore(scores.strength)
      and isRandomGenerationScore(scores.dexterity)
      and isRandomGenerationScore(scores.constitution)
      and isRandomGenerationScore(scores.intelligence)
      and isRandomGenerationScore(scores.wisdom)
      and isRandomGenerationScore(scores.charisma)

  pure def isValidAbilityScoreAssignment(method: SupportedAbilityScoreMethod, scores: AbilityScores): bool = match method {
    | StandardArray => isStandardArrayAssignment(scores)
    | PointBuy => isPointBuyAssignment(scores)
    | RandomGeneration => isRandomGenerationAssignment(scores)
  }

  pure def openCreationHoles(draft: Draft): Set[HoleId] = {
    val initial = Set(
      if (hasProgression(draft)) Set() else Set(HProgression),
      if (draft.background) Set() else Set(HBackground),
      if (draft.species) Set() else Set(HSpecies),
      if (draft.abilityScores) Set() else Set(HAbilityScores),
      if (draft.languages) Set() else Set(HLanguages),
      if (draft.alignment) Set() else Set(HAlignment),
    ).flatten()

    val classGranted =
      if (hasFighterProgression(draft))
        Set(
          if (draft.classSkills) Set() else Set(HClassSkills),
          if (draft.fighterFightingStyle) Set() else Set(HFighterFightingStyle),
          if (draft.fighterWeaponMastery) Set() else Set(HFighterWeaponMastery),
          if (hasClassEquipment(draft)) Set() else Set(HClassEquipment),
        ).flatten()
      else if (hasWizardProgression(draft))
        Set(
          if (draft.classSkills) Set() else Set(HClassSkills),
          if (hasClassEquipment(draft)) Set() else Set(HClassEquipment),
        ).flatten()
      else Set()

    val backgroundGranted =
      if (draft.background)
        Set(
          if (draft.backgroundAbilityScoreIncrease) Set() else Set(HBackgroundAbilityScoreIncrease),
          if (draft.backgroundTool) Set() else Set(HBackgroundTool),
          if (hasBackgroundEquipment(draft)) Set() else Set(HBackgroundEquipment),
        ).flatten()
      else Set()

    val purchasedEquipment =
      if (hasPositiveCurrencyEquipmentPath(draft))
        Set(
          if (hasEquipmentPurchase(draft)) Set() else Set(HEquipmentPurchase),
          if (draft.purchasedShield and not(draft.loadoutShield)) Set(HLoadoutShield) else Set(),
        ).flatten()
      else Set()

    val weaponLoadout =
      if (ownsWeapon(draft) and not(draft.loadoutWeapon))
        Set(HLoadoutWeapon)
      else Set()

    val armorLoadout =
      if ((draft.purchasedArmor or classEquipmentHasBundleArmor(draft)) and not(draft.loadoutArmor))
        Set(HLoadoutArmor)
      else Set()

    initial.union(classGranted).union(backgroundGranted).union(purchasedEquipment).union(weaponLoadout).union(armorLoadout)
  }

  pure def finalizeDraft(draft: Draft): FinalizationStatus =
    if (openCreationHoles(draft) != Set()) Incomplete
    else if (
      hasProgression(draft) and draft.background and draft.species
      and draft.abilityScores and draft.languages and draft.alignment
      and (
        (hasFighterProgression(draft) and draft.classSkills and draft.fighterFightingStyle and draft.fighterWeaponMastery)
        or (hasWizardProgression(draft) and draft.classSkills)
      )
      and draft.backgroundAbilityScoreIncrease
      and draft.backgroundTool and hasClassEquipment(draft) and hasBackgroundEquipment(draft)
      and draftPurchasesAreAffordable(draft)
      and (
        (classEquipmentHasBundleWeapon(draft) and draft.loadoutWeapon)
        or (hasEquipmentPurchase(draft)
          and (not(draft.purchasedArmor) or draft.loadoutArmor)
          and (not(draft.purchasedShield) or draft.loadoutShield)
          and (not(ownsWeapon(draft)) or draft.loadoutWeapon))
      )
    ) Ready
    else Invalid

  pure def holeKind(hole: HoleId): HoleKind = match hole {
    | HAbilityScores => AbilityScoreHole
    | HProgression => ProgressionHole
    | _ => ChoiceHole
  }

  pure def fillHole(fill: Fill): HoleId = match fill {
    | FChoice(v) => v.hole
    | FAbilityScores(v) => v.hole
    | FProgression(v) => v.hole
  }

  pure def fillKindMatchesHole(fill: Fill, hole: HoleId): bool = match fill {
    | FChoice(_) => holeKind(hole) == ChoiceHole
    | FAbilityScores(_) => holeKind(hole) == AbilityScoreHole
    | FProgression(_) => holeKind(hole) == ProgressionHole
  }

  pure def validOptions(hole: HoleId): Set[ChoiceOptionId] = match hole {
    | HBackground => Set(OBackgroundSoldier)
    | HSpecies => Set(OSpeciesOrc)
    | HLanguages => Set(
        OLanguageCommonSignLanguage,
        OLanguageDraconic,
        OLanguageDwarvish,
        OLanguageElvish,
        OLanguageGiant,
        OLanguageGnomish,
        OLanguageGoblin,
        OLanguageHalfling,
        OLanguageOrc,
      )
    | HAlignment => Set(
        OAlignmentLawfulGood,
        OAlignmentNeutralGood,
        OAlignmentChaoticGood,
        OAlignmentLawfulNeutral,
        OAlignmentNeutralNeutral,
        OAlignmentChaoticNeutral,
        OAlignmentLawfulEvil,
        OAlignmentNeutralEvil,
        OAlignmentChaoticEvil,
      )
    | HClassSkills => Set(
        OSkillAcrobatics,
        OSkillAnimalHandling,
        OSkillAthletics,
        OSkillHistory,
        OSkillInsight,
        OSkillIntimidation,
        OSkillPersuasion,
        OSkillPerception,
        OSkillSurvival,
      )
    | HFighterFightingStyle => Set(OFightingStyleDefense)
    | HFighterWeaponMastery => Set(OWeaponLongsword, OWeaponSpear, OWeaponFlail, OWeaponShortbow)
    | HBackgroundAbilityScoreIncrease => Set(
        OBackgroundAsiStrDex,
        OBackgroundAsiStrCon,
        OBackgroundAsiDexStr,
        OBackgroundAsiDexCon,
        OBackgroundAsiConStr,
        OBackgroundAsiConDex,
        OBackgroundAsiOneEach,
      )
    | HBackgroundTool => Set(OToolDiceSet)
    | HClassEquipment => Set(OClassEquipmentPackageA, OClassEquipmentPackageB, OClassEquipmentCoins)
    | HBackgroundEquipment => Set(OBackgroundEquipmentPack, OBackgroundEquipmentCoins)
    | HEquipmentPurchase => Set(OArmorChainMail, OWeaponLongsword, OWeaponDagger, OWeaponFlail, OWeaponQuarterstaff, OEquipmentShield)
    | HLoadoutArmor => Set(OLoadoutWorn)
    | HLoadoutShield => Set(OLoadoutWielded)
    | HLoadoutWeapon => Set(OLoadoutWieldedOneHanded, OLoadoutWieldedTwoHanded)
    | HAbilityScores => Set()
    | HProgression => Set()
  }

  pure def supportedOptions(hole: HoleId): Set[ChoiceOptionId] = match hole {
    | HLanguages => Set(OLanguageDwarvish, OLanguageGoblin)
    | HAlignment => Set(OAlignmentLawfulGood)
    | HClassSkills => Set(OSkillPerception, OSkillSurvival)
    | HFighterWeaponMastery => Set(OWeaponLongsword, OWeaponSpear, OWeaponFlail)
    | HBackgroundAbilityScoreIncrease => Set(OBackgroundAsiStrCon)
    | HClassEquipment => Set(OClassEquipmentPackageA, OClassEquipmentPackageB, OClassEquipmentCoins)
    | HBackgroundEquipment => Set(OBackgroundEquipmentPack, OBackgroundEquipmentCoins)
    | _ => validOptions(hole)
  }

  pure def minimumChoiceCount(hole: HoleId): int = match hole {
    | HLanguages => 2
    | HClassSkills => 2
    | HFighterWeaponMastery => 3
    | _ => 1
  }

  pure def maximumChoiceCount(hole: HoleId): int =
    if (hole == HEquipmentPurchase) 3 else minimumChoiceCount(hole)

  pure def allOptionsIn(options: List[ChoiceOptionId], allowed: Set[ChoiceOptionId]): bool =
    options.foldl(true, (valid, option) => valid and allowed.contains(option))

  pure def hasDuplicateOptions(options: List[ChoiceOptionId]): bool =
    options.foldl({ seen: Set(), duplicate: false }, (acc, option) =>
      {
        seen: acc.seen.union(Set(option)),
        duplicate: acc.duplicate or acc.seen.contains(option),
      }).duplicate

  pure val progressionLevelFrontiers: ProgressionClassUnit -> int =
    Map(FighterClassUnit -> 2, WizardClassUnit -> 1)

  // This slice only creates single-class characters: mixed paths the runtime
  // supports are outside it.
  pure def supportsClassPath(classPath: List[ProgressionClassUnit]): bool =
    if (classPath.length() == 0) false
    else {
      val startingClass = classPath[0]
      classPath.length() <= progressionLevelFrontiers.get(startingClass)
        and classPath.foldl(true, (sameClass, classUnit) => sameClass and classUnit == startingClass)
    }

  // The runtime refuses this path because its Wizard frontier is 9. This model
  // refuses it, whatever its length, because it mixes classes.
  pure val mixedClassPathPastWizardFrontier: List[ProgressionClassUnit] =
    [
      FighterClassUnit,
      WizardClassUnit, WizardClassUnit, WizardClassUnit, WizardClassUnit, WizardClassUnit,
      WizardClassUnit, WizardClassUnit, WizardClassUnit, WizardClassUnit, WizardClassUnit,
      WizardClassUnit,
    ]

  pure def fillIssue(fill: Fill, fillIndex: int, open: Set[HoleId], previousFills: List[Fill]): Set[FillIssue] = {
    val hole = fillHole(fill)
    val duplicate = previousFills.foldl(false, (found, prior) => found or fillHole(prior) == hole)
    if (duplicate) Set({ fillIndex: fillIndex, hole: hole, code: DuplicateFill })
    else if (not(open.contains(hole))) Set({ fillIndex: fillIndex, hole: hole, code: UnknownHole })
    else if (not(fillKindMatchesHole(fill, hole))) Set({ fillIndex: fillIndex, hole: hole, code: WrongFillKind })
    else match fill {
      | FChoice(v) =>
          val cardinalityIssues =
            Set(
              if (v.options.length() < minimumChoiceCount(hole))
                Set({ fillIndex: fillIndex, hole: hole, code: TooFewChoices })
              else Set(),
              if (v.options.length() > maximumChoiceCount(hole))
                Set({ fillIndex: fillIndex, hole: hole, code: TooManyChoices })
              else Set(),
            ).flatten()
          val optionIssues =
            if (hasDuplicateOptions(v.options) or not(allOptionsIn(v.options, validOptions(hole))))
              Set({ fillIndex: fillIndex, hole: hole, code: InvalidChoice })
            else if (not(allOptionsIn(v.options, supportedOptions(hole))))
              Set({ fillIndex: fillIndex, hole: hole, code: UnsupportedChoice })
            else Set()
          cardinalityIssues.union(optionIssues)
      | FAbilityScores(v) =>
          if (isValidAbilityScoreAssignment(v.method, v.scores)) Set()
          else Set({ fillIndex: fillIndex, hole: hole, code: InvalidAbilityScores })
      | FProgression(v) =>
          if (supportsClassPath(v.classPath)) Set()
          else Set({ fillIndex: fillIndex, hole: hole, code: UnsupportedClassPath })
    }
  }

  pure def fillIssuesForBatch(fills: List[Fill], open: Set[HoleId]): Set[FillIssue] =
    fills.foldl({ fillIndex: 0, prior: [], issues: Set() }, (acc, fill) =>
      {
        fillIndex: acc.fillIndex + 1,
        prior: acc.prior.concat([fill]),
        issues: acc.issues.union(fillIssue(fill, acc.fillIndex, open, acc.prior)),
      }).issues

  pure def optionSelected(options: List[ChoiceOptionId], target: ChoiceOptionId): bool =
    options.foldl(false, (found, option) => found or option == target)

  pure def progressionSelection(classPath: List[ProgressionClassUnit]): ProgressionSelection =
    if (not(supportsClassPath(classPath))) NoProgression
    else if (classPath.length() == 1)
      SelectedProgression(LevelOneProgression({ startingClass: classPath[0] }))
    else SelectedProgression(fighterLevel2Progression)

  pure def selectedClassEquipment(draft: Draft, options: List[ChoiceOptionId]): ClassEquipmentSelection =
    if (optionSelected(options, OClassEquipmentCoins)) ClassEquipmentCoinGrant
    else if (hasWizardProgression(draft) and optionSelected(options, OClassEquipmentPackageA))
      ClassEquipmentItemBundleWithWeaponAndCurrency
    else if (hasWizardProgression(draft)) ClassEquipmentCoinGrant
    else ClassEquipmentItemBundleWithCurrency

  pure def selectedBackgroundEquipment(options: List[ChoiceOptionId]): BackgroundEquipmentSelection =
    if (optionSelected(options, OBackgroundEquipmentCoins)) BackgroundEquipmentCoinGrant
    else BackgroundEquipmentItemBundleWithCurrency

  pure def applyFill(draft: Draft, fill: Fill): Draft = match fill {
      | FChoice(v) => match v.hole {
        | HProgression => draft
        | HBackground => draft.with("background", true)
        | HSpecies => draft.with("species", true)
        | HLanguages => draft.with("languages", true)
        | HAlignment => draft.with("alignment", true)
        | HClassSkills => draft.with("classSkills", true)
        | HFighterFightingStyle => draft.with("fighterFightingStyle", true)
        | HFighterWeaponMastery => draft.with("fighterWeaponMastery", true)
        | HBackgroundAbilityScoreIncrease => draft.with("backgroundAbilityScoreIncrease", true)
        | HBackgroundTool => draft.with("backgroundTool", true)
        | HClassEquipment =>
            {
              ...draft,
              classEquipment: selectedClassEquipment(draft, v.options),
              startingCurrencyCp:
                classStartingCurrencyCp(draft, v.options)
                  + backgroundSelectionStartingCurrencyCp(draft.backgroundEquipment),
            }
        | HBackgroundEquipment =>
            {
              ...draft,
              backgroundEquipment: selectedBackgroundEquipment(v.options),
              startingCurrencyCp:
                (if (hasClassEquipment(draft)) draft.startingCurrencyCp else 0)
                  + backgroundStartingCurrencyCp(v.options),
            }
        | HEquipmentPurchase => {
            ...draft,
            purchasedArmor: optionSelected(v.options, OArmorChainMail),
            purchasedShield: optionSelected(v.options, OEquipmentShield),
            purchasedWeapon:
              optionSelected(v.options, OWeaponLongsword)
                or optionSelected(v.options, OWeaponDagger)
                or optionSelected(v.options, OWeaponFlail)
                or optionSelected(v.options, OWeaponQuarterstaff),
            purchaseCostCp: purchaseCostCp(v.options),
          }
        | HLoadoutArmor => draft.with("loadoutArmor", true)
        | HLoadoutShield => draft.with("loadoutShield", true)
        | HLoadoutWeapon => {
            ...draft,
            loadoutWeapon: true,
            loadoutWeaponTwoHanded: optionSelected(v.options, OLoadoutWieldedTwoHanded),
          }
        | HAbilityScores => draft
      }
    | FAbilityScores(_) => draft.with("abilityScores", true)
    | FProgression(v) => draft.with("progression", progressionSelection(v.classPath))
  }

  pure def applyAcceptedBatch(draft: Draft, fills: List[Fill]): Draft =
    fills.foldl(draft, (nextDraft, fill) => applyFill(nextDraft, fill))
      .with("revision", draft.revision + 1)

  // equipment.md, Two-Handed and Versatile: a weapon held in two hands leaves no
  // hand for a Shield. Any weapon may be held so (ASSUMPTIONS.md A58). The fill
  // that would put both in the loadout is refused.
  pure def shieldBesideTwoHandedIssues(draft: Draft, fills: List[Fill]): Set[FillIssue] =
    fills.foldl({ fillIndex: 0, draft: draft, issues: Set() }, (acc, fill) => {
      val filled = applyFill(acc.draft, fill)
      {
        fillIndex: acc.fillIndex + 1,
        draft: filled,
        issues:
          if (acc.issues == Set() and filled.loadoutShield and filled.loadoutWeaponTwoHanded)
            Set({ fillIndex: acc.fillIndex, hole: fillHole(fill), code: InvalidChoice })
          else acc.issues,
      }
    }).issues

  pure def fillCreationHoles(draft: Draft, expectedRevision: int, fills: List[Fill]): FillBatchResult = {
    val open = openCreationHoles(draft)
    val batchIssues = if (expectedRevision == draft.revision) Set() else Set(StaleRevision)
    val shapeIssues = fillIssuesForBatch(fills, open)
    val fillIssues =
      if (shapeIssues == Set()) shieldBesideTwoHandedIssues(draft, fills)
      else shapeIssues
    val issues = { batch: batchIssues, fills: fillIssues }

    if (batchIssues != Set() or fillIssues != Set())
      Rejected({ draft: draft, holes: open, issues: issues, finalization: finalizeDraft(draft) })
    else {
      val nextDraft = applyAcceptedBatch(draft, fills)
      Accepted({ draft: nextDraft, holes: openCreationHoles(nextDraft), finalization: finalizeDraft(nextDraft) })
    }
  }

  pure val initialManifestFills: List[Fill] = [
    FProgression({ hole: HProgression, classPath: [FighterClassUnit] }),
    FChoice({ hole: HBackground, options: [OBackgroundSoldier] }),
    FChoice({ hole: HSpecies, options: [OSpeciesOrc] }),
    FAbilityScores({ hole: HAbilityScores, method: StandardArray, scores: fighterStandardArray }),
    FChoice({ hole: HLanguages, options: [OLanguageDwarvish, OLanguageGoblin] }),
    FChoice({ hole: HAlignment, options: [OAlignmentLawfulGood] }),
  ]

  pure val manifestChoiceFills: List[Fill] = [
    FChoice({ hole: HClassSkills, options: [OSkillPerception, OSkillSurvival] }),
    FChoice({ hole: HFighterFightingStyle, options: [OFightingStyleDefense] }),
    FChoice({ hole: HFighterWeaponMastery, options: [OWeaponLongsword, OWeaponSpear, OWeaponFlail] }),
    FChoice({ hole: HBackgroundAbilityScoreIncrease, options: [OBackgroundAsiStrCon] }),
    FChoice({ hole: HBackgroundTool, options: [OToolDiceSet] }),
    FChoice({ hole: HClassEquipment, options: [OClassEquipmentCoins] }),
    FChoice({ hole: HBackgroundEquipment, options: [OBackgroundEquipmentCoins] }),
  ]

  pure val mixedPositiveCurrencyManifestChoiceFills: List[Fill] = [
    FChoice({ hole: HClassSkills, options: [OSkillPerception, OSkillSurvival] }),
    FChoice({ hole: HFighterFightingStyle, options: [OFightingStyleDefense] }),
    FChoice({ hole: HFighterWeaponMastery, options: [OWeaponLongsword, OWeaponSpear, OWeaponFlail] }),
    FChoice({ hole: HBackgroundAbilityScoreIncrease, options: [OBackgroundAsiStrCon] }),
    FChoice({ hole: HBackgroundTool, options: [OToolDiceSet] }),
    FChoice({ hole: HClassEquipment, options: [OClassEquipmentPackageA] }),
    FChoice({ hole: HBackgroundEquipment, options: [OBackgroundEquipmentCoins] }),
  ]

  pure val reverseMixedPositiveCurrencyManifestChoiceFills: List[Fill] = [
    FChoice({ hole: HClassSkills, options: [OSkillPerception, OSkillSurvival] }),
    FChoice({ hole: HFighterFightingStyle, options: [OFightingStyleDefense] }),
    FChoice({ hole: HFighterWeaponMastery, options: [OWeaponLongsword, OWeaponSpear, OWeaponFlail] }),
    FChoice({ hole: HBackgroundAbilityScoreIncrease, options: [OBackgroundAsiStrCon] }),
    FChoice({ hole: HBackgroundTool, options: [OToolDiceSet] }),
    FChoice({ hole: HClassEquipment, options: [OClassEquipmentCoins] }),
    FChoice({ hole: HBackgroundEquipment, options: [OBackgroundEquipmentPack] }),
  ]

  pure val manifestPurchaseFills: List[Fill] = [
    FChoice({ hole: HEquipmentPurchase, options: [OArmorChainMail, OWeaponLongsword, OEquipmentShield] }),
  ]

  pure val mixedPositiveCurrencyManifestPurchaseFills: List[Fill] = [
    FChoice({ hole: HEquipmentPurchase, options: [OWeaponQuarterstaff] }),
  ]

  pure val manifestLoadoutFills: List[Fill] = [
    FChoice({ hole: HLoadoutArmor, options: [OLoadoutWorn] }),
    FChoice({ hole: HLoadoutShield, options: [OLoadoutWielded] }),
    FChoice({ hole: HLoadoutWeapon, options: [OLoadoutWieldedOneHanded] }),
  ]

  pure val mixedPositiveCurrencyManifestLoadoutFills: List[Fill] = [
    FChoice({ hole: HLoadoutArmor, options: [OLoadoutWorn] }),
    FChoice({ hole: HLoadoutWeapon, options: [OLoadoutWieldedOneHanded] }),
  ]

  pure def requireAccepted(result: FillBatchResult): Draft = match result {
    | Accepted(v) => v.draft
    | Rejected(_) => emptyDraft
  }

  pure val afterInitialManifest: Draft =
    requireAccepted(fillCreationHoles(emptyDraft, 0, initialManifestFills))

  pure val afterManifestChoices: Draft =
    requireAccepted(fillCreationHoles(afterInitialManifest, 1, manifestChoiceFills))

  pure val afterManifestPurchase: Draft =
    requireAccepted(fillCreationHoles(afterManifestChoices, 2, manifestPurchaseFills))

  pure val completeManifestDraft: Draft =
    requireAccepted(fillCreationHoles(afterManifestPurchase, 3, manifestLoadoutFills))

  pure val initialHoleIds: Set[HoleId] =
    Set(HProgression, HBackground, HSpecies, HAbilityScores, HLanguages, HAlignment)

  pure val afterInitialHoleIds: Set[HoleId] =
    Set(
      HClassSkills,
      HFighterFightingStyle,
      HFighterWeaponMastery,
      HBackgroundAbilityScoreIncrease,
      HBackgroundTool,
      HClassEquipment,
      HBackgroundEquipment,
    )

}
