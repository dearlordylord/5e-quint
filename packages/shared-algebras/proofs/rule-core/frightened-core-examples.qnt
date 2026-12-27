// -*- mode: Bluespec; -*-

module frightenedCoreExamples {
  import observerSight as Sight from "./observer-sight"
  import d20TestRollMode.* from "./d20-test-roll-mode"
  import abilityCheckRollModeCollectorCore as Checks from "./ability-check-roll-mode-collector-core"
  import frightenedCore.* from "./frightened-core"

  // A creature with no special sense, 30 feet from what it fears.
  pure val toSource: Sight::ObserverSightFacts = {
    observerBlinded: false,
    observerUnconscious: false,
    targetHidden: false,
    targetInvisible: false,
    targetEthereal: false,
    observerSeesInvisibleAndEthereal: false,
    blindsightRange: 0,
    truesightRange: 0,
    darkvisionRange: 0,
    darkvisionUnimpededByMagicalDarkness: false,
    normalSightInTheDarkRange: 0,
    tremorsenseRange: 0,
    stoneTremorsenseRange: 0,
    hasSpatialFacts: true,
    spatial: {
      distanceFeet: 30,
      totalCover: false,
      hasSightLine: true,
      illumination: "brightLight",
      obscuredBy: "none",
      sharedSurfaceContact: true,
      observerTouchingStone: true,
    },
  }
  pure val behindWall = { ...toSource, spatial: { ...toSource.spatial, hasSightLine: false } }
  pure val inFog = { ...toSource, spatial: { ...toSource.spatial, obscuredBy: "heavyObscurement" } }
  pure val inDarkness = { ...toSource, spatial: { ...toSource.spatial, illumination: "darkness" } }
  pure val unplaced = { ...toSource, hasSpatialFacts: false }

  pure def rollWithSources(sources: Set[Sight::ObserverSightFacts]): FrightenedRollDecision =
    frightenedRollDecision(sources.map(facts => Sight::observerLineOfSight(facts)))

  run aCreatureThatFearsNothingIsUnaffected = all {
    assert(rollWithSources(Set()) == FrightenedGivesNothing),
    assert(frightenedMovementDecision(Set()) == MovementAllowed),
  }

  run aSourceWithinLineOfSightGivesDisadvantage = all {
    assert(rollWithSources(Set(toSource)) == FrightenedGivesDisadvantage),
    assert(rollWithSources(Set(behindWall)) == FrightenedGivesNothing),
    assert(rollWithSources(Set(inFog)) == FrightenedGivesNothing),
    assert(rollWithSources(Set(inDarkness)) == FrightenedGivesNothing),
    assert(rollWithSources(Set({ ...inDarkness, darkvisionRange: 30 })) == FrightenedGivesDisadvantage),
  }

  // Line of sight isn't sight, in either direction.
  run lineOfSightIsNotSight = all {
    assert(rollWithSources(Set({ ...toSource, observerBlinded: true })) == FrightenedGivesDisadvantage),
    assert(rollWithSources(Set({ ...toSource, targetInvisible: true })) == FrightenedGivesDisadvantage),
    assert(rollWithSources(Set({ ...inFog, blindsightRange: 30 })) == FrightenedGivesNothing),
  }

  run oneSourceWithinLineOfSightSettlesIt = all {
    assert(rollWithSources(Set(behindWall, toSource)) == FrightenedGivesDisadvantage),
    assert(rollWithSources(Set(unplaced, toSource)) == FrightenedGivesDisadvantage),
    assert(rollWithSources(Set(unplaced, behindWall)) == FrightenedNeedsSightFacts),
    assert(rollWithSources(Set(unplaced)) == FrightenedNeedsSightFacts),
  }

  run frightenedDisadvantageJoinsAnAbilityChecksSources = {
    val frightened = {
      poisoned: false,
      frightenedSourceWithinLineOfSight: rollWithSources(Set(toSource)) == FrightenedGivesDisadvantage,
      helpBenefit: false,
      otherAdvantageSources: 0,
      otherDisadvantageSources: 0,
    }
    all {
      assert(Checks::abilityCheckRollMode(frightened) == DisadvantageD20TestRoll),
      assert(Checks::abilityCheckRollMode({ ...frightened, helpBenefit: true }) == NormalD20TestRoll),
    }
  }

  run aRouteKeepsAwayFromEverySource = all {
    assert(frightenedMovementDecision(Set(RouteKeepsAway)) == MovementAllowed),
    assert(frightenedMovementDecision(Set(RouteMovesCloser)) == MovementRefused),
    assert(frightenedMovementDecision(Set(RouteKeepsAway, RouteMovesCloser)) == MovementRefused),
    assert(frightenedMovementDecision(Set(RouteUnstated)) == MovementNeedsRouteFacts),
    assert(frightenedMovementDecision(Set(RouteKeepsAway, RouteUnstated)) == MovementNeedsRouteFacts),
  }
}
