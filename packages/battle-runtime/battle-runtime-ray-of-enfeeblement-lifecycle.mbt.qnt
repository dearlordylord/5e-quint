// -*- mode: Bluespec; -*-

module battleRuntimeRayOfEnfeeblementLifecycleMbt {
  import battleRuntimeWitnessProtocol.* from "./battle-runtime-witness-protocol"

  type RayOfEnfeeblementLifecycleScenarioOutcome = | Init | Resolved | NeedsHoles | Maintained | Ended

  // The enfeebled target's Acid Arrow hit the caster before the Ray: its later
  // damage falls due as the caster's turn ends. `rolled` is the damage roll that
  // waits for the 1d8.
  type LaterDamage = { pending: bool, rolled: int }

  type RayOfEnfeeblementLifecycleWitnessState = {
    qCurrentTurnRole: str,
    qActionAvailable: bool,
    qD20EffectActive: bool,
    qDamagePenaltyActive: bool,
    qCasterConcentrating: bool,
    qSpellAvailable: bool,
    qRaySlotLeft: bool,
    qLaterDamage: LaterDamage,
    qStrAttackRollDisadvantage: bool,
    qStrAbilityCheckDisadvantage: bool,
    qStrSavingThrowDisadvantage: bool,
    qLastDamageAfterPenalty: int,
    qScenarioOutcome: RayOfEnfeeblementLifecycleScenarioOutcome,
    protocol: WitnessProtocol[str],
  }

  var qState: RayOfEnfeeblementLifecycleWitnessState

  pure def qCurrentTurnRole: str = qState.qCurrentTurnRole
  pure def qActionAvailable: bool = qState.qActionAvailable
  pure def qD20EffectActive: bool = qState.qD20EffectActive
  pure def qDamagePenaltyActive: bool = qState.qDamagePenaltyActive
  pure def qCasterConcentrating: bool = qState.qCasterConcentrating
  pure def qSpellAvailable: bool = qState.qSpellAvailable
  pure def qRaySlotLeft: bool = qState.qRaySlotLeft
  pure def qLaterDamage: LaterDamage = qState.qLaterDamage
  pure def qStrAttackRollDisadvantage: bool = qState.qStrAttackRollDisadvantage
  pure def qStrAbilityCheckDisadvantage: bool = qState.qStrAbilityCheckDisadvantage
  pure def qStrSavingThrowDisadvantage: bool = qState.qStrSavingThrowDisadvantage
  pure def qLastDamageAfterPenalty: int = qState.qLastDamageAfterPenalty
  pure def openHoles: Set[str] = qState.protocol.holes
  pure def scenarioOutcome: RayOfEnfeeblementLifecycleScenarioOutcome = qState.qScenarioOutcome

  pure val casterTurnRole: str = "caster"
  pure val targetTurnRole: str = "target"
  pure val noDamageResolved: int = -1
  pure val noHoles: Set[str] = Set()
  pure val savingThrowOutcomeHoles: Set[str] = Set("SavingThrowOutcome")
  pure val laterDamageRollHoles: Set[str] = Set("LaterDamageRoll")
  pure val damagePenaltyRollHoles: Set[str] = Set("SourceDamageRollPenaltyRoll")
  pure val laterDamagePending: LaterDamage = { pending: true, rolled: noDamageResolved }
  pure val laterDamageDealt: LaterDamage = { pending: false, rolled: noDamageResolved }

  pure def damageAfterRayPenalty(rolledDamage: int, penaltyRoll: int): int =
    if (rolledDamage <= 0)
      rolledDamage
    else if (rolledDamage - penaltyRoll < 0)
      0
    else
      rolledDamage - penaltyRoll

  pure def witnessProtocolForProjection(
    holes: Set[str],
    scenarioOutcome: RayOfEnfeeblementLifecycleScenarioOutcome,
  ): WitnessProtocol[str] =
    if (scenarioOutcome == Init) witnessInit("")
    else if (holes != Set()) witnessNeedsHoles(holes)
    else witnessResolved("")

