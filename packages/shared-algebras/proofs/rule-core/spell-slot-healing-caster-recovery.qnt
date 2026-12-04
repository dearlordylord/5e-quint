// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.SLOTTED_SPELL_CASTER_RECOVERY
// KERNEL-COVERAGE: qnt-owner SHEET.SPELL_REST_BENEFIT.CASTER_RECOVERY
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.spell-slot-healing-caster-recovery

module spellSlotHealingCasterRecovery {
  // SRD 5.2.1 classes.md:3005–3007. Other creatures must actually regain
  // Hit Points from the spell for the caster to recover once at settlement.
  type SpellPayment = NoSpellSlot | SpellSlot(int)

  pure def casterRecovery(payment: SpellPayment, restoredOther: bool): int =
    match payment {
      | NoSpellSlot => 0
      | SpellSlot(level) =>
          if (restoredOther and level >= 1 and level <= 9) 2 + level else 0
    }
}
