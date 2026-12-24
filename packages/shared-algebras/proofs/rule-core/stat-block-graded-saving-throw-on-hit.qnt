// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.GRADED_SAVING_THROW_ON_HIT

// RAW anchors:
// - monsters-A-Z.md, Homunculus, Bite: "Failure: The target has the Poisoned
//   condition until the end of the homunculus's next turn. Failure by 5 or
//   More: The target has the Poisoned condition for 1 minute. While Poisoned,
//   the target has the Unconscious condition, which ends early if the target
//   takes any damage."
// - monsters-A-Z.md, Cockatrice, Petrifying Bite: "First Failure: The target
//   has the Restrained condition. The target repeats the save at the end of its
//   next turn if it is still Restrained, ending the effect on itself on a
//   success. Second Failure: The target has the Petrified condition, instead of
//   the Restrained condition, for 24 hours."
// - ASSUMPTIONS.md A120: a failure without a roll isn't by 5 or more, and a
//   lesser failure's Poisoned doesn't take a greater one's place.
module statBlockGradedSavingThrowOnHit {
  type SaveOutcome =
    | Succeeded
    | FailedByLessThanFive
    | FailedByFiveOrMore
    | FailedWithoutRoll

  type LastingPoison =
    | NoLastingPoison
    | PoisonedAndUnconscious
    | PoisonedAwake

  /// The Poisoned condition's two lengths of time, side by side.
  type BitePoison = { untilTurnEnds: bool, forOneMinute: LastingPoison }

  type Immunity = { toPoisoned: bool, toUnconscious: bool }

  pure def poisonAfterSave(poison: BitePoison, outcome: SaveOutcome, immunity: Immunity): BitePoison =
    if (immunity.toPoisoned) poison
    else match outcome {
      | Succeeded => poison
      | FailedByLessThanFive => { ...poison, untilTurnEnds: true }
      | FailedWithoutRoll => { ...poison, untilTurnEnds: true }
      | FailedByFiveOrMore => {
          ...poison,
          forOneMinute: if (immunity.toUnconscious) PoisonedAwake else PoisonedAndUnconscious,
        }
    }

  pure def poisonAfterDamage(poison: BitePoison, damage: int): BitePoison =
    if (damage > 0 and poison.forOneMinute == PoisonedAndUnconscious)
      { ...poison, forOneMinute: PoisonedAwake }
    else poison

  pure def poisonAfterAttackersNextTurn(poison: BitePoison): BitePoison =
    { ...poison, untilTurnEnds: false }

  pure def poisonAfterOneMinute(poison: BitePoison): BitePoison =
    { ...poison, forOneMinute: NoLastingPoison }

  pure def isPoisoned(poison: BitePoison): bool =
    poison.untilTurnEnds or poison.forOneMinute != NoLastingPoison

  pure def isUnconscious(poison: BitePoison): bool =
    poison.forOneMinute == PoisonedAndUnconscious

  type Petrification =
    | NotAffected
    | RestrainedUntilRepeatedSave
    | PetrifiedForADay

  pure def petrificationAfterFirstSave(failed: bool, restrainedIsKeptFromTarget: bool): Petrification =
    if (failed and not(restrainedIsKeptFromTarget)) RestrainedUntilRepeatedSave else NotAffected

  /// Only a target still Restrained repeats the save.
  pure def petrificationAfterTargetsNextTurn(
    petrification: Petrification,
    failed: bool,
    petrifiedIsKeptFromTarget: bool,
  ): Petrification =
    match petrification {
      | NotAffected => NotAffected
      | RestrainedUntilRepeatedSave =>
          if (failed and not(petrifiedIsKeptFromTarget)) PetrifiedForADay else NotAffected
      | PetrifiedForADay => PetrifiedForADay
    }
}
