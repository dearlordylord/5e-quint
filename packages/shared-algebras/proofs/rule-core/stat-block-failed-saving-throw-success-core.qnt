// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.FAILED_SAVING_THROW_SUCCESS

module statBlockFailedSavingThrowSuccessCore {
  // RAW anchors:
  // - monsters-A-Z.md, Legendary Resistance: "Legendary Resistance (4/Day, or
  //   5/Day in Lair). If the [monster] fails a saving throw, it can choose to
  //   succeed instead."
  // - ASSUMPTIONS.md A140: the choice comes once the save's rerolls and added
  //   dice are decided, a save failed without a roll has it too, and the uses
  //   are full when the battle starts.
  //
  // Whether a creature is in its lair is the table's fact, given once when the
  // creature joins the battle. Without it, uses that depend on it stay unknown.
  //
  // A decision answers an offer, so a decline is invalid too when nothing was
  // offered: on a save that stands succeeded, or without a use left. The uses
  // are those the creature had when the offer was made.

  type LairPresence = LairPresenceUnknown | InLair | OutsideLair

  type StatBlockUses =
    | FixedUses(int)
    | LairBonusUses({ usesOutsideLair: int, additionalUsesInLair: int })

  type StartingUses =
    | StartingUsesKnown(int)
    | StartingUsesNeedLairPresence

  pure def startingUses(uses: StatBlockUses, presence: LairPresence): StartingUses =
    match uses {
      | FixedUses(count) => StartingUsesKnown(count)
      | LairBonusUses(bonus) => match presence {
          | LairPresenceUnknown => StartingUsesNeedLairPresence
          | InLair => StartingUsesKnown(bonus.usesOutsideLair + bonus.additionalUsesInLair)
          | OutsideLair => StartingUsesKnown(bonus.usesOutsideLair)
        }
    }

  type FailedSavingThrowSuccessDecision =
    | FailedSavingThrowSuccessUndecided
    | FailedSavingThrowSuccessDeclined
    | FailedSavingThrowSuccessChosen

  type FailedSavingThrowSuccessFacts = {
    usesRemaining: int,
    // Every reroll and added die of the save is decided.
    earlierDecisionsMade: bool,
    // The save as its rerolls and added dice leave it.
    succeeded: bool,
    decision: FailedSavingThrowSuccessDecision,
  }

  type FailedSavingThrowSuccessResult = {
    offered: bool,
    invalid: bool,
    // The save waits for the creature's choice.
    pending: bool,
    succeeded: bool,
    usesRemainingAfter: int,
  }

  pure def failedSavingThrowSuccessOffered(facts: FailedSavingThrowSuccessFacts): bool =
    all {
      facts.usesRemaining > 0,
      facts.earlierDecisionsMade,
      not(facts.succeeded),
    }

  pure def resolveFailedSavingThrowSuccess(
    facts: FailedSavingThrowSuccessFacts,
  ): FailedSavingThrowSuccessResult = {
    val offered = failedSavingThrowSuccessOffered(facts)
    val chosen = offered and facts.decision == FailedSavingThrowSuccessChosen
    {
      offered: offered,
      invalid: not(offered) and facts.decision != FailedSavingThrowSuccessUndecided,
      pending: offered and facts.decision == FailedSavingThrowSuccessUndecided,
      succeeded: facts.succeeded or chosen,
      usesRemainingAfter: if (chosen) facts.usesRemaining - 1 else facts.usesRemaining,
    }
  }
}
