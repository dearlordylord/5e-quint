// -*- mode: Bluespec; -*-
module petrifiedDefensesTests {
  import petrifiedDefenses.* from "./petrified-defenses"

  pure val FLESH = {
    petrified: false,
    otherResistance: false,
    poisonedStored: false,
    otherPoisonedImmunity: false,
  }
  pure val STONE = { ...FLESH, petrified: true }

  run stoneHalvesDamageOnce = all {
    assert(damageAfterResistance(FLESH, 7) == 7),
    assert(damageAfterResistance(STONE, 7) == 3),
    assert(damageAfterResistance({ ...STONE, otherResistance: true }, 7) == 3),
  }

  run stoneCannotBecomePoisoned = all {
    assert(isPoisoned(afterPoisonedApplied(FLESH))),
    assert(afterPoisonedApplied(STONE) == STONE),
    assert(not(isPoisoned(afterPetrifiedEnds(afterPoisonedApplied(STONE))))),
  }

  run earlierPoisonReturnsWithTheFlesh = {
    val poisonedStone = { ...afterPoisonedApplied(FLESH), petrified: true }
    all {
      assert(not(isPoisoned(poisonedStone))),
      assert(isPoisoned(afterPetrifiedEnds(poisonedStone))),
    }
  }
}
