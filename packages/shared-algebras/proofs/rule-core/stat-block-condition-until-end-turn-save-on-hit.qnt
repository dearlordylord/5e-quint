// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.CONDITION_UNTIL_END_TURN_SAVE_ON_HIT

// RAW anchors:
// - monsters-A-Z.md, Pit Fiend, Bite: "Failure: The target has the Poisoned
//   condition. While Poisoned, the target can't regain Hit Points and takes 21
//   (6d6) Poison damage at the start of each of its turns, and it repeats the
//   save at the end of each of its turns, ending the effect on itself on a
//   success. After 1 minute, it succeeds automatically."
// - ASSUMPTIONS.md A122: another failure against the same creature's attack
//   starts the minute again and gives no second effect.
module statBlockConditionUntilEndTurnSaveOnHit {
  /// The effect of one creature's attack on its target.
  type BiteEffect =
    | NoBiteEffect
    | PoisonedByBite

  type LaterEvent =
    | RepeatedSaveSucceeded
    | RepeatedSaveFailed
    | OneMinuteHasPassed
    | PoisonedEnded

  /// What affects the target now: a condition it is immune to doesn't.
  type BiteConsequences = {
    isPoisoned: bool,
    canRegainHitPoints: bool,
    takesTurnStartDamage: bool,
    repeatsSaveAtTurnEnd: bool,
  }

  pure def effectAfterBite(effect: BiteEffect, saveFailed: bool, immuneToPoisoned: bool): BiteEffect =
    if (saveFailed and not(immuneToPoisoned)) PoisonedByBite else effect

  pure def effectAfterEvent(effect: BiteEffect, event: LaterEvent): BiteEffect =
    match event {
      | RepeatedSaveSucceeded => NoBiteEffect
      | RepeatedSaveFailed => effect
      | OneMinuteHasPassed => NoBiteEffect
      | PoisonedEnded => NoBiteEffect
    }

  pure def biteConsequences(effect: BiteEffect, immuneToPoisoned: bool): BiteConsequences = {
    val affected = effect == PoisonedByBite and not(immuneToPoisoned)
    {
      isPoisoned: affected,
      canRegainHitPoints: not(affected),
      takesTurnStartDamage: affected,
      repeatsSaveAtTurnEnd: effect == PoisonedByBite,
    }
  }
}
