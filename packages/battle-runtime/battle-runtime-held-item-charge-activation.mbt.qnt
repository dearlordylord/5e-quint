module battleRuntimeHeldItemChargeActivationMbt {
  import battleRuntimeHeldItemChargeActivation.* from "./battle-runtime-held-item-charge-activation"

  var qReplayIndex: int
  var qRemaining: int
  var qHp: int
  var qMagicAvailable: bool
  var qHeld: bool

  pure val opening = { remaining: 2, hp: 1, maxHp: 3, held: true, magicAvailable: true }
  pure val first = heldChargeSettlement(opening, 1, 2, 1, 1)
  pure val laterTurn = { ...first, magicAvailable: true }

  action observe(state: HeldChargeState, index: int): bool = all {
    qReplayIndex' = index,
    qRemaining' = state.remaining,
    qHp' = state.hp,
    qMagicAvailable' = state.magicAvailable,
    qHeld' = state.held,
  }

  action init = observe(opening, 0)
  action doResumeUnanswered = all { qReplayIndex == 0, observe(opening, 1) }
  action doPayFirst = all { qReplayIndex == 1, observe(first, 2) }
  action doRejectEarlierOccurrence = all {
    qReplayIndex == 2,
    observe(heldChargeSettlement(laterTurn, 1, 2, 2, 1), 3),
  }
  action doPayNext = all {
    qReplayIndex == 3,
    observe(heldChargeSettlement(laterTurn, 1, 2, 2, 2), 4),
  }

  action step = any {
    doResumeUnanswered,
    doPayFirst,
    doRejectEarlierOccurrence,
    doPayNext,
  }
}
