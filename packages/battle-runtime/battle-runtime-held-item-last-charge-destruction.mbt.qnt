module battleRuntimeHeldItemLastChargeDestructionMbt {
  import battleRuntimeHeldItemChargeActivation.* from "./battle-runtime-held-item-charge-activation"

  var qReplayIndex: int
  var qRemaining: int
  var qHp: int
  var qMagicAvailable: bool
  var qHeld: bool
  var qDestructionRollPending: bool
  var qDie: int

  pure val opening = { remaining: 3, hp: 1, maxHp: 3, held: true, magicAvailable: true }

  action observe(state: HeldChargeState, index: int, pending: bool, die: int): bool = all {
    qReplayIndex' = index,
    qRemaining' = state.remaining,
    qHp' = state.hp,
    qMagicAvailable' = state.magicAvailable,
    qHeld' = state.held,
    qDestructionRollPending' = pending,
    qDie' = die,
  }

  action initDestroy = observe(opening, 0, false, 1)
  action initSurvive = observe(opening, 0, false, 20)
  action doRestoreHealingRoll = all {
    qReplayIndex == 0,
    observe(opening, 1, false, qDie),
  }
  action doRestoreDestructionRoll = all {
    qReplayIndex == 1,
    heldChargeLastRollReady(opening, 3, 7, 7),
    observe(opening, 2, true, qDie),
  }
  action doRejectEarlierRoll = all {
    qReplayIndex == 2,
    observe(heldChargeLastRollSettlement(opening, 3, 3, 7, 7, 6, 1), 3, true, qDie),
  }
  action doSettleLastCharge = all {
    qReplayIndex == 3,
    observe(heldChargeLastRollSettlement(opening, 3, 3, 7, 7, 7, qDie), 4, false, qDie),
  }

  action step = any {
    doRestoreHealingRoll,
    doRestoreDestructionRoll,
    doRejectEarlierRoll,
    doSettleLastCharge,
  }
}
