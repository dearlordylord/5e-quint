// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.touch-healing-pool
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS

module touchHealingPoolCore {
  // RAW anchors, classes.md: Lay On Hands (a pool of five times the Paladin
  // level that replenishes on a Long Rest; a Bonus Action touch of a creature,
  // which could be yourself, restoring up to the points left; 5 points remove
  // the Poisoned condition and restore no Hit Points). The conditions the
  // touch can end, and their costs, are data, so a later feature can add more.

  pure val TOUCH_RANGE_FEET = 5

  /** Lay On Hands: ending Poisoned costs 5 points. */
  pure val LAY_ON_HANDS_REMOVALS: str -> int = Map("poisoned" -> 5)

  type TouchHealingPoolState = {
    pointsRemaining: int,
    hasBonusAction: bool,
  }

  type TouchTarget = {
    isSelf: bool,
    distanceFeet: int,
    missingHitPoints: int,
    /** Once the conditions that the answer names have ended. */
    canRegainHitPoints: bool,
    conditions: Set[str],
  }

  type TouchAnswer = {
    hitPoints: int,
    removeConditions: Set[str],
  }

  pure def poolSize(paladinLevel: int): int = 5 * paladinLevel

  pure def touchCost(removals: str -> int, answer: TouchAnswer): int =
    answer.removeConditions.fold(answer.hitPoints, (total, condition) =>
      total + (if (removals.keys().contains(condition)) removals.get(condition) else 0))

  /** The touch reaches the Paladin itself, or a creature within 5 feet. */
  pure def withinTouch(target: TouchTarget): bool =
    target.isSelf or target.distanceFeet <= TOUCH_RANGE_FEET

  pure def touchAllowed(
    removals: str -> int,
    state: TouchHealingPoolState,
    target: TouchTarget,
    answer: TouchAnswer
  ): bool = and {
    state.hasBonusAction,
    withinTouch(target),
    answer.hitPoints >= 0,
    answer.removeConditions.subseteq(removals.keys()),
    answer.removeConditions.subseteq(target.conditions),
    touchCost(removals, answer) >= 1,
    touchCost(removals, answer) <= state.pointsRemaining,
    answer.hitPoints <= (if (target.canRegainHitPoints) target.missingHitPoints else 0),
  }

  /** A refused answer changes nothing. */
  pure def touchState(
    removals: str -> int,
    state: TouchHealingPoolState,
    target: TouchTarget,
    answer: TouchAnswer
  ): TouchHealingPoolState =
    if (touchAllowed(removals, state, target, answer))
      { pointsRemaining: state.pointsRemaining - touchCost(removals, answer), hasBonusAction: false }
    else state

  /** The Hit Points the creature regains: the points that end a condition restore none. */
  pure def hitPointsRegained(
    removals: str -> int,
    state: TouchHealingPoolState,
    target: TouchTarget,
    answer: TouchAnswer
  ): int =
    if (touchAllowed(removals, state, target, answer)) answer.hitPoints else 0

  pure def conditionsAfterTouch(
    removals: str -> int,
    state: TouchHealingPoolState,
    target: TouchTarget,
    answer: TouchAnswer
  ): Set[str] =
    if (touchAllowed(removals, state, target, answer))
      target.conditions.exclude(answer.removeConditions)
    else target.conditions

  /** A Long Rest refills the pool. */
  pure def finishLongRest(state: TouchHealingPoolState, paladinLevel: int): TouchHealingPoolState =
    { ...state, pointsRemaining: poolSize(paladinLevel) }
}
