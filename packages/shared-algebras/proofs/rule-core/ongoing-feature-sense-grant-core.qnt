// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.ongoing-feature-sense-grant
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS

module ongoingFeatureSenseGrantCore {
  // RAW anchors:
  // - character-origins.md: Stonecunning (a Bonus Action; Tremorsense with a
  //   range of 60 feet for 10 minutes; only while on or touching a stone
  //   surface; Proficiency Bonus uses per Long Rest).
  // - rules-glossary.md: Tremorsense (pinpoints the location of creatures and
  //   moving objects within a specific range, if they share a surface).

  /** Ten minutes in rounds of six seconds. */
  pure val TEN_MINUTES_IN_ROUNDS = 100

  type OngoingSenseFeature = {
    rangeFeet: int,
    durationRounds: int,
    requiresStone: bool,
  }

  type OngoingSenseState = {
    usesRemaining: int,
    hasBonusAction: bool,
    roundsRemaining: int,
    active: bool,
  }

  type SenseFacts = {
    distanceFeet: int,
    sharedSurface: bool,
    touchingStone: bool,
  }

  pure def proficiencyBonusUses(characterLevel: int): int =
    2 + (characterLevel - 1) / 4

  pure def senseFeatureAvailable(state: OngoingSenseState): bool = and {
    state.usesRemaining > 0,
    state.hasBonusAction,
    not(state.active),
  }

  /** Starting the feature spends the Bonus Action and one use. */
  pure def activateSense(
    feature: OngoingSenseFeature,
    state: OngoingSenseState
  ): OngoingSenseState =
    if (senseFeatureAvailable(state))
      {
        ...state,
        usesRemaining: state.usesRemaining - 1,
        hasBonusAction: false,
        roundsRemaining: feature.durationRounds,
        active: true,
      }
    else state

  pure def senseActive(state: OngoingSenseState): bool =
    state.active and state.roundsRemaining > 0

  /** The granted sense locates a creature in range that shares its surface, on stone when the feature needs it. */
  pure def senseLocates(
    feature: OngoingSenseFeature,
    state: OngoingSenseState,
    facts: SenseFacts
  ): bool = and {
    senseActive(state),
    facts.sharedSurface,
    facts.distanceFeet <= feature.rangeFeet,
    not(feature.requiresStone) or facts.touchingStone,
  }

  pure def elapseRound(state: OngoingSenseState): OngoingSenseState =
    if (state.active)
      {
        ...state,
        roundsRemaining: state.roundsRemaining - 1,
        active: state.roundsRemaining - 1 > 0,
      }
    else state

  /** A Long Rest restores every expended use. */
  pure def finishLongRest(state: OngoingSenseState, characterLevel: int): OngoingSenseState =
    { ...state, usesRemaining: proficiencyBonusUses(characterLevel) }
}
