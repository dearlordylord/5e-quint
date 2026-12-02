// -*- mode: Bluespec; -*-

module stableRecovery {
  import hitPointDamage.* from "./hit-point-damage"
  import zeroHitPointLifecycle.* from "./zero-hit-point-lifecycle"
  import hitPointRecovery.* from "./hit-point-recovery"

  type StableRecoveryResult =
    | StableRecoveryIncomplete
    | StableRegainedHitPoint(HitPointRecoveryResult)

  // SRD 5.2.1 playing-the-game.md:1247. The elapsed time belongs to the
  // creature's current uninterrupted Stable interval.
  pure def applyStableRecoveryAfterElapsedTime(
    vitals: CreatureVitals,
    lifecycle: DeathSavingThrowLifecycle,
    rolledHours: int,
    elapsedStableSeconds: int
  ): StableRecoveryResult =
    if (all {
      lifecycle == Stable,
      legalPlayerCharacterDeathSavingThrowState(vitals, lifecycle),
      rolledHours.in(1.to(4)),
      elapsedStableSeconds >= rolledHours * 3600,
    }) {
      StableRegainedHitPoint(
        applyHitPointHealing(vitals, lifecycle, NoPositiveHitPointUnconsciousRecovery, 1)
      )
    } else {
      StableRecoveryIncomplete
    }
}
