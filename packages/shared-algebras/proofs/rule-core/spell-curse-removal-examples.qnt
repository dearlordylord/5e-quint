// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-curse-removal

module spellCurseRemovalExamples {
  import spellCurseRemoval.* from "./spell-curse-removal"

  pure def laidBy(caster: str, target: str): LaidSpell =
    { caster: caster, target: target, isCurse: true, concentration: true }

  pure val hex = laidBy("warlock", "fighter")
  pure val longBestowCurse = { ...laidBy("wizard", "fighter"), concentration: false }
  pure val huntersMark = { ...laidBy("ranger", "fighter"), isCurse: false }

  run test_a_touch_ends_every_curse_on_the_creature = {
    val freed = withoutCursesOn(Set(hex, longBestowCurse, huntersMark), "fighter")
    all {
      assert(freed == Set(huntersMark)),
      assert(not(concentrates(freed, "warlock"))),
      assert(concentrates(freed, "ranger")),
    }
  }

  run test_a_touch_leaves_the_curses_on_other_creatures = {
    val laid = Set(hex, laidBy("wizard", "rogue"))
    val freed = withoutCursesOn(laid, "fighter")
    all {
      assert(freed == Set(laidBy("wizard", "rogue"))),
      assert(concentrates(freed, "wizard")),
      assert(withoutCursesOn(laid, "ranger") == laid),
    }
  }

  run test_a_new_concentration_spell_ends_its_casters_last_one_only = {
    val laid = Set(hex, laidBy("wizard", "rogue"))
    all {
      assert(withLaid(laid, laidBy("warlock", "rogue")) ==
        Set(laidBy("warlock", "rogue"), laidBy("wizard", "rogue"))),
      assert(withLaid(laid, longBestowCurse) == laid.union(Set(longBestowCurse))),
    }
  }
}
