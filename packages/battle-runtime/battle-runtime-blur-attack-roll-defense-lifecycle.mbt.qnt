// -*- mode: Bluespec; -*-

module battleRuntimeBlurAttackRollDefenseLifecycleMbt {
  import battleRuntimeWitnessProtocol.* from "./battle-runtime-witness-protocol"

  type WitnessHole = | BlurAttackRollDefense

  type BlurAttackRollDefenseLifecycleScenarioOutcome = | Init | BlurCast | BlindsightBypass | TruesightBypass | NoBypass | OtherAdvantage | NoOtherAdvantage | ConcentrationBroken


  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeBlurAttackRollDefense.* from "./battle-runtime-blur-attack-roll-defense"
  import observerSight as Sight from "../shared-algebras/proofs/rule-core/observer-sight"

  // RAW trace:
  // - .references/srd-5.2.1/spells.md#Blur:
  //   Blur is a level 2 Action spell with range Self and Concentration up to
  //   1 minute. For the duration, creatures have Disadvantage on attack rolls
  //   against the caster unless the attacker perceives the caster with
  //   Blindsight or Truesight.
  // - .references/srd-5.2.1/playing-the-game.md#Advantage/Disadvantage:
  //   Advantage and Disadvantage cancel to a normal d20 roll.
  // - UBIQUITOUS_LANGUAGE.md: Attack Roll, Advantage and Disadvantage,
  //   Concentration, Blindsight, and Truesight.
  type WitnessState = {
    qActionAvailable: bool,
    qSpellAvailable: bool,
    qSpellSlotExpended: int,
    qSlotSpellCastThisTurn: bool,
    qBlurredEffectActive: bool,
    qCasterConcentrating: bool,
    qAttackDistanceFeet: int,
    qOtherAttackAdvantage: bool,
    qAttackRollMode: str,
    qScenarioOutcome: BlurAttackRollDefenseLifecycleScenarioOutcome,
    protocol: WitnessProtocol[WitnessHole],
  }

  var qState: WitnessState

  pure def qActionAvailable: bool = qState.qActionAvailable
  pure def qSpellAvailable: bool = qState.qSpellAvailable
  pure def qSpellSlotExpended: int = qState.qSpellSlotExpended
  pure def qSlotSpellCastThisTurn: bool = qState.qSlotSpellCastThisTurn
  pure def qBlurredEffectActive: bool = qState.qBlurredEffectActive
  pure def qCasterConcentrating: bool = qState.qCasterConcentrating
  pure def qAttackDistanceFeet: int = qState.qAttackDistanceFeet
  pure def qOtherAttackAdvantage: bool = qState.qOtherAttackAdvantage
  pure def qAttackRollMode: str = qState.qAttackRollMode
  pure def qScenarioOutcome: BlurAttackRollDefenseLifecycleScenarioOutcome = qState.qScenarioOutcome

  pure val normalAttackRoll: str = "normal"
  pure val advantageAttackRoll: str = "advantage"
  pure val disadvantageAttackRoll: str = "disadvantage"

  pure def blurAttackRollDefenseWitnessCaster(
    blurredEffectActive: bool,
    casterConcentrating: bool,
  ): Combatant = {
    ...initialState.fighter,
    activeEffects: if (blurredEffectActive) Set(blurAttackRollDefenseEffect) else Set(),
    concentrating: casterConcentrating,
  }

  // The attacker has Blindsight 30 feet and Truesight 40 feet, in good light on
  // an open line.
  pure def attackerSightAt(distanceFeet: int): Sight::ObserverSightFacts = {
    observerBlinded: false,
    observerUnconscious: false,
    targetHidden: false,
    targetInvisible: false,
    targetEthereal: false,
    observerSeesInvisibleAndEthereal: false,
    blindsightRange: 30,
    truesightRange: 40,
    darkvisionRange: 0,
    darkvisionUnimpededByMagicalDarkness: false,
    normalSightInTheDarkRange: 0,
    tremorsenseRange: 0,
    stoneTremorsenseRange: 0,
    hasSpatialFacts: true,
    spatial: {
      distanceFeet: distanceFeet,
      totalCover: false,
      hasSightLine: true,
      illumination: "brightLight",
      obscuredBy: "none",
      sharedSurfaceContact: false,
      observerTouchingStone: false,
    },
  }

