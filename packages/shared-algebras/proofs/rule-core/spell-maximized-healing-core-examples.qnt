// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-saving-throw-advantage-and-maximized-healing

module spellMaximizedHealingCoreExamples {
  import savingThrowModifierCollectorCore.* from "./saving-throw-modifier-collector-core"
  import spellMaximizedHealingCore.* from "./spell-maximized-healing-core"

  run test_maximized_healing_counts_every_die_as_its_highest_number = {
    all {
      assert(healingDiceTotal({ dice: 2, dieSize: 4 }, 2, true) == 8),
      assert(healingDiceTotal({ dice: 2, dieSize: 4 }, 2, false) == 2),
      assert(healingDiceTotal({ dice: 1, dieSize: 10 }, 7, true) == 10),
    }
  }

  run test_maximized_healing_is_the_most_a_legal_roll_can_give = {
    val expr = { dice: 3, dieSize: 6 }
    all {
      assert(3.to(18).forall(rolled => and {
        legalHealingRoll(expr, rolled),
        healingDiceTotal(expr, rolled, true) >= healingDiceTotal(expr, rolled, false),
      })),
      assert(healingDiceTotal(expr, 18, true) == healingDiceTotal(expr, 18, false)),
      assert(not(legalHealingRoll(expr, 19))),
      assert(not(legalHealingRoll(expr, 2))),
    }
  }

  run test_advantage_covers_the_named_ability_and_death_saving_throws = {
    all {
      assert(spellGivesSavingThrowAdvantage(WisdomSave, AbilitySave(WisdomSave))),
      assert(spellGivesSavingThrowAdvantage(WisdomSave, DeathSave)),
      assert(not(spellGivesSavingThrowAdvantage(WisdomSave, AbilitySave(ConstitutionSave)))),
    }
  }

  // spells.md:737, Beacon of Hope; spells.md:3756, Mass Healing Word's 2d4.
  run test_mass_healing_word_dice_shared_between_two_creatures = {
    val expr = { dice: 2, dieSize: 4 }
    all {
      assert(legalHealingRoll(expr, 2)),
      assert(legalHealingRoll(expr, 3)),
      assert(legalHealingRoll(expr, 8)),
      assert(healingDiceTotal(expr, 2, false) == 2),
      assert(healingDiceTotal(expr, 2, true) == 8),
      assert(healingDiceTotal(expr, 8, false) == 8),
      assert(healingDiceTotal(expr, 8, true) == 8),
      assert(healingDiceTotal(expr, 3, false) == 3),
      assert(healingDiceTotal(expr, 3, true) == 8),
    }
  }
}
