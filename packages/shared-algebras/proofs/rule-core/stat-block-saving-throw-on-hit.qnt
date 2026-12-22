// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.SAVING_THROW_ON_HIT

// RAW anchors:
// - monsters-A-Z.md, Ghoul, Claw: "If the target is a creature that isn't an
//   Undead or elf, it is subjected to the following effect. Constitution Saving
//   Throw: DC 10. Failure: The target has the Paralyzed condition until the end
//   of its next turn."
// - monsters-A-Z.md, Ghast, Claw: "If the target is a non-Undead creature".
// - rules-glossary.md, Dead.
// - ASSUMPTIONS.md A118: the saving throw comes after the hit's damage, and
//   the table says who is an elf.
module statBlockSavingThrowOnHit {
  type AttackOutcome = AttackMissed | AttackHit

  type TargetKind =
    | ElfTarget
    | TargetOfUnaffectedType
    | OtherTarget

  type TargetLife =
    | AboveZeroHitPoints
    | AtZeroHitPoints
    | DeadTarget

  type SaveResult = SaveFailed | SaveSucceeded

  type SavingThrowRider = { elvesAreUnaffected: bool }

  /// What the attack does next. A Reaction to the damage comes while the saving
  /// throw is still to be made.
  type HitStep =
    | DealDamage
    | MakeSavingThrow
    | HitSettled({ targetHasCondition: bool })

  pure def targetIsAffected(rider: SavingThrowRider, target: TargetKind): bool =
    match target {
      | ElfTarget => not(rider.elvesAreUnaffected)
      | TargetOfUnaffectedType => false
      | OtherTarget => true
    }

  pure def stepAfterAttackRoll(outcome: AttackOutcome): HitStep =
    match outcome {
      | AttackMissed => HitSettled({ targetHasCondition: false })
      | AttackHit => DealDamage
    }

  pure def stepAfterDamage(
    step: HitStep,
    rider: SavingThrowRider,
    target: TargetKind,
    lifeAfterDamage: TargetLife,
  ): HitStep =
    match step {
      | DealDamage =>
          if (lifeAfterDamage != DeadTarget and targetIsAffected(rider, target)) MakeSavingThrow
          else HitSettled({ targetHasCondition: false })
      | MakeSavingThrow => step
      | HitSettled(_) => step
    }

  /// An immunity or a protection keeps the condition from the target.
  pure def stepAfterSavingThrow(
    step: HitStep,
    result: SaveResult,
    keptFromTarget: bool,
  ): HitStep =
    match step {
      | DealDamage => step
      | MakeSavingThrow =>
          match result {
            | SaveFailed => HitSettled({ targetHasCondition: not(keptFromTarget) })
            | SaveSucceeded => HitSettled({ targetHasCondition: false })
          }
      | HitSettled(_) => step
    }

  pure def targetHasCondition(step: HitStep): bool =
    match step {
      | DealDamage => false
      | MakeSavingThrow => false
      | HitSettled(settled) => settled.targetHasCondition
    }
}
