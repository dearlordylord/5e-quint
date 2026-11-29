// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.ongoing-feature-size-change

module ongoingFeatureSizeChangeCoreExamples {
  import ongoingFeatureSizeChangeCore.* from "./ongoing-feature-size-change-core"

  pure val largeForm: SizeChangeFeature = {
    acquiredAtCharacterLevel: 5,
    durationRounds: TEN_MINUTES_IN_ROUNDS,
    setsSize: LARGE,
    speedBonusFeet: 10,
  }

  pure def mediumBearer(level: int): SizeChangeState = {
    characterLevel: level,
    baseSize: MEDIUM,
    form: NaturalForm,
    usesRemaining: 1,
    hasBonusAction: true,
    roundsRemaining: 0,
    active: false,
  }

  run test_size_change_needs_character_level_five = {
    all {
      assert(not(sizeChangeAvailable(largeForm, mediumBearer(4)))),
      assert(sizeChangeAvailable(largeForm, mediumBearer(5))),
      assert(effectiveSize(largeForm, activateSizeChange(largeForm, mediumBearer(4), SpaceBigEnough), 0) == MEDIUM),
    }
  }

  run test_big_enough_space_sets_large_with_strength_advantage_and_speed = {
    val large = activateSizeChange(largeForm, mediumBearer(5), SpaceBigEnough)
    all {
      assert(effectiveSize(largeForm, large, 0) == LARGE),
      assert(strengthCheckHasAdvantage(large)),
      assert(speedFeet(largeForm, large, 35) == 45),
      assert(not(large.hasBonusAction)),
      assert(large.usesRemaining == 0),
      assert(not(sizeChangeAvailable(largeForm, { ...large, active: false, hasBonusAction: true }))),
    }
  }

  run test_too_small_a_space_spends_nothing = {
    val refused = activateSizeChange(largeForm, mediumBearer(5), SpaceTooSmall)
    all {
      assert(refused == mediumBearer(5)),
      assert(effectiveSize(largeForm, refused, 0) == MEDIUM),
      assert(not(strengthCheckHasAdvantage(refused))),
      assert(speedFeet(largeForm, refused, 35) == 35),
    }
  }

  run test_a_spell_size_change_applies_to_the_set_size = {
    val large = activateSizeChange(largeForm, mediumBearer(5), SpaceBigEnough)
    all {
      assert(effectiveSize(largeForm, large, 1) == LARGE + 1),
      assert(effectiveSize(largeForm, large, -1) == MEDIUM),
      assert(effectiveSize(largeForm, mediumBearer(5), 1) == LARGE),
    }
  }

  run test_ending_takes_no_action_and_the_form_lasts_ten_minutes = {
    val large = activateSizeChange(largeForm, mediumBearer(5), SpaceBigEnough)
    val ended = endSizeChange(large)
    val lastRound = { ...large, roundsRemaining: 1 }
    all {
      assert(effectiveSize(largeForm, ended, 0) == MEDIUM),
      assert(ended.hasBonusAction == large.hasBonusAction),
      assert(speedFeet(largeForm, ended, 35) == 35),
      assert(sizeChangeActive(elapseRound(large))),
      assert(not(sizeChangeActive(elapseRound(lastRound)))),
    }
  }

  run test_wild_shape_ends_large_form_and_keeps_spell_size_shift = {
    val large = activateSizeChange(largeForm, mediumBearer(5), SpaceBigEnough)
    val beast = enterWildShapeWithSize(large, TINY)
    val freshBeast = enterWildShapeWithSize(mediumBearer(5), TINY)
    val reverted = leaveWildShapeWithSize(beast)
    all {
      assert(effectiveSize(largeForm, beast, 1) == TINY + 1),
      assert(not(strengthCheckHasAdvantage(beast))),
      assert(speedFeet(largeForm, beast, 30) == 30),
      assert(beast.usesRemaining == large.usesRemaining),
      assert(not(sizeChangeActive(reverted))),
      assert(effectiveSize(largeForm, reverted, 1) == LARGE),
      assert(not(sizeChangeAvailable(largeForm, freshBeast))),
      assert(sizeChangeAvailable(largeForm, leaveWildShapeWithSize(freshBeast))),
    }
  }
}
