// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.MARKED_SECONDARY_DAMAGE
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.marked-secondary-damage
// RAW: classes.md:6833-6835; spells.md:3231-3244; playing-the-game.md:693-697.
module battleRuntimeMarkedSecondaryDamage {
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"

  type MarkedDamageWindow = NoWindow | PrimaryReaction | SecondaryReaction | Finished
  type MarkedDamageState = {
    primaryHp: int,
    secondaryHp: int,
    attackPaid: bool,
    featureSpent: bool,
    window: MarkedDamageWindow,
  }

  pure def secondaryEligible(ownExactMark: bool, primaryDamage: int, anotherVisibleCreature: bool, distance: int, spentThisTurn: bool): bool =
    ownExactMark and primaryDamage > 0 and anotherVisibleCreature and distance >= 0 and distance <= 30 and not(spentThisTurn)

  // The attack host supplies its paid primary result. This slice owns no action debit.
  pure def beginPrimaryReaction(before: MarkedDamageState, paidPrimaryHp: int): MarkedDamageState =
    { ...before, primaryHp: paidPrimaryHp, attackPaid: true, window: PrimaryReaction }

  pure def applySecondaryAfterPrimary(before: MarkedDamageState, acceptedOccurrence: int, answeredOccurrence: int, secondaryDamage: int): MarkedDamageState =
    if (before.window == PrimaryReaction and before.attackPaid and not(before.featureSpent)
        and acceptedOccurrence == answeredOccurrence and secondaryDamage >= 0)
      { ...before,
        secondaryHp: clampHitPoints(before.secondaryHp - secondaryDamage, before.secondaryHp),
        featureSpent: true, window: SecondaryReaction }
    else before

  pure def closeSecondaryReaction(before: MarkedDamageState, offeredOccurrence: int, answeredOccurrence: int): MarkedDamageState =
    if (before.window == SecondaryReaction and offeredOccurrence == answeredOccurrence)
      { ...before, window: Finished }
    else before
}
