// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.DAMAGE.DEATH_SAVING_THROW_LIFECYCLE
module zeroHitPointLifecycle {
  import hitPointDamage.* from "./hit-point-damage"

  type DeathSavingThrowLifecycle =
    | Dying({ successes: int, failures: int })
    | Stable
    | Dead

  type DeathSavingThrowOutcome =
    | DeathSavingThrowNoHitPointRecovery
    | DeathSavingThrowRegainedHitPoint

  type ZeroHitPointLifecycleResult = {
    vitals: CreatureVitals,
    deathSavingThrows: DeathSavingThrowLifecycle,
    deathSavingThrowFailuresAdded: int,
    deathSavingThrowOutcome: DeathSavingThrowOutcome,
  }

  // A Death Saving Throw's d20 and the bonus added to it.
  type DeathSavingThrowRoll = { naturalD20: int, bonus: int }

  pure def unmodifiedDeathSavingThrowRoll(naturalD20: int): DeathSavingThrowRoll =
    { naturalD20: naturalD20, bonus: 0 }

  pure val deathSavingThrowSuccessTotal: int = 10

  // playing-the-game.md:1235, 1239: a 20 on the d20 regains a Hit Point and a 1
  // is two failures, whatever the bonus; otherwise the save fails under 10.
  pure def deathSavingThrowRollFails(roll: DeathSavingThrowRoll): bool =
    if (roll.naturalD20 == 20) false
    else if (roll.naturalD20 == 1) true
    else roll.naturalD20 + roll.bonus < deathSavingThrowSuccessTotal

  pure def resetDeathSavingThrowLifecycle: DeathSavingThrowLifecycle = {
    Dying({ successes: 0, failures: 0 })
  }

  pure def deathSavingThrowCount(value: int): int =
    if (value < 0) 0 else if (value > 3) 3 else value

  pure def deathSavingThrowLifecycleIsDying(lifecycle: DeathSavingThrowLifecycle): bool =
    match lifecycle {
      | Dying(_) => true
      | Stable => false
      | Dead => false
    }

  pure def deathSavingThrowSuccesses(lifecycle: DeathSavingThrowLifecycle): int =
    match lifecycle {
      | Dying(data) => data.successes
      | Stable => 0
      | Dead => 0
    }

  pure def deathSavingThrowFailures(lifecycle: DeathSavingThrowLifecycle): int =
    match lifecycle {
      | Dying(data) => data.failures
      | Stable => 0
      | Dead => 3
    }

  pure def legalDeathSavingThrowLifecycle(lifecycle: DeathSavingThrowLifecycle): bool =
    match lifecycle {
      | Dying(data) => all {
          data.successes >= 0,
          data.successes < 3,
          data.failures >= 0,
          data.failures < 3,
        }
      | Stable => true
      | Dead => true
    }

  // Every lifecycle legalDeathSavingThrowLifecycle accepts, enumerated so
  // inductive proofs can bound a lifecycle variable with `.in(...)`.
  pure val legalDeathSavingThrowLifecycles: Set[DeathSavingThrowLifecycle] = Set(
    Stable,
    Dead,
    Dying({ successes: 0, failures: 0 }),
    Dying({ successes: 0, failures: 1 }),
    Dying({ successes: 0, failures: 2 }),
    Dying({ successes: 1, failures: 0 }),
    Dying({ successes: 1, failures: 1 }),
    Dying({ successes: 1, failures: 2 }),
    Dying({ successes: 2, failures: 0 }),
    Dying({ successes: 2, failures: 1 }),
    Dying({ successes: 2, failures: 2 }),
  )

  pure def legalPlayerCharacterDeathSavingThrowState(
    vitals: CreatureVitals,
    lifecycle: DeathSavingThrowLifecycle
  ): bool = all {
    legalVitals(vitals),
    vitals.kind == PlayerCharacter,
    legalDeathSavingThrowLifecycle(lifecycle),
    vitals.dead implies vitals.hitPoints == 0 and lifecycle == Dead,
    lifecycle == Dead implies vitals.hitPoints == 0 and vitals.dead,
    lifecycle == Stable implies vitals.hitPoints == 0 and vitals.unconscious and not(vitals.dead),
    (vitals.hitPoints == 0 and not(vitals.dead)) implies vitals.unconscious,
  }

