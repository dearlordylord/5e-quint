// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-call-lightning-strikes

module battleRuntimeCallLightningTests {
  import battleRuntimeCallLightning.* from "./battle-runtime-call-lightning"

  run test_call_lightning_dice_scale_with_the_slot = all {
    assert(callLightningDamageDice(3) == 3),
    assert(callLightningDamageDice(5) == 5),
    assert(callLightningDamageRollAccepted(30, 3)),
    assert(not(callLightningDamageRollAccepted(31, 3))),
    assert(not(callLightningDamageRollAccepted(2, 3))),
  }

  run test_call_lightning_cast_bolt_spends_the_slot_and_later_bolts_none = {
    val cast = callLightningCastBolt(3, 12, 3, false)
    val later = callLightningLaterBolt(cast.storm, 12, 3, false)
    all {
      assert(cast.spellSlotsSpent == 1),
      assert(later.spellSlotsSpent == 0),
      assert(cast.failedSaveDamage == 12),
      assert(cast.successfulSaveDamage == 6),
      assert(callLightningBoltAvailable(later.storm, true)),
      assert(not(callLightningBoltAvailable(later.storm, false))),
      assert(not(callLightningBoltAvailable(callLightningConcentrationEnds(later.storm), true))),
    }
  }

  run test_call_lightning_caster_must_see_the_points_it_picks = {
    val storm = callLightningCastBolt(3, 12, 3, false).storm
    all {
      assert(callLightningCastAccepted(true, true)),
      assert(not(callLightningCastAccepted(false, true))),
      assert(not(callLightningCastAccepted(true, false))),
      assert(callLightningLaterBoltAccepted(storm, true, true)),
      assert(not(callLightningLaterBoltAccepted(storm, true, false))),
      assert(not(callLightningLaterBoltAccepted(storm, false, true))),
    }
  }

  run test_call_lightning_modifier_joins_one_bolt_of_the_casting = {
    val cast = callLightningCastBolt(3, 12, 3, true)
    val later = callLightningLaterBolt(cast.storm, 12, 3, true)
    val skipped = callLightningCastBolt(3, 12, 3, false)
    val laterTaken = callLightningLaterBolt(skipped.storm, 12, 3, true)
    val third = callLightningLaterBolt(laterTaken.storm, 12, 3, true)
    all {
      assert(cast.failedSaveDamage == 15),
      assert(cast.successfulSaveDamage == 7),
      assert(later.failedSaveDamage == 12),
      assert(laterTaken.failedSaveDamage == 15),
      assert(third.failedSaveDamage == 12),
      assert(third.storm.modifierUsed),
    }
  }
}
