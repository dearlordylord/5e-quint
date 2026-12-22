// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.CONDITION.FRIGHTENED_SOURCE

// RAW trace:
// - .references/srd-5.2.1/rules-glossary.md#Frightened [Condition], "Ability
//   Checks and Attacks Affected.": "You have Disadvantage on ability checks and
//   attack rolls while the source of fear is within line of sight."
// - The same entry, "Can't Approach.": "You can't willingly move closer to the
//   source of fear." It has no line of sight, and movement that others force on
//   the creature isn't its own.
//
// Scope: what a Frightened creature's sources of fear do to its rolls and its
// own movement. The observer-sight core owns line of sight, and the roll-mode
// collectors own how the Disadvantage combines. A fact the table hasn't given
// is unknown: it is neither out of sight nor kept away from.

module frightenedCore {
  import observerSight as Sight from "./observer-sight"

  type FrightenedRollDecision =
    | FrightenedGivesDisadvantage
    | FrightenedGivesNothing
    | FrightenedNeedsSightFacts

  // One source within line of sight settles it. Otherwise every source has to
  // be known to be out of it. A creature that fears nothing has no sources.
  pure def frightenedRollDecision(
    sources: Set[Sight::LineOfSightDecision],
  ): FrightenedRollDecision =
    if (sources.contains(Sight::WithinLineOfSight)) FrightenedGivesDisadvantage
    else if (sources.contains(Sight::LineOfSightNeedsSpatialFacts)) FrightenedNeedsSightFacts
    else FrightenedGivesNothing

  // How the table's route lies to one source of the mover's fear.
  type RouteToFrightenedSource =
    | RouteMovesCloser
    | RouteKeepsAway
    | RouteUnstated

  type FrightenedMovementDecision =
    | MovementAllowed
    | MovementRefused
    | MovementNeedsRouteFacts

  pure def frightenedMovementDecision(
    routes: Set[RouteToFrightenedSource],
  ): FrightenedMovementDecision =
    if (routes.contains(RouteUnstated)) MovementNeedsRouteFacts
    else if (routes.contains(RouteMovesCloser)) MovementRefused
    else MovementAllowed
}
