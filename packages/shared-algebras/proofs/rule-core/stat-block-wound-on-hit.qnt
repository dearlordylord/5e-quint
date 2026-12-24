// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.WOUND_ON_HIT

// RAW anchors:
// - monsters-A-Z.md, Bearded Devil, Infernal Glaive: "If the target is a
//   creature and doesn't already have an infernal wound, it is subjected to the
//   following effect." "While wounded, the target loses 5 (1d10) Hit Points at
//   the start of each of its turns. The wound closes after 1 minute, after a
//   spell restores Hit Points to the target, or after the target or a creature
//   within 5 feet of it takes an action to stanch the wound, doing so by
//   succeeding on a DC 12 Wisdom (Medicine) check."
// - ASSUMPTIONS.md A124: Hit Points lost to a wound aren't damage, and a
//   creature with 0 Hit Points loses none.
module statBlockWoundOnHit {
  type WoundStatus =
    | Unwounded
    | Wounded

  type Stancher =
    | WoundedCreature
    | AnotherCreature({ within5Feet: bool })

  type LaterEvent =
    | OneMinuteHasPassed
    | HitPointsRegained({ hitPoints: int, fromSpell: bool })
    | Stanching({ stancher: Stancher, checkTotal: int })

  type HitPointState = {
    hitPoints: int,
    temporaryHitPoints: int,
  }

  pure def hitCallsForSave(status: WoundStatus): bool =
    status == Unwounded

  pure def statusAfterHit(status: WoundStatus, saveFailed: bool): WoundStatus =
    if (hitCallsForSave(status) and saveFailed) Wounded else status

  pure def losesHitPointsAtTurnStart(status: WoundStatus, state: HitPointState): bool =
    status == Wounded and state.hitPoints > 0

  /// Temporary Hit Points absorb damage, which this isn't.
  pure def hitPointsAfterTurnStart(status: WoundStatus, state: HitPointState, rolled: int): HitPointState =
    if (not(losesHitPointsAtTurnStart(status, state))) state
    else if (rolled >= state.hitPoints) { ...state, hitPoints: 0 }
    else { ...state, hitPoints: state.hitPoints - rolled }

  pure def stancherCanReach(stancher: Stancher): bool =
    match stancher {
      | WoundedCreature => true
      | AnotherCreature(position) => position.within5Feet
    }

  pure def eventClosesWound(event: LaterEvent, stanchDc: int): bool =
    match event {
      | OneMinuteHasPassed => true
      | HitPointsRegained(healing) => healing.fromSpell and healing.hitPoints > 0
      | Stanching(attempt) => stancherCanReach(attempt.stancher) and attempt.checkTotal >= stanchDc
    }

  pure def statusAfterEvent(status: WoundStatus, event: LaterEvent, stanchDc: int): WoundStatus =
    if (eventClosesWound(event, stanchDc)) Unwounded else status
}
