// -*- mode: Bluespec; -*-

module battleRuntimePaladinDivineSenseTests {
  import battleRuntimePaladinDivineSense.* from "./battle-runtime-paladin-divine-sense"

  run test_divine_sense_spends_bonus_action_and_channel_divinity = {
    val used = useDivineSense(readyState)
    all {
      assert(divineSenseOffered(readyState)),
      assert(used.active),
      assert(not(used.bonusActionAvailable)),
      assert(used.channelDivinityUsesRemaining == 1),
      assert(not(divineSenseOffered(used))),
    }
  }

  run test_divine_sense_needs_a_use_and_a_bonus_action = {
    val noUse = { ...readyState, channelDivinityUsesRemaining: 0 }
    val noBonusAction = { ...readyState, bonusActionAvailable: false }
    all {
      assert(not(divineSenseOffered(noUse))),
      assert(useDivineSense(noUse) == noUse),
      assert(not(divineSenseOffered(noBonusAction))),
      assert(useDivineSense(noBonusAction) == noBonusAction),
    }
  }

  run test_divine_sense_names_only_celestials_fiends_and_undead = {
    assert(
      sensed([Humanoid, Undead, Beast, Fiend, Celestial]) ==
        [Undead, Fiend, Celestial]
    )
  }

  run test_divine_sense_ends_when_incapacitated = {
    val ended = useDivineSense(readyState).becomesIncapacitated()
    all {
      assert(not(ended.active)),
      assert(not(ended.recovers().active)),
      assert(not(divineSenseOffered(ended))),
    }
  }
}
