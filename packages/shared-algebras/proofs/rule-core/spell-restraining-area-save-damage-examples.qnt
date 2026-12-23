// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-restraining-area-save-damage

module spellRestrainingAreaSaveDamageExamples {
  import spellRestrainingAreaSaveDamage.* from "./spell-restraining-area-save-damage"

  pure val CREATURE: Creature = {
    hitPoints: 30,
    heldByArea: false,
    immuneToRestrained: false,
    savedThisTurn: false,
    actionLeft: true,
  }
  pure val HELD: Creature =
    creatureAfterSave(AreaPresent, CREATURE, false, 12)

  run test_restraining_area_save_is_due_at_three_moments_once_a_turn =
    all {
      assert(Set(AreaAppears, CreatureEnters, CreatureEndsTurn).forall(moment =>
        saveIsDue(AreaPresent, moment, CREATURE) and
        not(saveIsDue(AreaGone, moment, CREATURE)) and
        not(saveIsDue(AreaPresent, moment, HELD)) and
        saveIsDue(AreaPresent, moment, creatureOnNextTurn(HELD)))),
      assert(not(saveIsDue(AreaPresent, CreatureStartsTurn, CREATURE))),
    }

  run test_restraining_area_failed_save_hurts_and_holds = {
    val saved = creatureAfterSave(AreaPresent, CREATURE, true, 12)
    all {
      assert(HELD.hitPoints == 18),
      assert(HELD.heldByArea),
      assert(saved.hitPoints == 30),
      assert(not(saved.heldByArea)),
      assert(saved.savedThisTurn),
    }
  }

  run test_restraining_area_held_creature_saves_again = {
    val nextTurn = creatureOnNextTurn(HELD)
    all {
      assert(creatureAfterSave(AreaPresent, nextTurn, false, 20).hitPoints == 0),
      assert(creatureAfterSave(AreaPresent, nextTurn, false, 12).heldByArea),
      assert(creatureAfterSave(AreaPresent, nextTurn, true, 12).hitPoints == 18),
      assert(creatureAfterSave(AreaPresent, nextTurn, true, 12).heldByArea),
    }
  }

  run test_restraining_area_immunity_leaves_the_damage = {
    val immune =
      creatureAfterSave(AreaPresent, { ...CREATURE, immuneToRestrained: true }, false, 12)
    all {
      assert(immune.hitPoints == 18),
      assert(not(immune.heldByArea)),
    }
  }

  run test_restraining_area_damage_that_ends_the_spell_holds_nobody = {
    val broken =
      creatureAfterSave(areaAfterDamage(AreaPresent, true), CREATURE, false, 12)
    val kept =
      creatureAfterSave(areaAfterDamage(AreaPresent, false), CREATURE, false, 12)
    all {
      assert(broken.hitPoints == 18),
      assert(not(broken.heldByArea)),
      assert(kept.heldByArea),
    }
  }

  run test_restraining_area_escape_costs_an_action_and_meets_the_dc = {
    val freed = creatureAfterEscapeAttempt(HELD, 13, 13)
    val stuck = creatureAfterEscapeAttempt(HELD, 12, 13)
    all {
      assert(canTryEscape(HELD)),
      assert(not(canTryEscape(CREATURE))),
      assert(not(freed.heldByArea) and not(freed.actionLeft)),
      assert(stuck.heldByArea and not(canTryEscape(stuck))),
      assert(creatureAfterEscapeAttempt(stuck, 20, 13) == stuck),
      assert(canTryEscape(creatureOnNextTurn(stuck))),
    }
  }

  run test_restraining_area_ends_with_the_spell =
    all {
      assert(isDifficultTerrain(AreaPresent)),
      assert(not(isDifficultTerrain(AreaGone))),
      assert(not(creatureAfterSpellEnds(HELD).heldByArea)),
    }
}
