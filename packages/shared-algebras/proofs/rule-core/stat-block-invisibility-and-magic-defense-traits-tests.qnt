// -*- mode: Bluespec; -*-
module statBlockInvisibilityAndMagicDefenseTraitsTests {
  import statBlockInvisibilityAndMagicDefenseTraits.* from "./stat-block-invisibility-and-magic-defense-traits"

  run theTraitsConditionNeedsNothingElseAndImmunityKeepsItOff = all {
    assert(hasCondition(true, false, false)),
    assert(hasCondition(false, true, false)),
    assert(not(hasCondition(false, false, false))),
    assert(not(hasCondition(true, false, true))),
  }

  run magicalEffectsMeetAnAutomaticSuccess = all {
    assert(savingThrowResolution(true, AgainstMagicalEffect, false) == SucceedsWithoutRolling),
    assert(savingThrowResolution(true, AgainstMagicalEffect, true) == SucceedsWithoutRolling),
    assert(savingThrowResolution(true, AgainstNonmagicalEffect, false) == Rolls),
    assert(savingThrowResolution(true, AgainstNonmagicalEffect, true) == FailsWithoutRolling),
    assert(savingThrowResolution(false, AgainstMagicalEffect, false) == Rolls),
  }

  run anAutomaticSuccessTakesNoRollAndAllowsAChosenFailure = all {
    assert(answerIsAccepted(SucceedsWithoutRolling, SuccessWithoutRoll)),
    assert(answerIsAccepted(SucceedsWithoutRolling, FailureWithoutRoll)),
    assert(not(answerIsAccepted(SucceedsWithoutRolling, RolledOutcome))),
    assert(not(answerIsAccepted(FailsWithoutRolling, SuccessWithoutRoll))),
    assert(answerIsAccepted(Rolls, RolledOutcome)),
  }

  run aSpellsAttackRollMissesOnANaturalTwenty = all {
    assert(not(attackRollHits(true, AttackRollOfASpell, 20, 30, 17))),
    assert(attackRollHits(true, OtherAttackRoll, 20, 30, 17)),
    assert(attackRollHits(true, OtherAttackRoll, 12, 17, 17)),
    assert(not(attackRollHits(true, OtherAttackRoll, 1, 30, 17))),
    assert(attackRollHits(false, AttackRollOfASpell, 20, 10, 17)),
  }
}