  pure def projectedAttackRollMode(
    blurredEffectActive: bool,
    attackDistanceFeet: int,
    otherAttackAdvantage: bool,
  ): str = {
    val blurredTargetEffects =
      if (blurredEffectActive) Set(blurAttackRollDefenseEffect) else Set()
    val otherAdvantageTargetEffects =
      if (otherAttackAdvantage) Set(GuidingBoltNextAttackAdvantage) else Set()
    match blurAttackRollDefenseAttackRollMode(
      Set(), blurredTargetEffects.union(otherAdvantageTargetEffects), true,
      attackerSightAt(attackDistanceFeet),
    ) {
      | NormalSpellAttackRoll => normalAttackRoll
      | AdvantageSpellAttackRoll => advantageAttackRoll
      | DisadvantageSpellAttackRoll => disadvantageAttackRoll
    }
  }

  run onlyBlindsightOrTruesightBypassesBlur = all {
    val blurred = Set(blurAttackRollDefenseEffect)
    val outlined = blurred.union(Set(FaerieFireOutline))
    val blindsightOnly = { ...attackerSightAt(30), truesightRange: 0 }
    val truesightOnly = { ...attackerSightAt(40), blindsightRange: 0 }
    val plainSight = { ...attackerSightAt(5), blindsightRange: 0, truesightRange: 0 }
    all {
      assert(blurAttackRollDefenseAttackRollMode(Set(), blurred, false, blindsightOnly) == NormalSpellAttackRoll),
      assert(blurAttackRollDefenseAttackRollMode(Set(), outlined, false, blindsightOnly) == AdvantageSpellAttackRoll),
      assert(blurAttackRollDefenseAttackRollMode(Set(), blurred, false,
        { ...attackerSightAt(31), truesightRange: 0 }) == DisadvantageSpellAttackRoll),
      assert(blurAttackRollDefenseAttackRollMode(Set(), blurred, false,
        { ...blindsightOnly, spatial: { ...blindsightOnly.spatial, totalCover: true } }) == DisadvantageSpellAttackRoll),
      assert(blurAttackRollDefenseAttackRollMode(Set(), blurred, true, truesightOnly) == NormalSpellAttackRoll),
      assert(blurAttackRollDefenseAttackRollMode(Set(), blurred, true, attackerSightAt(41)) == DisadvantageSpellAttackRoll),
      // Truesight works through the eyes and an open line; Blindsight doesn't.
      assert(blurAttackRollDefenseAttackRollMode(Set(), blurred, false,
        { ...truesightOnly, observerBlinded: true }) == DisadvantageSpellAttackRoll),
      assert(blurAttackRollDefenseAttackRollMode(Set(), blurred, false,
        { ...truesightOnly, spatial: { ...truesightOnly.spatial, obscuredBy: "heavyObscurement" } }) == DisadvantageSpellAttackRoll),
      assert(blurAttackRollDefenseAttackRollMode(Set(), blurred, false,
        { ...blindsightOnly, observerBlinded: true }) == NormalSpellAttackRoll),
      // The runtime reads "the attacker can't see the target" as a closed line.
      assert(blurAttackRollDefenseAttackRollMode(Set(), blurred, false,
        { ...truesightOnly, spatial: { ...truesightOnly.spatial, hasSightLine: false } }) == DisadvantageSpellAttackRoll),
      assert(blurAttackRollDefenseAttackRollMode(Set(), blurred, false,
        { ...blindsightOnly, spatial: { ...blindsightOnly.spatial, hasSightLine: false } }) == NormalSpellAttackRoll),
      // Ordinary sight, or a sense with no geometry, is no immunity.
      assert(blurAttackRollDefenseAttackRollMode(Set(), blurred, true, plainSight) == DisadvantageSpellAttackRoll),
      assert(blurAttackRollDefenseAttackRollMode(Set(), blurred, true,
        { ...truesightOnly, hasSpatialFacts: false }) == DisadvantageSpellAttackRoll),
    }
  }

