// -*- mode: Bluespec; -*-

module battleRuntimeChainedAttackSequenceMbt {
  import battleRuntimeWitnessProtocol.* from "./battle-runtime-witness-protocol"

  type WitnessHole =
    | DamageTypeChoice
    | TargetChoice0
    | AttackRoll0
    | DamageRoll0
    | ShieldDecision
    | HellishRebukeDecision
    | TargetChoice1
    | NobodyNear1
    | AttackRoll1
    | DamageRoll1
    | TargetChoice2
    | NobodyNear2
  type ChainedAttackSequenceScenarioOutcome = | Init | AwaitingDamageType | AwaitingInitialTarget | AwaitingStep0Attack | AwaitingStep0Damage | AwaitingShield | ShieldDeflected | AwaitingHellishRebuke | Step0NoLeapComplete | AwaitingFirstLeapTarget | AwaitingStep1Attack | AwaitingStep1Damage | Slot1LeapLimitComplete | AwaitingSecondLeapTarget | FirstLeapNobodyNear



  // RAW trace:
  // - .references/srd-5.2.1/spells.md#Chromatic Orb:
  //   choose Acid, Cold, Fire, Lightning, Poison, or Thunder; make a ranged
  //   Spell Attack; on a hit roll 3d8 damage of the chosen type; duplicate d8
  //   faces allow a leap to a different target within 30 feet; higher-level
  //   slots increase damage dice and cap leap count at the slot level.
  // - .references/srd-5.2.1/rules-glossary.md#Spell Attack.
  // - UBIQUITOUS_LANGUAGE.md: Spell Attack, Damage Roll, Damage Type, Spell
  //   Slot, and Cast Level.
  // - .references/srd-5.2.1/spells.md#Hellish Rebuke and
  //   .references/srd-5.2.1/playing-the-game.md#Reactions, A190.
  // The first target sees the caster within 60 feet. The Shield walks
  // use the same target Reaction and level 1 slot observations.
  type RebukeState = {
    orbSlotLevels: Set[int],
    casterHp: int,
    reactionAvailable: bool,
    slotsLeft: int,
  }

  type WitnessState = {
    rebuke: RebukeState,
    orbSlotUsers: Set[str],
    casterReactionAvailable: bool,
    qDamageType: str,
    qSlotLevel: int,
    qTargeted: Set[str],
    qPreviousTarget: str,
    qLeapsUsed: int,
    qStepIndex: int,
    qFirstTargetHp: int,
    qSecondTargetHp: int,
    qThirdTargetHp: int,
    qStep0AttackTotal: int,
    qStep0NaturalD20: int,
    qStep0DamageTotal: int,
    qStep0DamageHasDuplicate: bool,
    qStep1AttackTotal: int,
    qStep1NaturalD20: int,
    qStep1DamageTotal: int,
    qStep1DamageHasDuplicate: bool,
    qScenarioOutcome: ChainedAttackSequenceScenarioOutcome,
    protocol: WitnessProtocol[WitnessHole],
  }

  var qState: WitnessState

  pure def qDamageType: str = qState.qDamageType
  pure def qSlotLevel: int = qState.qSlotLevel
  pure def qTargeted: Set[str] = qState.qTargeted
  pure def qPreviousTarget: str = qState.qPreviousTarget
  pure def qLeapsUsed: int = qState.qLeapsUsed
  pure def qStepIndex: int = qState.qStepIndex
  pure def qFirstTargetHp: int = qState.qFirstTargetHp
  pure def qSecondTargetHp: int = qState.qSecondTargetHp
  pure def qThirdTargetHp: int = qState.qThirdTargetHp
  pure def qStep0AttackTotal: int = qState.qStep0AttackTotal
  pure def qStep0NaturalD20: int = qState.qStep0NaturalD20
  pure def qStep0DamageTotal: int = qState.qStep0DamageTotal
  pure def qStep0DamageHasDuplicate: bool = qState.qStep0DamageHasDuplicate
  pure def qStep1AttackTotal: int = qState.qStep1AttackTotal
  pure def qStep1NaturalD20: int = qState.qStep1NaturalD20
  pure def qStep1DamageTotal: int = qState.qStep1DamageTotal
  pure def qStep1DamageHasDuplicate: bool = qState.qStep1DamageHasDuplicate
  pure def protocolHoles: Set[WitnessHole] = qState.protocol.holes
  pure def qScenarioOutcome: ChainedAttackSequenceScenarioOutcome = qState.qScenarioOutcome

