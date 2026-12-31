// -*- mode: Bluespec; -*-

module battleRuntimeHeatMetalObjectContactMbt {
  import battleRuntimeWitnessProtocol.* from "./battle-runtime-witness-protocol"
  import damageComponentAdjustments.* from "../shared-algebras/proofs/rule-core/damage-component-adjustments"

  type WitnessHole = | WitnessProtocolHole

  type HeatMetalObjectContactScenarioOutcome = | Init | TargetWarded | CastNoContact | CastContactDamage | RepeatBlocked | EndCasterTurn | EndTargetTurn | RepeatContactDamage | ConcentrationBroken

  type HeatMetalObjectContactWitnessState = {
    qCurrentTurnRole: str,
    qActionAvailable: bool,
    qBonusActionAvailable: bool,
    qSpellAvailable: bool,
    qRepeatAvailable: bool,
    qObjectContactEffectActive: bool,
    qCasterConcentrating: bool,
    qTargetHp: int,
    qTargetWarded: bool,
    qWardUsedThisTurn: bool,
    qTargetResistsFire: bool,
    qTargetVulnerableToFire: bool,
    qScenarioOutcome: HeatMetalObjectContactScenarioOutcome,
    protocol: WitnessProtocol[WitnessHole],
  }

  var qState: HeatMetalObjectContactWitnessState

  pure def qCurrentTurnRole: str = qState.qCurrentTurnRole
  pure def qActionAvailable: bool = qState.qActionAvailable
  pure def qBonusActionAvailable: bool = qState.qBonusActionAvailable
  pure def qSpellAvailable: bool = qState.qSpellAvailable
  pure def qRepeatAvailable: bool = qState.qRepeatAvailable
  pure def qObjectContactEffectActive: bool = qState.qObjectContactEffectActive
  pure def qCasterConcentrating: bool = qState.qCasterConcentrating
  pure def qTargetHp: int = qState.qTargetHp
  pure def qTargetWarded: bool = qState.qTargetWarded
  pure def qWardUsedThisTurn: bool = qState.qWardUsedThisTurn
  pure def qTargetResistsFire: bool = qState.qTargetResistsFire
  pure def qTargetVulnerableToFire: bool = qState.qTargetVulnerableToFire
  pure def scenarioOutcome: HeatMetalObjectContactScenarioOutcome = qState.qScenarioOutcome

  pure def heatMetalObjectContactProtocolForProjection(
    holes: Set[WitnessHole],
    scenarioOutcome: HeatMetalObjectContactScenarioOutcome,
  ): WitnessProtocol[WitnessHole] =
    if (scenarioOutcome == Init) witnessInit(WitnessProtocolHole)
    else if (holes != Set()) witnessNeedsHoles(holes)
    else witnessResolved(WitnessProtocolHole)


  pure val casterTurnRole: str = "caster"
  pure val targetTurnRole: str = "target"
  pure val initialTargetHp: int = 40
  pure val castDamage: int = 7
  pure val repeatDamage: int = 5

  // .references/srd-5.2.1/spells.md:4632, Resistance: "When the creature takes
  // damage of the chosen type before the spell ends, the creature reduces the
  // total damage taken by 1d4. A creature can benefit from this spell only once
  // per turn."
  def damageAfterWard(damage: int, resistanceDie: int): int =
    if (not(qTargetWarded) or qWardUsedThisTurn) damage
    else if (damage < resistanceDie) 0
    else damage - resistanceDie
  // playing-the-game.md:1191, Order of Application: "adjustments such as bonuses,
  // penalties, or multipliers are applied first; Resistance is applied second; and
  // Vulnerability is applied third."
  def targetHpAfterFire(damage: int, resistanceDie: int): int =
    qTargetHp - damageAmountAfterTargetAdjustments(
      damageAfterWard(damage, resistanceDie),
      FireDamage,
      {
        immunities: Set(),
        resistances: if (qTargetResistsFire) Set(FireDamage) else Set(),
        vulnerabilities: if (qTargetVulnerableToFire) Set(FireDamage) else Set(),
      },
    )

