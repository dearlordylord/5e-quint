// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.spell-slot-healing-caster-recovery

module spellSlotHealingCasterRecoveryExamples {
  import spellSlotHealingCasterRecovery.* from "./spell-slot-healing-caster-recovery"

  run test_recovery_requires_a_spell_slot_and_actual_other_creature_healing = {
    all {
      assert(casterRecovery(SpellSlot(1), true) == 3),
      assert(casterRecovery(SpellSlot(2), true) == 4),
      assert(casterRecovery(SpellSlot(9), true) == 11),
      assert(casterRecovery(SpellSlot(2), false) == 0),
      assert(casterRecovery(NoSpellSlot, true) == 0),
      assert(casterRecovery(SpellSlot(0), true) == 0),
      assert(casterRecovery(SpellSlot(10), true) == 0),
    }
  }
}