  pure val noDamageType: str = "none"
  pure val noTarget: str = "none"
  pure val firstTarget: str = "first"
  pure val secondTarget: str = "second"
  pure val legalDamageTypes: Set[str] = Set("acid", "cold", "fire", "lightning", "poison", "thunder")
  pure val noHoles: Set[WitnessHole] = Set()
  pure val damageTypeChoiceHoles: Set[WitnessHole] = Set(DamageTypeChoice)
  pure val targetChoice0Holes: Set[WitnessHole] = Set(TargetChoice0)
  pure val attackRoll0Holes: Set[WitnessHole] = Set(AttackRoll0)
  pure val damageRoll0Holes: Set[WitnessHole] = Set(DamageRoll0)
  pure val targetChoice1Holes: Set[WitnessHole] = Set(TargetChoice1, NobodyNear1)
  pure val attackRoll1Holes: Set[WitnessHole] = Set(AttackRoll1)
  pure val damageRoll1Holes: Set[WitnessHole] = Set(DamageRoll1)
  pure val targetChoice2Holes: Set[WitnessHole] = Set(TargetChoice2, NobodyNear2)
  pure val targetFullHp: int = 12


  action recordChainedAttackState(
    rebuke: RebukeState,
    damageType: str,
    slotLevel: int,
    targeted: Set[str],
    previousTarget: str,
    leapsUsed: int,
    stepIndex: int,
    firstTargetHp: int,
    secondTargetHp: int,
    thirdTargetHp: int,
    step0AttackTotal: int,
    step0NaturalD20: int,
    step0DamageTotal: int,
    step0DamageHasDuplicate: bool,
    step1AttackTotal: int,
    step1NaturalD20: int,
    step1DamageTotal: int,
    step1DamageHasDuplicate: bool,
    scenarioOutcome: ChainedAttackSequenceScenarioOutcome,
    protocol: WitnessProtocol[WitnessHole],
  ): bool = all {
    qState' = {
      rebuke: rebuke,
      orbSlotUsers: if (slotLevel > 0) Set("caster") else Set(),
      casterReactionAvailable: true,
      qDamageType: damageType,
      qSlotLevel: slotLevel,
      qTargeted: targeted,
      qPreviousTarget: previousTarget,
      qLeapsUsed: leapsUsed,
      qStepIndex: stepIndex,
      qFirstTargetHp: firstTargetHp,
      qSecondTargetHp: secondTargetHp,
      qThirdTargetHp: thirdTargetHp,
      qStep0AttackTotal: step0AttackTotal,
      qStep0NaturalD20: step0NaturalD20,
      qStep0DamageTotal: step0DamageTotal,
      qStep0DamageHasDuplicate: step0DamageHasDuplicate,
      qStep1AttackTotal: step1AttackTotal,
      qStep1NaturalD20: step1NaturalD20,
      qStep1DamageTotal: step1DamageTotal,
      qStep1DamageHasDuplicate: step1DamageHasDuplicate,
      qScenarioOutcome: scenarioOutcome,
      protocol: protocol,
    },
  }

  action init = initBattle(Set(1, 2), 0)
  // The Rebuke walks use a level 1 orb so the second hit ends the cast.
  action initWithRebuke = initBattle(Set(1), 1)

  action initBattle(orbSlotLevels: Set[int], slotsLeft: int): bool = recordChainedAttackState(
    { orbSlotLevels: orbSlotLevels, casterHp: 12, reactionAvailable: true, slotsLeft: slotsLeft },
    noDamageType,
    0,
    Set(),
    noTarget,
    0,
    0,
    targetFullHp,
    targetFullHp,
    targetFullHp,
    0,
    0,
    0,
    false,
    0,
    0,
    0,
    false,
    Init,
    witnessInit(DamageTypeChoice),
  )

  action doStartCast = {
    nondet slotLevel = qState.rebuke.orbSlotLevels.oneOf()
    all {
      qScenarioOutcome == Init,
      recordChainedAttackState(
        qState.rebuke,
        noDamageType,
        slotLevel,
        Set(),
        noTarget,
        0,
        0,
        targetFullHp,
        targetFullHp,
        targetFullHp,
        0,
        0,
        0,
        false,
        0,
        0,
        0,
        false,
        AwaitingDamageType,
    witnessNeedsHoles(damageTypeChoiceHoles),
  ),
    }
  }

  action doChooseDamageType = {
    nondet damageType = legalDamageTypes.oneOf()
    all {
      protocolHoles == damageTypeChoiceHoles,
      recordChainedAttackState(
        qState.rebuke,
        damageType,
        qSlotLevel,
        Set(),
        noTarget,
        0,
        0,
        targetFullHp,
        targetFullHp,
        targetFullHp,
        0,
        0,
        0,
        false,
        0,
        0,
        0,
        false,
        AwaitingInitialTarget,
    witnessNeedsHoles(targetChoice0Holes),
  ),
    }
  }

  action doChooseInitialTarget = all {
    protocolHoles == targetChoice0Holes,
    recordChainedAttackState(
      qState.rebuke,
      qDamageType,
      qSlotLevel,
      Set(firstTarget),
      firstTarget,
      0,
      0,
      targetFullHp,
      targetFullHp,
      targetFullHp,
      0,
      0,
      0,
      false,
      0,
      0,
      0,
      false,
      AwaitingStep0Attack,
    witnessNeedsHoles(attackRoll0Holes),
  ),
  }

  action doResolveStep0AttackHit = all {
    protocolHoles == attackRoll0Holes,
    recordChainedAttackState(
      qState.rebuke,
      qDamageType,
      qSlotLevel,
      qTargeted,
      qPreviousTarget,
      qLeapsUsed,
      0,
      targetFullHp,
      targetFullHp,
      targetFullHp,
      18,
      12,
      0,
      false,
      0,
      0,
      0,
      false,
      AwaitingStep0Damage,
    witnessNeedsHoles(damageRoll0Holes),
  ),
  }

  action doResolveStep0DamageNoDuplicate = {
    val damageTotal = if (qSlotLevel == 1) 6 else 10
    val selfHit = qPreviousTarget == "caster"
    all {
      protocolHoles == damageRoll0Holes,
      recordChainedAttackState(
        if (selfHit) { ...qState.rebuke, casterHp: qState.rebuke.casterHp - damageTotal } else qState.rebuke,
        qDamageType,
        qSlotLevel,
        qTargeted,
        qPreviousTarget,
        0,
        0,
        if (selfHit) targetFullHp else targetFullHp - damageTotal,
        targetFullHp,
        targetFullHp,
        qStep0AttackTotal,
        qStep0NaturalD20,
        damageTotal,
        false,
        0,
        0,
        0,
        false,
        Step0NoLeapComplete,
    witnessResolved(DamageTypeChoice),
  ),
    }
  }

  action doResolveStep0DamageDuplicate = {
    val damageTotal = if (qSlotLevel == 1) 9 else 10
    val canRebuke = qState.rebuke.reactionAvailable and qState.rebuke.slotsLeft > 0
    all {
      protocolHoles == damageRoll0Holes,
      recordChainedAttackState(
        qState.rebuke,
        qDamageType,
        qSlotLevel,
        qTargeted,
        firstTarget,
        0,
        0,
        targetFullHp - damageTotal,
        targetFullHp,
        targetFullHp,
        qStep0AttackTotal,
        qStep0NaturalD20,
        damageTotal,
        true,
        0,
        0,
        0,
        false,
        if (canRebuke) AwaitingHellishRebuke else AwaitingFirstLeapTarget,
        witnessNeedsHoles(if (canRebuke) Set(HellishRebukeDecision) else targetChoice1Holes),
      ),
    }
  }

  action resumeLeap(rebuke: RebukeState): bool = all {
    protocolHoles == Set(HellishRebukeDecision),
    qState' = {
      ...qState,
      rebuke: rebuke,
      qScenarioOutcome: AwaitingFirstLeapTarget,
      protocol: witnessNeedsHoles(targetChoice1Holes),
    },
  }

  action doDeclineRebuke = resumeLeap(qState.rebuke)

  // The caster fails the Dexterity save. The two d10s show 2 and 3.
  action doCastRebuke = resumeLeap({
    ...qState.rebuke,
    casterHp: qState.rebuke.casterHp - (2 + 3),
    reactionAvailable: false,
    slotsLeft: qState.rebuke.slotsLeft - 1,
  })

  action doChooseFirstLeapTarget = all {
    protocolHoles == targetChoice1Holes,
    qTargeted == Set(firstTarget),
    qLeapsUsed < qSlotLevel,
    recordChainedAttackState(
      qState.rebuke,
      qDamageType,
      qSlotLevel,
      Set(firstTarget, secondTarget),
      secondTarget,
      1,
      1,
      qFirstTargetHp,
      targetFullHp,
      targetFullHp,
      qStep0AttackTotal,
      qStep0NaturalD20,
      qStep0DamageTotal,
      qStep0DamageHasDuplicate,
      0,
      0,
      0,
      false,
      AwaitingStep1Attack,
    witnessNeedsHoles(attackRoll1Holes),
  ),
  }

  // The table finds nobody to leap to: the spell ends with the first damage.
  action doFirstLeapFindsNobody = all {
    protocolHoles == targetChoice1Holes,
    recordChainedAttackState(
      qState.rebuke,
      qDamageType,
      qSlotLevel,
      qTargeted,
      qPreviousTarget,
      0,
      0,
      qFirstTargetHp,
      targetFullHp,
      targetFullHp,
      qStep0AttackTotal,
      qStep0NaturalD20,
      qStep0DamageTotal,
      qStep0DamageHasDuplicate,
      0,
      0,
      0,
      false,
      FirstLeapNobodyNear,
    witnessResolved(DamageTypeChoice),
  ),
  }

  action doResolveStep1AttackHit = all {
    protocolHoles == attackRoll1Holes,
    recordChainedAttackState(
      qState.rebuke,
      qDamageType,
      qSlotLevel,
      qTargeted,
      qPreviousTarget,
      qLeapsUsed,
      1,
      qFirstTargetHp,
      targetFullHp,
      targetFullHp,
      qStep0AttackTotal,
      qStep0NaturalD20,
      qStep0DamageTotal,
      qStep0DamageHasDuplicate,
      18,
      12,
      0,
      false,
      AwaitingStep1Damage,
    witnessNeedsHoles(damageRoll1Holes),
  ),
  }

  action doResolveStep1DuplicateDamageSlot1Limit = all {
    qSlotLevel == 1,
    protocolHoles == damageRoll1Holes,
    recordChainedAttackState(
      qState.rebuke,
      qDamageType,
      qSlotLevel,
      qTargeted,
      qPreviousTarget,
      1,
      1,
      qFirstTargetHp,
      9,
      targetFullHp,
      qStep0AttackTotal,
      qStep0NaturalD20,
      qStep0DamageTotal,
      qStep0DamageHasDuplicate,
      qStep1AttackTotal,
      qStep1NaturalD20,
      3,
      true,
      Slot1LeapLimitComplete,
    witnessResolved(DamageTypeChoice),
  ),
  }

  action doResolveStep1DuplicateDamageSlot2AllowsLeap = all {
    qSlotLevel == 2,
    protocolHoles == damageRoll1Holes,
    recordChainedAttackState(
      qState.rebuke,
      qDamageType,
      qSlotLevel,
      qTargeted,
      qPreviousTarget,
      1,
      1,
      qFirstTargetHp,
      8,
      targetFullHp,
      qStep0AttackTotal,
      qStep0NaturalD20,
      qStep0DamageTotal,
      qStep0DamageHasDuplicate,
      qStep1AttackTotal,
      qStep1NaturalD20,
      4,
      true,
      AwaitingSecondLeapTarget,
    witnessNeedsHoles(targetChoice2Holes),
  ),
  }

  // SRD spells.md:165-167,4914-4915. Both know Shield, both have a spare
  // slot. Only the Orb caster is already using a slot on this turn.
  action initWithShield = initBattle(Set(1), 1)

  action doTargetCaster = all {
    protocolHoles == targetChoice0Holes,
    qState' = {
      ...qState,
      qTargeted: Set("caster"),
      qPreviousTarget: "caster",
      qScenarioOutcome: AwaitingStep0Attack,
      protocol: witnessNeedsHoles(attackRoll0Holes),
    },
  }

  action doHitShieldUser = {
    val mayShield = not(qState.orbSlotUsers.contains(qPreviousTarget))
    all {
      protocolHoles == attackRoll0Holes,
      qState' = {
        ...qState,
        qStep0NaturalD20: 8,
        qStep0AttackTotal: 8 + 5,
        qScenarioOutcome: if (mayShield) AwaitingShield else AwaitingStep0Damage,
        protocol: witnessNeedsHoles(if (mayShield) Set(ShieldDecision) else damageRoll0Holes),
      },
    }
  }

  action doShieldAgainstOrb = all {
    protocolHoles == Set(ShieldDecision),
    qStep0AttackTotal < 10 + 5,
    qState' = {
      ...qState,
      rebuke: { ...qState.rebuke, reactionAvailable: false, slotsLeft: qState.rebuke.slotsLeft - 1 },
      qScenarioOutcome: ShieldDeflected,
      protocol: witnessResolved(DamageTypeChoice),
    },
  }

  action selfShieldStep = any {
    doStartCast, doChooseDamageType, doTargetCaster, doHitShieldUser, doResolveStep0DamageNoDuplicate,
  }

  action defenderShieldStep = any {
    doStartCast, doChooseDamageType, doChooseInitialTarget, doHitShieldUser, doShieldAgainstOrb,
  }

  action declineRebukeStep = any {
    doStartCast,
    doChooseDamageType,
    doChooseInitialTarget,
    doResolveStep0AttackHit,
    doResolveStep0DamageDuplicate,
    doDeclineRebuke,
    doChooseFirstLeapTarget,
    doResolveStep1AttackHit,
    doResolveStep1DuplicateDamageSlot1Limit,
  }

  action castRebukeStep = any {
    doStartCast,
    doChooseDamageType,
    doChooseInitialTarget,
    doResolveStep0AttackHit,
    doResolveStep0DamageDuplicate,
    doCastRebuke,
    doChooseFirstLeapTarget,
    doResolveStep1AttackHit,
    doResolveStep1DuplicateDamageSlot1Limit,
  }

  action step = any {
    doStartCast,
    doChooseDamageType,
    doChooseInitialTarget,
    doResolveStep0AttackHit,
    doResolveStep0DamageNoDuplicate,
    doResolveStep0DamageDuplicate,
    doChooseFirstLeapTarget,
    doFirstLeapFindsNobody,
    doResolveStep1AttackHit,
    doResolveStep1DuplicateDamageSlot1Limit,
    doResolveStep1DuplicateDamageSlot2AllowsLeap,
  }
}
