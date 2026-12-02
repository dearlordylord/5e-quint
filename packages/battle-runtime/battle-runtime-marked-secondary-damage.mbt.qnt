module battleRuntimeMarkedSecondaryDamageMbt {
  import battleRuntimeMarkedSecondaryDamage.* from "./battle-runtime-marked-secondary-damage"

  var qState: MarkedDamageState
  var qIndex: int

  pure val opening = { primaryHp: 20, secondaryHp: 20, attackPaid: false, featureSpent: false, window: NoWindow }

  action observe(state: MarkedDamageState, index: int): bool = all {
    qState' = state,
    qIndex' = index,
  }

  action init = observe(opening, 0)
  action doOpenPrimaryReaction = all {
    qIndex == 0,
    observe(beginPrimaryReaction(qState, 12), 1),
  }
  action doRestoreAndOpenSecondaryReaction = all {
    qIndex == 1,
    observe(applySecondaryAfterPrimary(qState, 1, 1, 6), 2),
  }
  action doRejectStalePrimaryAnswer = all {
    qIndex == 2,
    observe(closeSecondaryReaction(qState, 2, 1), 3),
  }
  action doCloseSecondaryReaction = all {
    qIndex == 3,
    observe(closeSecondaryReaction(qState, 2, 2), 4),
  }

  action step = any {
    doOpenPrimaryReaction,
    doRestoreAndOpenSecondaryReaction,
    doRejectStalePrimaryAnswer,
    doCloseSecondaryReaction,
  }
}
