// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.ongoing-feature-size-change
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS

module ongoingFeatureSizeChangeCore {
  // RAW anchors:
  // - character-origins.md: Large Form (character level 5; change your size to
  //   Large as a Bonus Action if you're in a big enough space; 10 minutes or
  //   until you end it, no action required; Advantage on Strength checks and
  //   Speed increased by 10 feet; once per Long Rest).
  // - spells.md: Enlarge/Reduce (the target's size increases or decreases by
  //   one category).
  // - ASSUMPTIONS.md A76: the size the feature sets replaces the creature's
  //   size, and a spell's one-category change applies to that size.
  // - UBIQUITOUS_LANGUAGE.md: Speed, Advantage and Long Rest.

  /** Ten minutes in rounds of six seconds. */
  pure val TEN_MINUTES_IN_ROUNDS = 100

  /** Size categories in order, Tiny (0) to Gargantuan (5). */
  pure val TINY = 0
  pure val MEDIUM = 2
  pure val LARGE = 3
  pure val GARGANTUAN = 5

  type SizeChangeFeature = {
    acquiredAtCharacterLevel: int,
    durationRounds: int,
    setsSize: int,
    speedBonusFeet: int,
  }

  type SizeChangeForm = NaturalForm | WildShape(int)

  type SizeChangeState = {
    characterLevel: int,
    baseSize: int,
    form: SizeChangeForm,
    usesRemaining: int,
    hasBonusAction: bool,
    roundsRemaining: int,
    active: bool,
  }

  /** The table's answer whether the space is big enough for the size. */
  type SizeChangeSpace =
    | SpaceBigEnough
    | SpaceTooSmall

  pure def sizeChangeAvailable(
    feature: SizeChangeFeature,
    state: SizeChangeState
  ): bool = and {
    state.characterLevel >= feature.acquiredAtCharacterLevel,
    state.usesRemaining > 0,
    state.hasBonusAction,
    not(state.active),
    state.form == NaturalForm,
  }

  /**
   * Starting the feature needs a big enough space, and spends the Bonus Action
   * and its one use. In too small a space nothing changes.
   */
  pure def activateSizeChange(
    feature: SizeChangeFeature,
    state: SizeChangeState,
    space: SizeChangeSpace
  ): SizeChangeState =
    if (sizeChangeAvailable(feature, state) and space == SpaceBigEnough)
      {
        ...state,
        usesRemaining: state.usesRemaining - 1,
        hasBonusAction: false,
        roundsRemaining: feature.durationRounds,
        active: true,
      }
    else state

  pure def sizeChangeActive(state: SizeChangeState): bool =
    state.active and state.roundsRemaining > 0

  pure def clampSize(category: int): int =
    if (category < TINY) TINY else if (category > GARGANTUAN) GARGANTUAN else category

  /** The creature's size, with a spell's one-category change of `spellShift`. */
  pure def effectiveSize(
    feature: SizeChangeFeature,
    state: SizeChangeState,
    spellShift: int
  ): int =
    val base = match state.form {
      | NaturalForm => if (sizeChangeActive(state)) feature.setsSize else state.baseSize
      | WildShape(formSize) => formSize
    }
    clampSize(base + spellShift)

  pure def strengthCheckHasAdvantage(state: SizeChangeState): bool =
    sizeChangeActive(state)

  pure def speedFeet(
    feature: SizeChangeFeature,
    state: SizeChangeState,
    baseSpeedFeet: int
  ): int =
    if (sizeChangeActive(state)) baseSpeedFeet + feature.speedBonusFeet
    else baseSpeedFeet

  /** Ending the feature takes no action. */
  pure def endSizeChange(state: SizeChangeState): SizeChangeState =
    if (sizeChangeActive(state)) { ...state, active: false } else state

  /** Wild Shape replaces the creature's size and ends its species trait (A77). */
  pure def enterWildShapeWithSize(
    state: SizeChangeState,
    formSize: int
  ): SizeChangeState =
    { ...endSizeChange(state), form: WildShape(formSize) }

  pure def leaveWildShapeWithSize(state: SizeChangeState): SizeChangeState =
    { ...state, form: NaturalForm }

  pure def elapseRound(state: SizeChangeState): SizeChangeState =
    if (state.active)
      {
        ...state,
        roundsRemaining: state.roundsRemaining - 1,
        active: state.roundsRemaining - 1 > 0,
      }
    else state
}