  action recordHeatMetalState(
    currentTurnRole: str,
    actionAvailable: bool,
    bonusActionAvailable: bool,
    spellAvailable: bool,
    repeatAvailable: bool,
    objectContactEffectActive: bool,
    casterConcentrating: bool,
    targetHp: int,
    targetWarded: bool,
    wardUsedThisTurn: bool,
    targetResistsFire: bool,
    targetVulnerableToFire: bool,
    lastResult: HeatMetalObjectContactScenarioOutcome,
  ): bool = all {
    qState' = {
      qCurrentTurnRole: currentTurnRole,
      qActionAvailable: actionAvailable,
      qBonusActionAvailable: bonusActionAvailable,
      qSpellAvailable: spellAvailable,
      qRepeatAvailable: repeatAvailable,
      qObjectContactEffectActive: objectContactEffectActive,
      qCasterConcentrating: casterConcentrating,
      qTargetHp: targetHp,
      qTargetWarded: targetWarded,
      qWardUsedThisTurn: wardUsedThisTurn,
      qTargetResistsFire: targetResistsFire,
      qTargetVulnerableToFire: targetVulnerableToFire,
      qScenarioOutcome: lastResult,
      protocol: heatMetalObjectContactProtocolForProjection(Set(), lastResult),
    },
  }

  action init = all {
    recordHeatMetalState(
      casterTurnRole,
      true,
      true,
      true,
      false,
      false,
      false,
      initialTargetHp,
      false,
      false,
      false,
      false,
      Init,
    ),
  }

  /**
   * Before the cast, the target gets a ward against Fire, which may have given its
   * die this turn. The target may have Resistance or Vulnerability of its own.
   */
  action doWardTarget = {
    nondet usedThisTurn = Set(true, false).oneOf()
    nondet resistsFire = Set(true, false).oneOf()
    nondet vulnerableToFire = Set(true, false).oneOf()
    all {
      qSpellAvailable,
      not(qTargetWarded),
      recordHeatMetalState(
        qCurrentTurnRole,
        qActionAvailable,
        qBonusActionAvailable,
        qSpellAvailable,
        qRepeatAvailable,
        qObjectContactEffectActive,
        qCasterConcentrating,
        qTargetHp,
        true,
        usedThisTurn,
        resistsFire,
        vulnerableToFire,
        TargetWarded,
      ),
    }
  }

  action doCastNoContact = all {
    qCurrentTurnRole == casterTurnRole,
    qActionAvailable,
    qSpellAvailable,
    not(qObjectContactEffectActive),
    recordHeatMetalState(
      casterTurnRole,
      false,
      qBonusActionAvailable,
      false,
      false,
      true,
      true,
      qTargetHp,
      qTargetWarded,
      qWardUsedThisTurn,
      qTargetResistsFire,
      qTargetVulnerableToFire,
      CastNoContact,
    ),
  }

  action doCastContactDamage = {
    nondet resistanceDie = 1.to(4).oneOf()
    all {
      qCurrentTurnRole == casterTurnRole,
      qActionAvailable,
      qSpellAvailable,
      not(qObjectContactEffectActive),
      recordHeatMetalState(
        casterTurnRole,
        false,
        qBonusActionAvailable,
        false,
        false,
        true,
        true,
        targetHpAfterFire(castDamage, resistanceDie),
        qTargetWarded,
        qTargetWarded,
        qTargetResistsFire,
        qTargetVulnerableToFire,
        CastContactDamage,
      ),
    }
  }

  action doTrySameTurnRepeatBlocked = all {
    qCurrentTurnRole == casterTurnRole,
    qObjectContactEffectActive,
    qBonusActionAvailable,
    not(qRepeatAvailable),
    recordHeatMetalState(
      casterTurnRole,
      qActionAvailable,
      qBonusActionAvailable,
      qSpellAvailable,
      false,
      true,
      true,
      qTargetHp,
      qTargetWarded,
      qWardUsedThisTurn,
      qTargetResistsFire,
      qTargetVulnerableToFire,
      RepeatBlocked,
    ),
  }

  action doEndCasterTurn = all {
    qCurrentTurnRole == casterTurnRole,
    qObjectContactEffectActive,
    qCasterConcentrating,
    recordHeatMetalState(
      targetTurnRole,
      true,
      true,
      false,
      false,
      true,
      true,
      qTargetHp,
      qTargetWarded,
      false,
      qTargetResistsFire,
      qTargetVulnerableToFire,
      EndCasterTurn,
    ),
  }

  action doEndTargetTurn = all {
    qCurrentTurnRole == targetTurnRole,
    qObjectContactEffectActive,
    qCasterConcentrating,
    recordHeatMetalState(
      casterTurnRole,
      true,
      true,
      false,
      true,
      true,
      true,
      qTargetHp,
      qTargetWarded,
      false,
      qTargetResistsFire,
      qTargetVulnerableToFire,
      EndTargetTurn,
    ),
  }

  action doRepeatContactDamage = {
    nondet resistanceDie = 1.to(4).oneOf()
    all {
      qCurrentTurnRole == casterTurnRole,
      qRepeatAvailable,
      qObjectContactEffectActive,
      qCasterConcentrating,
      qBonusActionAvailable,
      recordHeatMetalState(
        casterTurnRole,
        qActionAvailable,
        false,
        false,
        false,
        true,
        true,
        targetHpAfterFire(repeatDamage, resistanceDie),
        qTargetWarded,
        qTargetWarded,
        qTargetResistsFire,
        qTargetVulnerableToFire,
        RepeatContactDamage,
      ),
    }
  }

  action doBreakConcentration = all {
    qObjectContactEffectActive,
    qCasterConcentrating,
    recordHeatMetalState(
      qCurrentTurnRole,
      qActionAvailable,
      qBonusActionAvailable,
      qSpellAvailable,
      false,
      false,
      false,
      qTargetHp,
      qTargetWarded,
      qWardUsedThisTurn,
      qTargetResistsFire,
      qTargetVulnerableToFire,
      ConcentrationBroken,
    ),
  }

  /** A warded target takes the damage of the cast, and the Bonus Action's a turn later. */
  action wardedDamageStep = any {
    doWardTarget,
    all { qTargetWarded, doCastContactDamage },
    all { qTargetWarded, doEndCasterTurn },
    all { qTargetWarded, doEndTargetTurn },
    all { qTargetWarded, doRepeatContactDamage },
  }

  action step = any {
    doWardTarget,
    doCastNoContact,
    doCastContactDamage,
    doTrySameTurnRepeatBlocked,
    doEndCasterTurn,
    doEndTargetTurn,
    doRepeatContactDamage,
    doBreakConcentration,
  }
}