  action recordBlurState(
    actionAvailable: bool,
    spellAvailable: bool,
    spellSlotExpended: int,
    slotSpellCastThisTurn: bool,
    blurredEffectActive: bool,
    casterConcentrating: bool,
    attackDistanceFeet: int,
    otherAttackAdvantage: bool,
    scenarioOutcome: BlurAttackRollDefenseLifecycleScenarioOutcome,
    protocol: WitnessProtocol[WitnessHole],
  ): bool = all {
    qState' = {
      qActionAvailable: actionAvailable,
      qSpellAvailable: spellAvailable,
      qSpellSlotExpended: spellSlotExpended,
      qSlotSpellCastThisTurn: slotSpellCastThisTurn,
      qBlurredEffectActive: blurredEffectActive,
      qCasterConcentrating: casterConcentrating,
      qAttackDistanceFeet: attackDistanceFeet,
      qOtherAttackAdvantage: otherAttackAdvantage,
      qAttackRollMode: projectedAttackRollMode(
      blurredEffectActive,
      attackDistanceFeet,
      otherAttackAdvantage,
    ),
      qScenarioOutcome: scenarioOutcome,
      protocol: protocol,
    },
  }

  action init = recordBlurState(
    true,
    true,
    0,
    false,
    false,
    false,
    60,
    false,
    Init,
    witnessInit(BlurAttackRollDefense),
  )

  action doCastBlur = all {
    qActionAvailable,
    qSpellAvailable,
    val casterAfterBlurCast = combatantWithBlurAttackRollDefenseApplied(
      blurAttackRollDefenseWitnessCaster(qBlurredEffectActive, qCasterConcentrating)
    )
    recordBlurState(
      false,
      false,
      1,
      true,
      activeEffectsContainBlurAttackRollDefense(casterAfterBlurCast.activeEffects),
      casterAfterBlurCast.concentrating,
      qAttackDistanceFeet,
      qOtherAttackAdvantage,
      BlurCast,
    witnessResolved(BlurAttackRollDefense),
  ),
  }

  action doSetBlindsightBypass = recordBlurState(
    qActionAvailable,
    qSpellAvailable,
    qSpellSlotExpended,
    qSlotSpellCastThisTurn,
    qBlurredEffectActive,
    qCasterConcentrating,
    30,
    qOtherAttackAdvantage,
    BlindsightBypass,
    witnessResolved(BlurAttackRollDefense),
  )

  action doSetTruesightBypass = recordBlurState(
    qActionAvailable,
    qSpellAvailable,
    qSpellSlotExpended,
    qSlotSpellCastThisTurn,
    qBlurredEffectActive,
    qCasterConcentrating,
    35,
    qOtherAttackAdvantage,
    TruesightBypass,
    witnessResolved(BlurAttackRollDefense),
  )

  action doClearBypass = recordBlurState(
    qActionAvailable,
    qSpellAvailable,
    qSpellSlotExpended,
    qSlotSpellCastThisTurn,
    qBlurredEffectActive,
    qCasterConcentrating,
    60,
    qOtherAttackAdvantage,
    NoBypass,
    witnessResolved(BlurAttackRollDefense),
  )

  action doSetOtherAttackAdvantage = recordBlurState(
    qActionAvailable,
    qSpellAvailable,
    qSpellSlotExpended,
    qSlotSpellCastThisTurn,
    qBlurredEffectActive,
    qCasterConcentrating,
    qAttackDistanceFeet,
    true,
    OtherAdvantage,
    witnessResolved(BlurAttackRollDefense),
  )

  action doClearOtherAttackAdvantage = recordBlurState(
    qActionAvailable,
    qSpellAvailable,
    qSpellSlotExpended,
    qSlotSpellCastThisTurn,
    qBlurredEffectActive,
    qCasterConcentrating,
    qAttackDistanceFeet,
    false,
    NoOtherAdvantage,
    witnessResolved(BlurAttackRollDefense),
  )

  action doBreakConcentration = all {
    qCasterConcentrating,
    val casterAfterConcentrationBreak = combatantWithBlurAttackRollDefenseConcentrationBroken(
      blurAttackRollDefenseWitnessCaster(qBlurredEffectActive, qCasterConcentrating)
    )
    recordBlurState(
      qActionAvailable,
      qSpellAvailable,
      qSpellSlotExpended,
      qSlotSpellCastThisTurn,
      activeEffectsContainBlurAttackRollDefense(casterAfterConcentrationBreak.activeEffects),
      casterAfterConcentrationBreak.concentrating,
      qAttackDistanceFeet,
      qOtherAttackAdvantage,
      ConcentrationBroken,
    witnessResolved(BlurAttackRollDefense),
  ),
  }

  action doStutter = recordBlurState(
    qActionAvailable,
    qSpellAvailable,
    qSpellSlotExpended,
    qSlotSpellCastThisTurn,
    qBlurredEffectActive,
    qCasterConcentrating,
    qAttackDistanceFeet,
    qOtherAttackAdvantage,
    qScenarioOutcome,
    qState.protocol,)

  action step = any {
    doCastBlur,
    doSetBlindsightBypass,
    doSetTruesightBypass,
    doClearBypass,
    doSetOtherAttackAdvantage,
    doClearOtherAttackAdvantage,
    doBreakConcentration,
    doStutter,
  }
}
