// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.magic-action-restore-or-save-damage

module unitFeatureRestoreOrSaveDamageCoreExamples {
  import unitFeatureRestoreOrSaveDamageCore.* from "./unit-feature-restore-or-save-damage-core"

  pure val unlowered: LoweringDice = { damageRollPenalty: 0, damageReduction: 0 }

  run test_divine_spark_rolls_more_dice_at_cleric_7_13_and_18 = {
    all {
      assert(2.to(6).forall(level => divineSparkDice(level) == 1)),
      assert(7.to(12).forall(level => divineSparkDice(level) == 2)),
      assert(13.to(17).forall(level => divineSparkDice(level) == 3)),
      assert(18.to(20).forall(level => divineSparkDice(level) == 4)),
    }
  }

  run test_divine_spark_restores_or_deals_the_total_and_half_on_a_success = {
    val creature = { hitPoints: 20, hitPointMaximum: 30 }
    val total = divineSparkTotal(4, 3)
    all {
      assert(creatureAfterDivineSpark(creature, RestoreHitPoints, total, unlowered).hitPoints == 27),
      assert(creatureAfterDivineSpark(
        creature, DealDamage({ saveSucceeded: false }), total, unlowered
      ).hitPoints == 13),
      assert(creatureAfterDivineSpark(
        creature, DealDamage({ saveSucceeded: true }), total, unlowered
      ).hitPoints == 17),
    }
  }

  run test_divine_spark_success_takes_half_rounded_down_for_every_roll = {
    assert(tuples(1.to(32), (-5).to(5)).forall(((rolled, wisdomModifier)) => {
      val total = divineSparkTotal(rolled, wisdomModifier)
      val failed = divineSparkDamage(total, false, unlowered)
      val succeeded = divineSparkDamage(total, true, unlowered)
      and {
        failed == total,
        succeeded >= 0,
        2 * succeeded <= failed,
        failed <= 2 * succeeded + 1,
      }
    }))
  }

  run test_divine_spark_healing_stops_at_the_maximum_and_never_takes_hit_points = {
    assert(tuples(1.to(32), (-5).to(5), 0.to(30)).forall(((rolled, wisdomModifier, hitPoints)) => {
      val healed = creatureAfterDivineSpark(
        { hitPoints: hitPoints, hitPointMaximum: 30 },
        RestoreHitPoints,
        divineSparkTotal(rolled, wisdomModifier),
        unlowered,
      )
      healed.hitPoints >= hitPoints and healed.hitPoints <= 30
    }))
  }

  // A total of 8 and a 3 on the die: a success halves 8 - 3 under Ray of
  // Enfeeblement, and takes 3 off the half of 8 under Resistance.
  run test_a_penalty_on_the_roll_comes_before_the_save_and_a_reduction_after = {
    val total = divineSparkTotal(5, 3)
    val enfeebled = { damageRollPenalty: 3, damageReduction: 0 }
    val resistant = { damageRollPenalty: 0, damageReduction: 3 }
    all {
      assert(divineSparkDamage(total, false, enfeebled) == 5),
      assert(divineSparkDamage(total, true, enfeebled) == 2),
      assert(divineSparkDamage(total, false, resistant) == 5),
      assert(divineSparkDamage(total, true, resistant) == 1),
      assert(divineSparkDamage(divineSparkTotal(1, -2), false, unlowered) == 0),
      assert(divineSparkDamage(divineSparkTotal(1, 0), true, enfeebled) == 0),
      assert(divineSparkDamage(divineSparkTotal(1, 0), false, resistant) == 0),
    }
  }

  run test_only_the_clerics_channel_divinity_pays_for_divine_spark = {
    val uses = { cleric: 2, paladin: 2 }
    val spent = usesAfterDivineSpark(usesAfterDivineSpark(uses))
    all {
      assert(divineSparkIsOffered(uses)),
      assert(spent == { cleric: 0, paladin: 2 }),
      assert(not(divineSparkIsOffered(spent))),
    }
  }
}