  action recordRayState(
    currentTurnRole: str,
    actionAvailable: bool,
    raySlotLeft: bool,
    effectActive: bool,
    casterConcentrating: bool,
    holes: Set[str],
    lastDamageAfterPenalty: int,
    laterDamage: LaterDamage,
    lastResult: RayOfEnfeeblementLifecycleScenarioOutcome,
  ): bool = all {
    qState' = {
      qCurrentTurnRole: currentTurnRole,
      qActionAvailable: actionAvailable,
      qSpellAvailable: raySlotLeft and currentTurnRole == casterTurnRole,
      qRaySlotLeft: raySlotLeft,
      qLaterDamage: laterDamage,
      qD20EffectActive: effectActive,
      qDamagePenaltyActive: effectActive,
      qCasterConcentrating: casterConcentrating,
      qStrAttackRollDisadvantage: effectActive,
      qStrAbilityCheckDisadvantage: effectActive,
      qStrSavingThrowDisadvantage: effectActive,
      qLastDamageAfterPenalty: lastDamageAfterPenalty,
      qScenarioOutcome: lastResult,
      protocol: witnessProtocolForProjection(holes, lastResult),
    },
  }

  action init = all {
    recordRayState(
      casterTurnRole,
      true,
      true,
      false,
      false,
      noHoles,
      noDamageResolved,
      laterDamagePending,
      Init,
    ),
  }

  action doCastFailedSave = all {
    qCurrentTurnRole == casterTurnRole,
    qActionAvailable,
    qSpellAvailable,
    openHoles == noHoles,
    recordRayState(
      casterTurnRole,
      false,
      false,
      true,
      true,
      noHoles,
      qLastDamageAfterPenalty,
      qLaterDamage,
      Resolved,
    ),
  }

  action doEndCasterTurn = all {
    qCurrentTurnRole == casterTurnRole,
    not(qLaterDamage.pending),
    openHoles == noHoles,
    recordRayState(
      targetTurnRole,
      true,
      qRaySlotLeft,
      qD20EffectActive,
      qCasterConcentrating,
      noHoles,
      qLastDamageAfterPenalty,
      qLaterDamage,
      Resolved,
    ),
  }

  action doDiscoverLaterDamage = all {
    qCurrentTurnRole == casterTurnRole,
    qLaterDamage.pending,
    openHoles == noHoles,
    recordRayState(
      casterTurnRole,
      qActionAvailable,
      qRaySlotLeft,
      qD20EffectActive,
      qCasterConcentrating,
      laterDamageRollHoles,
      qLastDamageAfterPenalty,
      qLaterDamage,
      NeedsHoles,
    ),
  }

  action laterDamageEndsCasterTurn(damage: int): bool =
    recordRayState(
      targetTurnRole,
      true,
      qRaySlotLeft,
      qD20EffectActive,
      qCasterConcentrating,
      noHoles,
      damage,
      laterDamageDealt,
      Resolved,
    )

  // An enfeebled source "subtracts 1d8 from all its damage rolls"
  // (spells.md:4499), so only then does the later roll ask for the die.
  action fillLaterDamageRoll(rolledDamage: int): bool = all {
    openHoles == laterDamageRollHoles,
    if (qDamagePenaltyActive)
      recordRayState(
        casterTurnRole,
        qActionAvailable,
        qRaySlotLeft,
        qD20EffectActive,
        qCasterConcentrating,
        damagePenaltyRollHoles,
        qLastDamageAfterPenalty,
        { ...qLaterDamage, rolled: rolledDamage },
        NeedsHoles,
      )
    else
      laterDamageEndsCasterTurn(rolledDamage),
  }

  action fillLaterDamagePenalty(penaltyRoll: int): bool = all {
    openHoles == damagePenaltyRollHoles,
    laterDamageEndsCasterTurn(damageAfterRayPenalty(qLaterDamage.rolled, penaltyRoll)),
  }

  action doFillLaterDamageRoll = {
    nondet rolledDamage = Set(2, 5, 8).oneOf()
    fillLaterDamageRoll(rolledDamage)
  }

  action doFillLaterDamagePenalty = {
    nondet penaltyRoll = Set(1, 4, 8).oneOf()
    fillLaterDamagePenalty(penaltyRoll)
  }

  action doResolveTargetDamage = {
    nondet penaltyRoll = Set(1, 4, 8).oneOf()
    all {
      qCurrentTurnRole == targetTurnRole,
      qActionAvailable,
      qD20EffectActive,
      qDamagePenaltyActive,
      openHoles == noHoles,
      recordRayState(
        targetTurnRole,
        false,
        qRaySlotLeft,
        true,
        true,
        noHoles,
        damageAfterRayPenalty(6, penaltyRoll),
        qLaterDamage,
        Resolved,
      ),
    }
  }

  action doDiscoverRepeatSave = all {
    qCurrentTurnRole == targetTurnRole,
    qD20EffectActive,
    qCasterConcentrating,
    openHoles == noHoles,
    recordRayState(
      targetTurnRole,
      qActionAvailable,
      qRaySlotLeft,
      true,
      true,
      savingThrowOutcomeHoles,
      qLastDamageAfterPenalty,
      qLaterDamage,
      NeedsHoles,
    ),
  }

  action doFillRepeatSaveFailure = all {
    qCurrentTurnRole == targetTurnRole,
    openHoles == savingThrowOutcomeHoles,
    recordRayState(
      casterTurnRole,
      true,
      qRaySlotLeft,
      true,
      true,
      noHoles,
      qLastDamageAfterPenalty,
      qLaterDamage,
      Maintained,
    ),
  }

  action doFillRepeatSaveSuccess = all {
    qCurrentTurnRole == targetTurnRole,
    openHoles == savingThrowOutcomeHoles,
    recordRayState(
      casterTurnRole,
      true,
      qRaySlotLeft,
      false,
      false,
      noHoles,
      qLastDamageAfterPenalty,
      qLaterDamage,
      Ended,
    ),
  }

  action doEndTargetTurnWithoutRay = all {
    qCurrentTurnRole == targetTurnRole,
    not(qD20EffectActive),
    openHoles == noHoles,
    recordRayState(
      casterTurnRole,
      true,
      qRaySlotLeft,
      false,
      false,
      noHoles,
      qLastDamageAfterPenalty,
      qLaterDamage,
      Resolved,
    ),
  }

  action step = any {
    doCastFailedSave,
    doEndCasterTurn,
    doDiscoverLaterDamage,
    doFillLaterDamageRoll,
    doFillLaterDamagePenalty,
    doResolveTargetDamage,
    doDiscoverRepeatSave,
    doFillRepeatSaveFailure,
    doFillRepeatSaveSuccess,
    doEndTargetTurnWithoutRay,
  }

  run test_later_damage_of_enfeebled_source_loses_1d8 = init
    .then(doCastFailedSave)
    .then(doDiscoverLaterDamage)
    .then(fillLaterDamageRoll(5))
    .expect(and {
      openHoles == damagePenaltyRollHoles,
      qCurrentTurnRole == casterTurnRole,
      qLastDamageAfterPenalty == noDamageResolved,
    })
    .then(fillLaterDamagePenalty(4))
    .expect(and {
      openHoles == noHoles,
      qCurrentTurnRole == targetTurnRole,
      qLastDamageAfterPenalty == 1,
      not(qLaterDamage.pending),
    })

  run test_later_damage_penalty_stops_at_0 = init
    .then(doCastFailedSave)
    .then(doDiscoverLaterDamage)
    .then(fillLaterDamageRoll(2))
    .then(fillLaterDamagePenalty(8))
    .expect(qLastDamageAfterPenalty == 0)

  run test_later_damage_without_ray_asks_no_1d8 = init
    .then(doDiscoverLaterDamage)
    .then(fillLaterDamageRoll(5))
    .expect(and {
      openHoles == noHoles,
      qCurrentTurnRole == targetTurnRole,
      qLastDamageAfterPenalty == 5,
    })
}
