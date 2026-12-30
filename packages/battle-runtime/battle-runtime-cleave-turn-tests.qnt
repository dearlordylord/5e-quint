// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE

module battleRuntimeCleaveTurnTests {
  import battleRuntimeCleaveTurn.* from "./battle-runtime-cleave-turn"

  run test_cleave_follows_a_reaction_attack_on_another_creatures_turn = {
    val goblinsTurn = cleaveTurnOf("goblin")
    val used = afterCleaveAttack(goblinsTurn, "fighter")
    all {
      assert(cleaveIsOffered(goblinsTurn, "fighter", true)),
      assert(not(cleaveIsOffered(goblinsTurn, "fighter", false))),
      // The use is the attacker's, not that of the creature whose turn it is.
      assert(used == { turnOf: "goblin", usedBy: Set("fighter") }),
      assert(not(cleaveIsOffered(used, "fighter", true))),
      assert(cleaveIsOffered(used, "goblin", true)),
    }
  }

  run test_cleave_used_on_its_own_turn_is_free_again_for_a_reaction_on_the_next = {
    val usedOnOwnTurn = afterCleaveAttack(cleaveTurnOf("fighter"), "fighter")
    all {
      // A Reaction attack in the same turn finds the use spent.
      assert(not(cleaveIsOffered(usedOnOwnTurn, "fighter", true))),
      assert(cleaveIsOffered(cleaveTurnOf("goblin"), "fighter", true)),
    }
  }
}
