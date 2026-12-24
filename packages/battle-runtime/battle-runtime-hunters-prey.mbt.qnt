// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.hunters-prey
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt unit-feature.hunters-prey

module battleRuntimeHuntersPreyMbt {
  import battleRuntimeWitnessProtocol.* from "./battle-runtime-witness-protocol"
  import unitFeatureHuntersPreyCore.* from "../shared-algebras/proofs/rule-core/unit-feature-hunters-prey-core"

  type WitnessHole = | WitnessProtocolHole

  type HuntersPreyScenarioOutcome = | Init | ColossusSlayer | SkipThenUseColossusSlayer | HordeBreaker | HordeBreakerAfterPrimaryMiss | RejectMissingSelection | RejectSameTarget | RejectInvalidTargetPredicate | SecondHordeBreakerUnavailable | HordeBreakerWithoutTarget

  type HuntersPreyWitnessState = {
    qColossusTargetHp: int,
    qHordeTargetHp: int,
    qColossusUsed: bool,
    qHordeBreakerUsed: bool,
    qScenarioOutcome: HuntersPreyScenarioOutcome,
    protocol: WitnessProtocol[WitnessHole],
  }

  var qState: HuntersPreyWitnessState

  pure def qColossusTargetHp: int = qState.qColossusTargetHp
  pure def qHordeTargetHp: int = qState.qHordeTargetHp
  pure def qColossusUsed: bool = qState.qColossusUsed
  pure def qHordeBreakerUsed: bool = qState.qHordeBreakerUsed
  pure def scenarioOutcome: HuntersPreyScenarioOutcome = qState.qScenarioOutcome

  pure def huntersPreyProtocolForProjection(
    holes: Set[WitnessHole],
    scenarioOutcome: HuntersPreyScenarioOutcome,
  ): WitnessProtocol[WitnessHole] =
    if (scenarioOutcome == Init) witnessInit(WitnessProtocolHole)
    else if (scenarioOutcome.in(Set(RejectMissingSelection, RejectSameTarget, RejectInvalidTargetPredicate))) witnessInvalid(WitnessProtocolHole, WInvalidFill)
    else if (holes != Set()) witnessNeedsHoles(holes)
    else witnessResolved(WitnessProtocolHole)


  action recordProjection(
    colossusTargetHp: int,
    hordeTargetHp: int,
    colossusUsed: bool,
    hordeBreakerUsed: bool,
    lastResult: HuntersPreyScenarioOutcome,
  ): bool = all {
    qState' = {
      qColossusTargetHp: colossusTargetHp,
      qHordeTargetHp: hordeTargetHp,
      qColossusUsed: colossusUsed,
      qHordeBreakerUsed: hordeBreakerUsed,
      qScenarioOutcome: lastResult,
      protocol: huntersPreyProtocolForProjection(Set(), lastResult),
    },
  }

  action init = recordProjection(7, 10, false, false, Init)

  action doColossusSlayer = all {
    scenarioOutcome == Init,
    colossusSlayerApplies({
      selectedChoice: ColossusSlayerChoice,
      hitWithWeapon: true,
      targetMissingHitPoints: true,
      usedThisTurn: false,
    }),
    recordProjection(1, 10, true, false, ColossusSlayer),
  }

  action doSkipThenUseColossusSlayer = all {
    scenarioOutcome == Init,
    recordProjection(2, 10, true, false, SkipThenUseColossusSlayer),
  }

  action doHordeBreaker = all {
    scenarioOutcome == Init,
    hordeBreakerAttackAvailable({
      selectedChoice: HordeBreakerChoice,
      madeWeaponAttack: true,
      usedThisTurn: false,
      secondTargetDifferent: true,
      secondTargetWithinFiveFeetOfOriginal: true,
      secondTargetWithinWeaponRange: true,
      secondTargetNotAttackedThisTurn: true,
    }),
    recordProjection(7, 6, false, true, HordeBreaker),
  }

  action doHordeBreakerAfterPrimaryMiss = all {
    scenarioOutcome == Init,
    recordProjection(7, 6, false, true, HordeBreakerAfterPrimaryMiss),
  }

  action doRejectMissingSelection = all {
    scenarioOutcome == Init,
    recordProjection(7, 10, false, false, RejectMissingSelection),
  }

  action doRejectSameTarget = all {
    scenarioOutcome == Init,
    recordProjection(7, 10, false, false, RejectSameTarget),
  }

  action doRejectInvalidTargetPredicate = all {
    scenarioOutcome == Init,
    recordProjection(7, 10, false, false, RejectInvalidTargetPredicate),
  }

  action doSecondHordeBreakerUnavailable = all {
    scenarioOutcome == Init,
    recordProjection(7, 10, false, true, SecondHordeBreakerUnavailable),
  }

  // Nobody else is within 5 feet of the original target: the table says so at
  // the target question, and the use counts as declined.
  action doHordeBreakerWithoutTarget = all {
    scenarioOutcome == Init,
    not(hordeBreakerAttackAvailable({
      selectedChoice: HordeBreakerChoice,
      madeWeaponAttack: true,
      usedThisTurn: false,
      secondTargetDifferent: true,
      secondTargetWithinFiveFeetOfOriginal: false,
      secondTargetWithinWeaponRange: true,
      secondTargetNotAttackedThisTurn: true,
    })),
    recordProjection(7, 10, false, false, HordeBreakerWithoutTarget),
  }

  action step = any {
    doColossusSlayer,
    doSkipThenUseColossusSlayer,
    doHordeBreaker,
    doHordeBreakerAfterPrimaryMiss,
    doRejectMissingSelection,
    doRejectSameTarget,
    doRejectInvalidTargetPredicate,
    doSecondHordeBreakerUnavailable,
    doHordeBreakerWithoutTarget,
  }
}
