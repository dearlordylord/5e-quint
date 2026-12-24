// -*- mode: Bluespec; -*-
module statBlockSavingThrowOnHitTests {
  import statBlockSavingThrowOnHit.* from "./stat-block-saving-throw-on-hit"

  pure val GHAST_CLAW = { elvesAreUnaffected: false }
  pure val GHOUL_CLAW = { elvesAreUnaffected: true }

  pure def damaged(rider: SavingThrowRider, target: TargetKind, life: TargetLife): HitStep =
    stepAfterDamage(stepAfterAttackRoll(AttackHit), rider, target, life)

  pure def saved(result: SaveResult, keptFromTarget: bool): HitStep =
    stepAfterSavingThrow(damaged(GHOUL_CLAW, OtherTarget, AboveZeroHitPoints), result, keptFromTarget)

  run onlyAFailedSaveThatNothingBlocksGivesTheCondition = all {
    assert(targetHasCondition(saved(SaveFailed, false))),
    assert(not(targetHasCondition(saved(SaveFailed, true)))),
    assert(not(targetHasCondition(saved(SaveSucceeded, false)))),
  }

  run aMissAsksForNoSave = {
    val missed = stepAfterAttackRoll(AttackMissed)
    all {
      assert(stepAfterDamage(missed, GHOUL_CLAW, OtherTarget, AboveZeroHitPoints) == missed),
      assert(stepAfterSavingThrow(missed, SaveFailed, false) == missed),
      assert(not(targetHasCondition(missed))),
    }
  }

  run theSaveWaitsForTheDamage = {
    val hit = stepAfterAttackRoll(AttackHit)
    all {
      assert(hit == DealDamage),
      assert(stepAfterSavingThrow(hit, SaveFailed, false) == hit),
      assert(damaged(GHOUL_CLAW, OtherTarget, AboveZeroHitPoints) == MakeSavingThrow),
      assert(not(targetHasCondition(damaged(GHOUL_CLAW, OtherTarget, AboveZeroHitPoints)))),
    }
  }

  run onlyAnAffectedTargetSaves = all {
    assert(damaged(GHAST_CLAW, ElfTarget, AboveZeroHitPoints) == MakeSavingThrow),
    assert(damaged(GHOUL_CLAW, ElfTarget, AboveZeroHitPoints) != MakeSavingThrow),
    assert(damaged(GHAST_CLAW, TargetOfUnaffectedType, AboveZeroHitPoints) != MakeSavingThrow),
    assert(damaged(GHOUL_CLAW, TargetOfUnaffectedType, AboveZeroHitPoints) != MakeSavingThrow),
  }

  run aDeadTargetMakesNoSaveButOneAtZeroHitPointsDoes = all {
    assert(damaged(GHOUL_CLAW, OtherTarget, AtZeroHitPoints) == MakeSavingThrow),
    assert(damaged(GHOUL_CLAW, OtherTarget, DeadTarget) != MakeSavingThrow),
    assert(not(targetHasCondition(damaged(GHOUL_CLAW, OtherTarget, DeadTarget)))),
  }

  run theDamageAndTheSaveHappenOnce = {
    val failed = saved(SaveFailed, false)
    val waiting = damaged(GHOUL_CLAW, OtherTarget, AboveZeroHitPoints)
    all {
      assert(stepAfterDamage(waiting, GHOUL_CLAW, OtherTarget, DeadTarget) == waiting),
      assert(stepAfterSavingThrow(failed, SaveSucceeded, false) == failed),
    }
  }
}
