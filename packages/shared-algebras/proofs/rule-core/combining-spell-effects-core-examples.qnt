// -*- mode: Bluespec; -*-

module combiningSpellEffectsCoreExamples {
  import combiningSpellEffectsCore.* from "./combining-spell-effects-core"

  // Shield of Faith: +2 Armor Class, as potent as its bonus.
  pure val shieldOfFaith: SpellCasting = { spellCombiningKey: "shieldOfFaith", potency: wholePotency(2) }
  // A stronger casting of a synthetic Armor Class bonus spell, and a weaker one.
  pure val strongWard: SpellCasting = { spellCombiningKey: "ward", potency: wholePotency(3) }
  pure val weakWard: SpellCasting = { spellCombiningKey: "ward", potency: wholePotency(1) }
  // Longstrider (+10 feet) and Ray of Frost (-10 feet): as potent as the feet.
  pure val longstrider: SpellCasting = { spellCombiningKey: "longstrider", potency: wholePotency(10) }
  pure val rayOfFrost: SpellCasting = { spellCombiningKey: "rayOfFrost", potency: wholePotency(10) }

  run twoCastingsOfOneSpellAddOnce = all {
    assert(appliedAmountTotal([shieldOfFaith, shieldOfFaith], [2, 2]) == 2),
    assert(appliedAmountTotal([longstrider, longstrider], [10, 10]) == 10),
    assert(appliedAmountTotal([rayOfFrost, rayOfFrost], [-10, -10]) == -10),
  }

  run castingsOfDifferentSpellsAddUp = all {
    assert(appliedAmountTotal([shieldOfFaith, weakWard], [2, 1]) == 3),
    assert(appliedAmountTotal([longstrider, longstrider, rayOfFrost], [10, 10, -10]) == 0),
  }

  run theMostPotentCastingAppliesWhicheverBeganFirst = all {
    assert(appliedAmountTotal([strongWard, weakWard], [3, 1]) == 3),
    assert(appliedAmountTotal([weakWard, strongWard], [1, 3]) == 3),
    assert(not(appliesAmongCastings([strongWard, weakWard], 1))),
  }

  run theMostRecentOfEquallyPotentCastingsApplies = all {
    assert(not(appliesAmongCastings([shieldOfFaith, shieldOfFaith], 0))),
    assert(appliesAmongCastings([shieldOfFaith, shieldOfFaith], 1)),
  }

  run theOtherCastingAppliesOnceOneEnds = all {
    assert(appliedAmountTotal([weakWard], [1]) == 1),
    assert(appliesAmongCastings([weakWard], 0)),
  }
}
