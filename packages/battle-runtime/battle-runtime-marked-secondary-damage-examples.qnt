module battleRuntimeMarkedSecondaryDamageExamples {
  import battleRuntimeMarkedSecondaryDamage.* from "./battle-runtime-marked-secondary-damage"

  pure val opening = { primaryHp: 20, secondaryHp: 20, attackPaid: false, featureSpent: false, window: NoWindow }

  run test_only_an_attributed_marked_hit_and_a_distinct_visible_creature_in_range_admit = all {
    assert(secondaryEligible(true, 1, true, 30, false)),
    assert(not(secondaryEligible(true, 1, true, 31, false))),
    assert(not(secondaryEligible(false, 1, true, 30, false))),
    assert(not(secondaryEligible(true, 0, true, 30, false))),
    assert(not(secondaryEligible(true, 1, false, 30, false))),
    assert(not(secondaryEligible(true, 1, true, 30, true))),
  }

  run test_primary_window_preserves_secondary_and_feature_spend_then_secondary_applies_once = {
    val primary = beginPrimaryReaction(opening, 12)
    val secondary = applySecondaryAfterPrimary(primary, 1, 1, 6)
    all {
      assert(primary.secondaryHp == 20 and primary.attackPaid and not(primary.featureSpent)),
      assert(applySecondaryAfterPrimary(primary, 1, 0, 6) == primary),
      assert(secondary.secondaryHp == 14 and secondary.attackPaid and secondary.featureSpent),
      assert(applySecondaryAfterPrimary(secondary, 1, 1, 6) == secondary),
      assert(closeSecondaryReaction(secondary, 2, 1) == secondary),
      assert(closeSecondaryReaction(secondary, 2, 2).window == Finished),
    }
  }
}
