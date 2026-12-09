// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.enemy-zero-hit-point-temporary-hit-points
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt unit-feature.enemy-zero-hit-point-temporary-hit-points

module battleRuntimeDarkOnesBlessingMbt {
  import battleRuntimeWitnessProtocol.* from "./battle-runtime-witness-protocol"
  import unitFeatureDarkOnesBlessingCore.* from "../shared-algebras/proofs/rule-core/unit-feature-dark-ones-blessing-core"

  import unitFeaturePoolCostCore.resolveTemporaryHitPointsChoice from "../shared-algebras/proofs/rule-core/unit-feature-pool-cost-core"

  type WitnessHole = | DarkOnesBlessing

  type DarkOnesBlessingScenarioOutcome = | Init | SelfKill | NearbyOtherKill | OutOfRangeRejected | NonEnemyRejected | MinimumTemporaryHitPoints | TemporaryHitPointReplacement | GainLowerTemporaryHitPoints


  type WitnessState = {
    qWarlockTempHp: int,
    qTargetHp: int,
    qScenarioOutcome: DarkOnesBlessingScenarioOutcome,
    protocol: WitnessProtocol[WitnessHole],
  }

  var qState: WitnessState

  pure def qWarlockTempHp: int = qState.qWarlockTempHp
  pure def qTargetHp: int = qState.qTargetHp
  pure def qScenarioOutcome: DarkOnesBlessingScenarioOutcome = qState.qScenarioOutcome

  pure val witnessedCharismaModifier: int = 3
  pure val witnessedWarlockLevel: int = 3
  pure val witnessedTemporaryHitPoints: int =
    darkOnesBlessingTemporaryHitPoints(witnessedCharismaModifier, witnessedWarlockLevel)

  action recordProjection(
    warlockTempHp: int,
    targetHp: int,
    scenarioOutcome: DarkOnesBlessingScenarioOutcome,
    protocol: WitnessProtocol[WitnessHole],
  ): bool = all {
    qState' = {
      qWarlockTempHp: warlockTempHp,
      qTargetHp: targetHp,
      qScenarioOutcome: scenarioOutcome,
      protocol: protocol,
    },
  }

  action init = recordProjection(0, 5, Init,
    witnessInit(DarkOnesBlessing),
  )

  action doSelfKill = all {
    qScenarioOutcome == Init,
    recordProjection(witnessedTemporaryHitPoints, 0, SelfKill,
    witnessResolved(DarkOnesBlessing),
  ),
  }

  action doNearbyOtherKill = all {
    qScenarioOutcome == Init,
    recordProjection(witnessedTemporaryHitPoints, 0, NearbyOtherKill,
    witnessResolved(DarkOnesBlessing),
  ),
  }

  action doRejectOutOfRangeOtherKill = all {
    qScenarioOutcome == Init,
    recordProjection(0, 0, OutOfRangeRejected,
    witnessResolved(DarkOnesBlessing),
  ),
  }

  action doRejectNonEnemyKill = all {
    qScenarioOutcome == Init,
    recordProjection(0, 0, NonEnemyRejected,
    witnessResolved(DarkOnesBlessing),
  ),
  }

  action doMinimumTemporaryHitPoints = all {
    qScenarioOutcome == Init,
    recordProjection(1, 0, MinimumTemporaryHitPoints,
    witnessResolved(DarkOnesBlessing),
  ),
  }

  action doTemporaryHitPointReplacement = all {
    qScenarioOutcome == Init,
    recordProjection(resolveTemporaryHitPointsChoice(8, witnessedTemporaryHitPoints, false), 0, TemporaryHitPointReplacement,
    witnessResolved(DarkOnesBlessing),
  ),
  }

  action doGainLowerTemporaryHitPoints = all {
    qScenarioOutcome == Init,
    recordProjection(resolveTemporaryHitPointsChoice(8, witnessedTemporaryHitPoints, true), 0, GainLowerTemporaryHitPoints,
      witnessResolved(DarkOnesBlessing),
    ),
  }

  action step = any {
    doSelfKill,
    doNearbyOtherKill,
    doRejectOutOfRangeOtherKill,
    doRejectNonEnemyKill,
    doMinimumTemporaryHitPoints,
    doTemporaryHitPointReplacement,
    doGainLowerTemporaryHitPoints,
  }
}
