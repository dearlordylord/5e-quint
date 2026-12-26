// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-bestow-curse

module spellCurseCoreExamples {
  import savingThrowModifierCollectorCore.* from "./saving-throw-modifier-collector-core"
  import spellCurseCore.* from "./spell-curse-core"

  pure val caster = 1
  pure val bystander = 2

  pure def bestowed(curse: SpellCurse): CurseCasting =
    { spellCombiningKey: "bestow_curse", caster: caster, curse: curse }

  run test_ability_curse_reaches_the_picked_ability_only = {
    val castings = [bestowed(AbilityCurse(WisdomSave))]
    all {
      assert(cursedRollsWithAbility(castings, WisdomSave)),
      assert(not(cursedRollsWithAbility(castings, IntelligenceSave))),
      assert(not(cursedAttacksAgainst(castings, caster))),
      assert(not(turnStartSaveAsked(castings, true))),
    }
  }

  run test_attack_curse_reaches_attacks_against_the_caster_only = {
    val castings = [bestowed(AttacksAgainstCasterCurse)]
    all {
      assert(cursedAttacksAgainst(castings, caster)),
      assert(not(cursedAttacksAgainst(castings, bystander))),
      assert(not(cursedRollsWithAbility(castings, WisdomSave))),
    }
  }

  run test_dodge_curse_forces_the_action_on_a_failed_save = {
    val castings = [bestowed(TurnStartDodgeCurse)]
    all {
      assert(forcedToDodge(castings, true, false)),
      assert(not(forcedToDodge(castings, true, true))),
      assert(not(turnStartSaveAsked(castings, false))),
      assert(not(forcedToDodge(castings, false, false))),
    }
  }

  run test_damage_curse_adds_to_damage_from_the_caster_only = {
    val castings = [bestowed(ExtraDamageFromCasterCurse)]
    all {
      assert(damageWithCurse(castings, caster, 4, 5) == 9),
      assert(damageWithCurse(castings, bystander, 4, 5) == 4),
      assert(damageWithCurse(castings, caster, 0, 5) == 0),
      assert(not(cursedAttacksAgainst(castings, caster))),
      assert(not(turnStartSaveAsked(castings, true))),
      assert(damageWithCurse([bestowed(AttacksAgainstCasterCurse)], caster, 4, 5) == 4),
    }
  }

  run test_two_castings_of_the_damage_curse_add_damage_once = {
    val castings = [bestowed(ExtraDamageFromCasterCurse), bestowed(ExtraDamageFromCasterCurse)]
    assert(damageWithCurse(castings, caster, 4, 5) == 9)
  }

  run test_the_most_recent_casting_of_one_spell_applies = {
    val older = bestowed(AbilityCurse(WisdomSave))
    val newer = bestowed(AttacksAgainstCasterCurse)
    all {
      assert(not(cursedRollsWithAbility([older, newer], WisdomSave))),
      assert(cursedAttacksAgainst([older, newer], caster)),
      assert(cursedRollsWithAbility([newer, older], WisdomSave)),
      assert(cursedRollsWithAbility([older], WisdomSave)),
      assert(cursedRollsWithAbility([older, newer.with("spellCombiningKey", "another_curse")], WisdomSave)),
    }
  }

  run test_a_higher_slot_lasts_longer_and_drops_concentration = all {
    assert(curseDuration(3) == ConcentrationMinutes(1)),
    assert(curseDuration(4) == ConcentrationMinutes(10)),
    assert(curseDuration(5) == DurationHours(8)),
    assert(curseDuration(6) == DurationHours(8)),
    assert(curseDuration(7) == DurationHours(24)),
    assert(curseDuration(8) == DurationHours(24)),
    assert(curseDuration(9) == UntilDispelled),
    assert(3.to(9).forall(slot => curseNeedsConcentration(slot) == (slot < 5))),
  }

