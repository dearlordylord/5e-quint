module battleRuntimeDeathSavingThrowWitnessTests {
  import battleRuntimeDeathSavingThrowMbt as Witness from "./battle-runtime-death-saving-throw.mbt"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import zeroHitPointLifecycle.* from "../shared-algebras/proofs/rule-core/zero-hit-point-lifecycle"

  pure def witnessMatchesRuleCore(roll: int): bool = {
    val before = Witness::initialDeathSavingThrowState
    val actual = Witness::deathSavingThrowFilledState(before, roll)
    val expected = resolveStartTurnDeathSavingThrow(
      {
        kind: PlayerCharacter,
        hitPoints: before.targetHp,
        hitPointMaximum: 1,
        temporaryHitPoints: 0,
        dead: before.targetDead,
        unconscious: before.targetUnconscious,
      },
      Dying({
        successes: before.targetDeathSuccesses,
        failures: before.targetDeathFailures,
      }),
      unmodifiedDeathSavingThrowRoll(roll)
    )
    all {
      actual.targetHp == expected.vitals.hitPoints,
      actual.targetUnconscious == expected.vitals.unconscious,
      actual.targetDead == expected.vitals.dead,
      actual.targetStable == (expected.deathSavingThrows == Stable),
      actual.targetDeathSuccesses == deathSavingThrowSuccesses(expected.deathSavingThrows),
      actual.targetDeathFailures == deathSavingThrowFailures(expected.deathSavingThrows),
    }
  }

  run test_natural_one_witness_matches_rule_core = assert(witnessMatchesRuleCore(1))
  run test_failure_witness_matches_rule_core = all {
    assert(witnessMatchesRuleCore(2)),
    assert(witnessMatchesRuleCore(5)),
    assert(witnessMatchesRuleCore(9)),
  }
  run test_success_witness_matches_rule_core = all {
    assert(witnessMatchesRuleCore(10)),
    assert(witnessMatchesRuleCore(19)),
  }
  run test_natural_twenty_witness_matches_rule_core = assert(witnessMatchesRuleCore(20))
}
