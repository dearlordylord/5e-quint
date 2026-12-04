// -*- mode: Bluespec; -*-

module battleRuntimeLoadingWeaponMbt {
  import loadingWeaponCore.* from "../shared-algebras/proofs/rule-core/loading-weapon-core"

  type LoadingWitnessState = {
    actionAvailable: bool,
    remainingAttacks: int,
    bolts: int,
    acceptedFires: Set[LoadingWeaponFire],
    triedSecondCrossbow: bool,
    result: str,
  }

  var qState: LoadingWitnessState

  pure val crossbowFire = { occurrence: ActionFiringOccurrence(1), weapon: "crossbow:first" }

  def canFire: bool = loadingWeaponFireAllowed(crossbowFire, qState.acceptedFires)

  action init = qState' = {
    actionAvailable: true,
    remainingAttacks: 0,
    bolts: 2,
    acceptedFires: Set(),
    triedSecondCrossbow: false,
    result: "initial",
  }

  action doFirstMiss = all {
    qState.actionAvailable,
    canFire,
    qState' = {
      ...qState,
      actionAvailable: false,
      remainingAttacks: 1,
      bolts: qState.bolts - 1,
      acceptedFires: Set(crossbowFire),
      result: "resolved",
    },
  }

  action doFirstPreventedBeforeRoll = all {
    qState.actionAvailable,
    qState' = {
      ...qState,
      actionAvailable: false,
      remainingAttacks: 1,
      result: "resolved",
    },
  }

  action doTrySameCrossbow = all {
    qState.remainingAttacks == 1,
    not(qState.triedSecondCrossbow),
    qState' = if (canFire) {
      ...qState,
      remainingAttacks: 0,
      bolts: qState.bolts - 1,
      triedSecondCrossbow: true,
      result: "resolved",
    } else {
      ...qState,
      triedSecondCrossbow: true,
      result: "invalid",
    },
  }

  action doUseUnarmedExtraAttack = all {
    qState.remainingAttacks == 1,
    qState' = { ...qState, remainingAttacks: 0, result: "resolved" },
  }

  action doObserveFinishedAttack = all {
    not(qState.actionAvailable),
    qState.remainingAttacks == 0,
    qState' = qState,
  }

  action step = any {
    doFirstMiss,
    doFirstPreventedBeforeRoll,
    doTrySameCrossbow,
    doUseUnarmedExtraAttack,
    doObserveFinishedAttack,
  }
}
