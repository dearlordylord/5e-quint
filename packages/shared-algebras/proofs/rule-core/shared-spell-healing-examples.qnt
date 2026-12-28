// -*- mode: Bluespec; -*-

module sharedSpellHealingExamples {
  import sharedSpellHealing.* from "./shared-spell-healing"

  pure val APART: SharingPair = {
    summoner: { hp: 50, maximum: 100 },
    creature: { hp: 5, maximum: 25 },
    ridden: false,
    barrierBetween: false,
    owed: 0,
  }

  run test_the_creature_regains_as_much_within_5_feet = {
    val healed = afterSummonerHealed(APART, LeveledSpell, 10)
    all {
      assert(healed.summoner.hp == 60),
      assert(healed.creature.hp == 5),
      assert(shareIsOwed(healed)),
      assert(afterDistanceReported(healed, 5).creature.hp == 15),
      assert(afterDistanceReported(healed, 6).creature.hp == 5),
      assert(not(shareIsOwed(afterDistanceReported(healed, 6)))),
    }
  }

  run test_only_a_leveled_spell_is_shared = {
    val healed = afterSummonerHealed(APART, NoSpell, 10)
    all {
      assert(healed.summoner.hp == 60),
      assert(not(shareIsOwed(healed))),
    }
  }

  run test_nothing_is_shared_through_a_barrier = {
    val healed = afterSummonerHealed({ ...APART, barrierBetween: true }, LeveledSpell, 10)
    all {
      assert(healed.summoner.hp == 60),
      assert(healed.creature.hp == 5),
      assert(not(shareIsOwed(healed))),
    }
  }

  run test_only_what_was_regained_is_shared = {
    val almostWhole = { ...APART, summoner: { hp: 98, maximum: 100 } }
    all {
      assert(afterSummonerHealed(almostWhole, LeveledSpell, 10).owed == 2),
      assert(not(shareIsOwed(afterSummonerHealed(
        { ...APART, summoner: { hp: 100, maximum: 100 } }, LeveledSpell, 10
      )))),
      // The creature's own maximum holds, too.
      assert(afterDistanceReported(
        afterSummonerHealed({ ...APART, creature: { hp: 20, maximum: 25 } }, LeveledSpell, 10), 5
      ).creature.hp == 25),
    }
  }

  run test_nothing_is_asked_when_no_answer_matters = {
    val ridden = afterSummonerHealed({ ...APART, ridden: true }, LeveledSpell, 10)
    all {
      assert(ridden.creature.hp == 15),
      assert(not(shareIsOwed(ridden))),
      assert(not(shareIsOwed(afterSummonerHealed(
        { ...APART, creature: { hp: 25, maximum: 25 } }, LeveledSpell, 10
      )))),
    }
  }
}
