// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.ongoing-feature-sense-grant
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS

module ongoingFeatureSenseGrantCore {
  // RAW anchor: character-origins.md, Stonecunning (a Bonus Action gives
  // Tremorsense for 10 minutes; Proficiency Bonus uses per Long Rest).
  //
  // This module says how long the bearer has the sense and what it costs.
  // What a Tremorsense that needs stone locates is observer-sight.qnt's.

  /** Ten minutes in rounds of six seconds. */
  pure val TEN_MINUTES_IN_ROUNDS = 100

  type OngoingSenseState = {
    usesRemaining: int,
    hasBonusAction: bool,
    roundsRemaining: int,
  }

  pure def proficiencyBonusUses(characterLevel: int): int =
    2 + (characterLevel - 1) / 4

  pure def senseActive(state: OngoingSenseState): bool =
    state.roundsRemaining > 0

  pure def senseFeatureAvailable(state: OngoingSenseState): bool = and {
    state.usesRemaining > 0,
    state.hasBonusAction,
    not(senseActive(state)),
  }

  /** Starting the feature spends the Bonus Action and one use. */
  pure def activateSense(state: OngoingSenseState): OngoingSenseState =
    if (senseFeatureAvailable(state))
      {
        usesRemaining: state.usesRemaining - 1,
        hasBonusAction: false,
        roundsRemaining: TEN_MINUTES_IN_ROUNDS,
      }
    else state

  pure def elapseRounds(state: OngoingSenseState, rounds: int): OngoingSenseState =
    {
      ...state,
      roundsRemaining:
        if (state.roundsRemaining > rounds) state.roundsRemaining - rounds else 0,
    }

  /** A Long Rest restores every expended use. */
  pure def finishLongRest(state: OngoingSenseState, characterLevel: int): OngoingSenseState =
    { ...state, usesRemaining: proficiencyBonusUses(characterLevel) }
}
