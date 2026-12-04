// -*- mode: Bluespec; -*-

module spellSlotTransitionsExamples {
  import spellSlotTransitions.* from "./spell-slot-transitions"

  run test_recovery_features_spend_and_reset_independently = {
    val spent = emptySlotFacts.with("ordinary",
      noOrdinarySpellSlots.with("level1Capacity", 4).with("level1Expended", 3))
    val afterFirst = applySpellSlotRecovery(spent, "recovery_one", 1, 0)
    val afterSecond = applySpellSlotRecovery(afterFirst, "recovery_two", 1, 0)
    all {
      canRecoverOrdinarySpellSlots(spent, "recovery_one", 1, 0),
      not(canRecoverOrdinarySpellSlots(afterFirst, "recovery_one", 1, 0)),
      canRecoverOrdinarySpellSlots(afterFirst, "recovery_two", 1, 0),
      afterSecond.ordinary.level1Expended == 1,
      afterSecond.spellSlotRecoveryUsedSinceLongRest == Set("recovery_one", "recovery_two"),
      completeLongRestSlotBenefits(afterSecond).spellSlotRecoveryUsedSinceLongRest == Set(),
    }
  }
}
