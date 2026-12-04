// -*- mode: Bluespec; -*-

module stableRecoveryExamples {
  import hitPointDamage.* from "./hit-point-damage"
  import zeroHitPointLifecycle.* from "./zero-hit-point-lifecycle"
  import hitPointRecovery.* from "./hit-point-recovery"
  import stableRecovery.* from "./stable-recovery"

  pure val stableVitals: CreatureVitals = {
    kind: PlayerCharacter,
    hitPoints: 0,
    hitPointMaximum: 12,
    temporaryHitPoints: 2,
    dead: false,
    unconscious: true,
  }

  run test_each_d4_result_requires_its_full_number_of_hours = {
    val recovered = StableRegainedHitPoint({
      vitals: stableVitals.with("hitPoints", 1).with("unconscious", false),
      deathSavingThrows: resetDeathSavingThrowLifecycle,
      positiveHitPointUnconsciousRecovery: NoPositiveHitPointUnconsciousRecovery,
      hitPointsRegained: 1,
    })
    assert(Set(3600, 7200, 10800, 14400).forall(seconds => {
      val hours = seconds / 3600
      all {
        applyStableRecoveryAfterElapsedTime(stableVitals, Stable, hours, seconds - 1) == StableRecoveryIncomplete,
        applyStableRecoveryAfterElapsedTime(stableVitals, Stable, hours, seconds) == recovered,
        applyStableRecoveryAfterElapsedTime(stableVitals, Stable, hours, seconds + 1) == recovered,
      }
    }))
  }

  run test_damage_while_stable_disables_delayed_recovery = {
    val damaged = applyDamageToZeroHitPointCreature(stableVitals, Stable, 1, false)
    all {
      assert(damaged.deathSavingThrows == Dying({ successes: 0, failures: 1 })),
      assert(damaged.vitals.hitPoints == 0),
      assert(damaged.vitals.unconscious),
      assert(applyStableRecoveryAfterElapsedTime(
        damaged.vitals, damaged.deathSavingThrows, 1, 3600
      ) == StableRecoveryIncomplete),
    }
  }

  run test_healing_while_stable_disables_delayed_recovery = {
    val healed = applyHitPointHealing(stableVitals, Stable, NoPositiveHitPointUnconsciousRecovery, 3)
    all {
      assert(healed.vitals.hitPoints == 3),
      assert(applyStableRecoveryAfterElapsedTime(
        healed.vitals, healed.deathSavingThrows, 1, 3600
      ) == StableRecoveryIncomplete),
    }
  }

  run test_malformed_recovery_witnesses_are_inapplicable = all {
    assert(applyStableRecoveryAfterElapsedTime(stableVitals, Stable, 0, 14400) == StableRecoveryIncomplete),
    assert(applyStableRecoveryAfterElapsedTime(stableVitals, Stable, 5, 18000) == StableRecoveryIncomplete),
    assert(applyStableRecoveryAfterElapsedTime(
      stableVitals.with("hitPoints", 1), Stable, 1, 3600
    ) == StableRecoveryIncomplete),
    assert(applyStableRecoveryAfterElapsedTime(
      stableVitals.with("dead", true), Dead, 1, 3600
    ) == StableRecoveryIncomplete),
  }
}