  // spells.md:763-770, Bestow Curse: everything one set of castings does.
  run test_wisdom_curse_at_level_3 = {
    val castings = [bestowed(AbilityCurse(WisdomSave))]
    all {
      assert(cursedRollsWithAbility(castings, WisdomSave) == true),
      assert(cursedRollsWithAbility(castings, IntelligenceSave) == false),
      assert(cursedAttacksAgainst(castings, caster) == false),
      assert(cursedAttacksAgainst(castings, bystander) == false),
      assert(forcedToDodge(castings, true, false) == false),
      assert(curseNeedsConcentration(3) == true),
      assert(curseDuration(3) == ConcentrationMinutes(1)),
      assert(damageWithCurse(castings, caster, 4, 5) == 4),
      assert(damageWithCurse(castings, caster, 10, 5) == 10),
    }
  }

  run test_attack_curse_at_level_4 = {
    val castings = [bestowed(AttacksAgainstCasterCurse)]
    all {
      assert(cursedRollsWithAbility(castings, WisdomSave) == false),
      assert(cursedRollsWithAbility(castings, IntelligenceSave) == false),
      assert(cursedAttacksAgainst(castings, caster) == true),
      assert(cursedAttacksAgainst(castings, bystander) == false),
      assert(forcedToDodge(castings, true, false) == false),
      assert(curseNeedsConcentration(4) == true),
      assert(curseDuration(4) == ConcentrationMinutes(10)),
      assert(damageWithCurse(castings, caster, 4, 5) == 4),
      assert(damageWithCurse(castings, caster, 10, 5) == 10),
    }
  }

  run test_dodge_curse_at_level_5 = {
    val castings = [bestowed(TurnStartDodgeCurse)]
    all {
      assert(cursedRollsWithAbility(castings, WisdomSave) == false),
      assert(cursedRollsWithAbility(castings, IntelligenceSave) == false),
      assert(cursedAttacksAgainst(castings, caster) == false),
      assert(cursedAttacksAgainst(castings, bystander) == false),
      assert(forcedToDodge(castings, true, false) == true),
      assert(curseNeedsConcentration(5) == false),
      assert(curseDuration(5) == DurationHours(8)),
      assert(damageWithCurse(castings, caster, 4, 5) == 4),
      assert(damageWithCurse(castings, caster, 10, 5) == 10),
    }
  }

  run test_intelligence_curse_at_level_8 = {
    val castings = [bestowed(AbilityCurse(IntelligenceSave))]
    all {
      assert(cursedRollsWithAbility(castings, WisdomSave) == false),
      assert(cursedRollsWithAbility(castings, IntelligenceSave) == true),
      assert(cursedAttacksAgainst(castings, caster) == false),
      assert(cursedAttacksAgainst(castings, bystander) == false),
      assert(forcedToDodge(castings, true, false) == false),
      assert(curseNeedsConcentration(8) == false),
      assert(curseDuration(8) == DurationHours(24)),
      assert(damageWithCurse(castings, caster, 4, 5) == 4),
      assert(damageWithCurse(castings, caster, 10, 5) == 10),
    }
  }

  run test_later_attack_curse_at_level_9 = {
    val castings = [bestowed(AbilityCurse(WisdomSave)), bestowed(AttacksAgainstCasterCurse)]
    all {
      assert(cursedRollsWithAbility(castings, WisdomSave) == false),
      assert(cursedRollsWithAbility(castings, IntelligenceSave) == false),
      assert(cursedAttacksAgainst(castings, caster) == true),
      assert(cursedAttacksAgainst(castings, bystander) == false),
      assert(forcedToDodge(castings, true, false) == false),
      assert(curseNeedsConcentration(9) == false),
      assert(curseDuration(9) == UntilDispelled),
      assert(damageWithCurse(castings, caster, 4, 5) == 4),
      assert(damageWithCurse(castings, caster, 10, 5) == 10),
    }
  }

  run test_damage_curse_at_level_6 = {
    val castings = [bestowed(ExtraDamageFromCasterCurse)]
    all {
      assert(cursedRollsWithAbility(castings, WisdomSave) == false),
      assert(cursedRollsWithAbility(castings, IntelligenceSave) == false),
      assert(cursedAttacksAgainst(castings, caster) == false),
      assert(cursedAttacksAgainst(castings, bystander) == false),
      assert(forcedToDodge(castings, true, false) == false),
      assert(curseNeedsConcentration(6) == false),
      assert(curseDuration(6) == DurationHours(8)),
      assert(damageWithCurse(castings, caster, 4, 5) == 9),
      assert(damageWithCurse(castings, caster, 10, 5) == 15),
    }
  }
}
