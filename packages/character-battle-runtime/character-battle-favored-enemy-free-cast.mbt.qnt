// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner CHARACTER.BATTLE.HANDOFF.SETTLEMENT SHEET.SPELL_ACCESS.FREE_CAST_LIFECYCLE

module characterBattleFavoredEnemyFreeCastMbt {
  // SRD 5.2.1 classes.md, Ranger Features and Level 1: Favored Enemy.
  // The shared rule-core run checks these settlement observations against the reducer.
  type ReplayState = {
    capacity: int,
    remaining: int,
    freeCastExpended: int,
    spellSlotsExpended: int,
  }

  var qState: ReplayState
  var qReplayIndex: int

  pure val ready: ReplayState = {
    capacity: 3,
    remaining: 3,
    freeCastExpended: 0,
    spellSlotsExpended: 0,
  }

  action init = all {
    qState' = ready,
    qReplayIndex' = 0,
  }

  action castAndSettle = all {
    qReplayIndex < 3,
    qState' = {
      ...ready,
      remaining: 2 - qReplayIndex,
      freeCastExpended: qReplayIndex + 1,
    },
    qReplayIndex' = qReplayIndex + 1,
  }

  action completeShortRest = all {
    qReplayIndex == 3,
    qState' = qState,
    qReplayIndex' = 4,
  }

  action completeLongRest = all {
    qReplayIndex == 4,
    qState' = ready,
    qReplayIndex' = 5,
  }

  action step = any {
    castAndSettle,
    completeShortRest,
    completeLongRest,
  }
}