  pure def canUseDeathSavingThrowLifecycle(
    vitals: CreatureVitals,
    lifecycle: DeathSavingThrowLifecycle
  ): bool = all {
    legalPlayerCharacterDeathSavingThrowState(vitals, lifecycle),
    vitals.hitPoints == 0,
    not(vitals.dead),
    lifecycle != Dead,
  }

  pure def addDeathSavingThrowFailures(
    vitals: CreatureVitals,
    lifecycle: DeathSavingThrowLifecycle,
    rawCount: int
  ): ZeroHitPointLifecycleResult =
    if (vitals.dead or lifecycle == Dead) {
      vitals: vitals,
      deathSavingThrows: lifecycle,
      deathSavingThrowFailuresAdded: 0,
      deathSavingThrowOutcome: DeathSavingThrowNoHitPointRecovery,
    } else {
      val count = deathSavingThrowCount(rawCount)
      val previousFailures = deathSavingThrowFailures(lifecycle)
      val nextFailures = deathSavingThrowCount(previousFailures + count)
      val nextDead = nextFailures >= 3
      {
        vitals: {
          kind: vitals.kind,
          hitPoints: vitals.hitPoints,
          hitPointMaximum: vitals.hitPointMaximum,
          temporaryHitPoints: vitals.temporaryHitPoints,
          dead: nextDead,
          unconscious: vitals.unconscious,
        },
        deathSavingThrows:
          if (nextDead) Dead
          else Dying({
            successes: deathSavingThrowSuccesses(lifecycle),
            failures: nextFailures,
          }),
        deathSavingThrowFailuresAdded: count,
        deathSavingThrowOutcome: DeathSavingThrowNoHitPointRecovery,
      }
    }

  pure def applyDamageAtZeroHitPoints(
    vitals: CreatureVitals,
    lifecycle: DeathSavingThrowLifecycle,
    rawDamage: int,
    criticalHitDamage: bool
  ): ZeroHitPointLifecycleResult =
    if (not(canUseDeathSavingThrowLifecycle(vitals, lifecycle)) or rawDamage <= 0) {
      vitals: vitals,
      deathSavingThrows: lifecycle,
      deathSavingThrowFailuresAdded: 0,
      deathSavingThrowOutcome: DeathSavingThrowNoHitPointRecovery,
    } else if (rawDamage >= vitals.hitPointMaximum) {
      addDeathSavingThrowFailures(vitals, lifecycle, 3)
    } else {
      addDeathSavingThrowFailures(vitals, lifecycle, if (criticalHitDamage) 2 else 1)
    }

  // playing-the-game.md:1241, "Damage at 0 Hit Points": if you take any damage
  // while you have 0 Hit Points, you suffer a Death Saving Throw failure, and
  // you die if "the damage" equals or exceeds your Hit Point maximum.
  // playing-the-game.md:1255, "Lose Temporary Hit Points First": a creature
  // with Temporary Hit Points still takes the damage; those points are lost
  // first. So Temporary Hit Points absorb damage without stopping it from being
  // damage taken: the failure and the maximum test use the incoming damage
  // (ASSUMPTIONS.md A72).
  // Only the positive-HP Massive Damage rule (playing-the-game.md:1221) tests
  // a remainder.
  pure def applyDamageToZeroHitPointCreature(
    vitals: CreatureVitals,
    lifecycle: DeathSavingThrowLifecycle,
    rawDamage: int,
    criticalHitDamage: bool
  ): ZeroHitPointLifecycleResult =
    if (not(canUseDeathSavingThrowLifecycle(vitals, lifecycle)) or rawDamage <= 0) {
      vitals: vitals,
      deathSavingThrows: lifecycle,
      deathSavingThrowFailuresAdded: 0,
      deathSavingThrowOutcome: DeathSavingThrowNoHitPointRecovery,
    } else {
      val resolvedDamage = nonnegative(rawDamage)
      val absorbedByTemporaryHitPoints = absorbTemporaryHitPoints(vitals, resolvedDamage)
      val nextVitals = {
        kind: vitals.kind,
        hitPoints: vitals.hitPoints,
        hitPointMaximum: vitals.hitPointMaximum,
        temporaryHitPoints: vitals.temporaryHitPoints - absorbedByTemporaryHitPoints,
        dead: vitals.dead,
        unconscious: vitals.unconscious,
      }
      applyDamageAtZeroHitPoints(nextVitals, lifecycle, resolvedDamage, criticalHitDamage)
    }

