// -*- mode: Bluespec; -*-

module battleRuntimeSpellAttackRecklessBoundaryTests {
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeSpellAttackDirectResolution.* from "./battle-runtime-spell-attack-direct-resolution"
  import battleRuntimeFighterOngoingFeatures.* from "./battle-runtime-fighter-ongoing-features"


  run test_spell_attack_roll_counts_for_first_attack_roll = {
    val afterSpellAttack = resolveRayOfFrost(initialState, 1, 1, 4, true)
    val recklessAfterSpell = activateRecklessAttackOnFirstAttackRoll(afterSpellAttack)
    all {
      assert(afterSpellAttack.attackRollMadeThisTurn),
      assert(not(fighterHasRecklessAttack(recklessAfterSpell))),
    }
  }
  run test_spell_opening_records_chosen_reckless_attack = {
    val afterMiss = resolveRayOfFrostWithRecklessChoice(initialState, 1, 1, 4, true, true)
    all {
      assert(afterMiss.attackRollMadeThisTurn),
      assert(not(afterMiss.actionAvailable)),
      assert(afterMiss.goblin == initialState.goblin),
      assert(fighterHasRecklessAttack(afterMiss)),
      assert(goblinAttackAgainstFighterHasAdvantage(afterMiss)),
    }
  }

  run test_spell_attack_rejects_late_reckless_attack_choice = {
    val afterEarlierAttack = { ...initialState, attackRollMadeThisTurn: true }
    assert(resolveRayOfFrostWithRecklessChoice(afterEarlierAttack, 1, 1, 4, true, true) == afterEarlierAttack)
  }
}
