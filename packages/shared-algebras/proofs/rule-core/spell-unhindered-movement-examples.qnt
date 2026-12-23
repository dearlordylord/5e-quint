// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-unhindered-movement

module spellUnhinderedMovementExamples {
  import speedCollectorCore.* from "./speed-collector-core"
  import spellUnhinderedMovement.* from "./spell-unhindered-movement"

  pure val WALKER: SpeedCircumstances = {
    ordinarySpeed: 30,
    deltas: [],
    modifiers: [],
    wearingArmor: false,
    strengthScore: 10,
    armorStrengthRequirement: 0,
    ratios: [],
    speedZero: false,
    exhaustionLevel: 0,
  }

  pure def spellChange(change: SpeedChange): SpeedModifier =
    { change: change, overlap: SameSpell("spell") }

  pure def freedSpeed(c: SpeedCircumstances): int =
    creatureSpeed(freedSpeedCircumstances(c))

  pure def withModifier(modifier: SpeedModifier): SpeedCircumstances =
    { ...WALKER, modifiers: [modifier] }

  pure val HALF: Ratio = { numerator: 1, denominator: 2 }
  pure val DOUBLE: Ratio = { numerator: 2, denominator: 1 }

  run test_unhindered_spells_do_not_reduce_speed =
    all {
      assert(creatureSpeed(withModifier(spellChange(Delta(-10)))) == 20),
      assert(freedSpeed(withModifier(spellChange(Delta(-10)))) == 30),
      assert(freedSpeed(withModifier(spellChange(RatioChange(HALF)))) == 30),
      assert(creatureSpeed(withModifier(spellChange(Zero))) == 0),
      assert(freedSpeed(withModifier(spellChange(Zero))) == 30),
      assert(creatureSpeed({ ...WALKER, ratios: [HALF] }) == 15),
      assert(freedSpeed({ ...WALKER, ratios: [HALF] }) == 30),
    }

  run test_unhindered_spells_still_increase_speed =
    all {
      assert(freedSpeed(withModifier(spellChange(Delta(10)))) == 40),
      assert(freedSpeed(withModifier(spellChange(RatioChange(DOUBLE)))) == 60),
    }

  // The reduction is as potent as the increase and more recent, so without
  // the spell it is the one of the two castings that applies.
  run test_unhindered_stopped_reduction_does_not_hide_an_increase = {
    val castings = {
      ...WALKER,
      modifiers: [spellChange(Delta(10)), spellChange(Delta(-10))],
    }
    all {
      assert(creatureSpeed(castings) == 20),
      assert(freedSpeed(castings) == 40),
    }
  }

  run test_unhindered_nonmagical_reductions_stay =
    all {
      assert(
        freedSpeed(
          withModifier({
            change: Delta(-10),
            overlap: ReductionCap({ feature: "weaponMasterySlow", capFeet: 10 }),
          })
        ) == 20
      ),
      assert(
        freedSpeed(
          withModifier({ change: Delta(-15), overlap: MostRecentOnly("hamstringBlow") })
        ) == 15
      ),
      assert(
        freedSpeed(
          withModifier({ change: RatioChange(HALF), overlap: EachApplies("stunningStrike") })
        ) == 15
      ),
      assert(freedSpeed({ ...WALKER, exhaustionLevel: 2 }) == 20),
      assert(freedSpeed({ ...WALKER, speedZero: true }) == 0),
    }

  run test_unhindered_magical_paralyzed_and_restrained_are_stopped = {
    val sources = Set(
      { condition: ParalyzedCondition, magical: true },
      { condition: RestrainedCondition, magical: true },
      { condition: OtherCondition("charmed"), magical: true },
    )
    all {
      assert(conditionsHad(sources, true) == Set(OtherCondition("charmed"))),
      assert(
        conditionsHad(sources, false)
          == Set(ParalyzedCondition, RestrainedCondition, OtherCondition("charmed"))
      ),
    }
  }

  run test_unhindered_nonmagical_conditions_stay = {
    val net = { condition: RestrainedCondition, magical: false }
    val web = { condition: RestrainedCondition, magical: true }
    all {
      assert(conditionsHad(Set(net), true) == Set(RestrainedCondition)),
      assert(conditionsHad(Set(net, web), true) == Set(RestrainedCondition)),
    }
  }

  run test_unhindered_foot_costs =
    all {
      assert(footCost(false, true, false, false) == 2),
      assert(footCost(false, true, false, true) == 1),
      assert(footCost(false, true, true, false) == 4),
      assert(footCost(false, true, true, true) == 1),
      assert(footCost(true, true, false, true) == 2),
    }

  run test_unhindered_escape_costs_movement_and_ends_one_grapple = {
    val held = { speedUngrappled: 30, spentFeet: 25, grapplers: 1 }
    all {
      assert(
        afterEscapeWithMovement(held, true, 5)
          == { speedUngrappled: 30, spentFeet: 30, grapplers: 0 }
      ),
      assert(
        afterEscapeWithMovement({ ...held, spentFeet: 0, grapplers: 2 }, true, 5)
          == { speedUngrappled: 30, spentFeet: 5, grapplers: 1 }
      ),
      assert(afterEscapeWithMovement(held, false, 5) == held),
      assert(not(canEscapeWithMovement({ ...held, spentFeet: 26 }, true, 5))),
      assert(not(canEscapeWithMovement({ ...held, speedUngrappled: 0, spentFeet: 0 }, true, 5))),
      assert(not(canEscapeWithMovement({ ...held, grapplers: 0 }, true, 5))),
    }
  }
}