  // playing-the-game.md:1233: a creature starting its turn at 0 Hit Points rolls
  // a Death Saving Throw. The guard is state only — at 0, not Stable, not dead —
  // so once per turn is the caller's invariant, not enforced here.
  //
  // The roll is the d20 and a bonus to it. Nothing in the core rule adds one; a
  // feature that rerolls the save with a bonus does (classes.md, Fighter,
  // Indomitable). The bonus counts toward 10, but a 1 or a 20 on the d20 decides
  // first (playing-the-game.md:1239, "When you roll a 1 on the d20";
  // ASSUMPTIONS.md A69).
  pure def resolveStartTurnDeathSavingThrow(
    vitals: CreatureVitals,
    lifecycle: DeathSavingThrowLifecycle,
    roll: DeathSavingThrowRoll
  ): ZeroHitPointLifecycleResult = {
    val d20Roll = roll.naturalD20
    if (not(canUseDeathSavingThrowLifecycle(vitals, lifecycle)) or
      not(deathSavingThrowLifecycleIsDying(lifecycle)) or d20Roll <= 0) {
      vitals: vitals,
      deathSavingThrows: lifecycle,
      deathSavingThrowFailuresAdded: 0,
      deathSavingThrowOutcome: DeathSavingThrowNoHitPointRecovery,
    } else if (d20Roll == 20) {
      {
        vitals: {
          kind: vitals.kind,
          hitPoints: 1,
          hitPointMaximum: vitals.hitPointMaximum,
          temporaryHitPoints: vitals.temporaryHitPoints,
          dead: false,
          unconscious: false,
        },
        deathSavingThrows: resetDeathSavingThrowLifecycle,
        deathSavingThrowFailuresAdded: 0,
        deathSavingThrowOutcome: DeathSavingThrowRegainedHitPoint,
      }
    } else if (d20Roll == 1) {
      addDeathSavingThrowFailures(vitals, lifecycle, 2)
    } else if (not(deathSavingThrowRollFails(roll))) {
      val nextSuccesses = deathSavingThrowCount(deathSavingThrowSuccesses(lifecycle) + 1)
      if (nextSuccesses >= 3) {
        {
          vitals: vitals,
          deathSavingThrows: Stable,
          deathSavingThrowFailuresAdded: 0,
          deathSavingThrowOutcome: DeathSavingThrowNoHitPointRecovery,
        }
      } else {
        {
          vitals: vitals,
          deathSavingThrows: Dying({
            successes: nextSuccesses,
            failures: deathSavingThrowFailures(lifecycle),
          }),
          deathSavingThrowFailuresAdded: 0,
          deathSavingThrowOutcome: DeathSavingThrowNoHitPointRecovery,
        }
      }
    } else {
      addDeathSavingThrowFailures(vitals, lifecycle, 1)
    }
  }

  // playing-the-game.md:1245 and :1205: stabilizing a creature with 0 Hit Points
  // and first aid for a knocked-out one both take a DC 10 Wisdom (Medicine) check.
  pure val firstAidCheckDc: int = 10

  // playing-the-game.md:1245: "You can take the Help action to try to stabilize a
  // creature with 0 Hit Points, which requires a successful DC 10 Wisdom
  // (Medicine) check." :1237: becoming Stable resets both counts. :1247: a Stable
  // creature still has 0 Hit Points and the Unconscious condition. A failed check
  // changes nothing, and neither does helping a Stable or a dead creature.
  pure def applyStabilizingCheck(
    vitals: CreatureVitals,
    lifecycle: DeathSavingThrowLifecycle,
    checkTotal: int
  ): ZeroHitPointLifecycleResult = {
    vitals: vitals,
    deathSavingThrows:
      if (canUseDeathSavingThrowLifecycle(vitals, lifecycle) and checkTotal >= firstAidCheckDc) Stable
      else lifecycle,
    deathSavingThrowFailuresAdded: 0,
    deathSavingThrowOutcome: DeathSavingThrowNoHitPointRecovery,
  }

  pure def deathSavingThrowLifecycleAfterPositiveHitPointDamage(
    previous: DeathSavingThrowLifecycle,
    damageResult: DamageResult
  ): DeathSavingThrowLifecycle =
    if (damageResult.vitals.kind == PlayerCharacter and damageResult.vitals.hitPoints == 0) {
      if (damageResult.vitals.dead) {
        Dead
      } else {
        resetDeathSavingThrowLifecycle
      }
    } else {
      previous
    }

}
