// RAW-COVERAGE: qnt-owner RAW-WIZARD-FIND-FAMILIAR-RITUAL-PROGRESS-001
// KERNEL-COVERAGE: qnt-owner SHEET.SPELLBOOK_RITUAL.RETAINED_CASTING_PROGRESS
// UNIT-PROFILE-COVERAGE: qnt-owner character-sheet.find-familiar-ritual-progress
// SRD 5.2.1 classes.md:10237–10239; spells.md:97,173–175,193–207,2284–2289.
module ritualCastingProgress {
  import spellbookRitualAccess.* from "./spellbook-ritual-access"
  import spellCastingTime as time from "./spell-casting-time"

  type RitualContract = RitualAccessDenied | RitualDuration(int)
  type PendingRitual = { elapsed: int, required: int }
  type RitualProgress = RitualIdle | RitualCasting(PendingRitual)
  type RitualTransition =
    | RitualRejected
    | RitualStarted(int)
    | RitualAdvanced(PendingRitual)
    | RitualInterrupted
    | RitualSettled

  type RitualStartFacts = {
    casterCanConcentrate: bool,
    readingBook: bool,
    concentrationEstablished: bool,
    componentsAvailable: bool,
    effectAdmitted: bool,
  }

  type RitualIntervalFacts = {
    readingBook: bool,
    concentrationCertified: bool,
    tookRequiredMagicActions: bool,
    componentsAvailable: bool,
  }

  type RitualIntent = ContinueRitual | FinishRitual({ materialConsumed: bool, effectAdmitted: bool })

  pure def ritualCastingContract(
    facts: SpellbookRitualAccessFacts,
    ordinaryTime: time::LongCastingTime
  ): RitualContract = match applySpellbookRitualAccess(facts) {
    | SpellbookRitualRejected => RitualAccessDenied
    | SpellbookRitualAccepted(accepted) => {
        val ordinaryTicks = time::longCastingTurns(ordinaryTime)
        val additionalMinutes = accepted.invocation.additionalCastingTimeMinutes
        if (ordinaryTicks <= 0) RitualAccessDenied
        else RitualDuration(ordinaryTicks + time::longCastingTurns(time::CastingMinutes(additionalMinutes)))
      }
  }

  pure def startRitual(progress: RitualProgress, contract: RitualContract, facts: RitualStartFacts): RitualTransition =
    match contract {
      | RitualAccessDenied => RitualRejected
      | RitualDuration(required) =>
          if (all {
            progress == RitualIdle, required > 0, facts.casterCanConcentrate,
            facts.readingBook, facts.concentrationEstablished, facts.componentsAvailable, facts.effectAdmitted,
          }) RitualStarted(required)
          else RitualRejected
    }

  pure def advanceRitual(
    progress: RitualProgress, contract: RitualContract, casterCanConcentrate: bool,
    ticks: int, facts: RitualIntervalFacts, intent: RitualIntent
  ): RitualTransition = match progress {
    | RitualIdle => RitualRejected
    | RitualCasting(pending) =>
        if (not(casterCanConcentrate)) RitualInterrupted
        else match contract {
          | RitualAccessDenied => RitualRejected
          | RitualDuration(required) => {
              val creditedElapsed = pending.elapsed + ticks
              if (not(all {
                pending.required == required, pending.elapsed >= 0, ticks > 0,
                creditedElapsed <= required, facts.readingBook,
                facts.concentrationCertified, facts.tookRequiredMagicActions, facts.componentsAvailable,
              })) RitualRejected
              else match intent {
                | ContinueRitual =>
                    if (creditedElapsed < required) RitualAdvanced({ elapsed: creditedElapsed, required: pending.required })
                    else RitualRejected
                | FinishRitual(finish) =>
                    if (creditedElapsed == required and finish.materialConsumed and finish.effectAdmitted) RitualSettled
                    else RitualRejected
              }
            }
        }
  }

  pure def interruptRitual(progress: RitualProgress): RitualTransition = match progress {
    | RitualIdle => RitualRejected
    | RitualCasting(_) => RitualInterrupted
  }

  pure def progressAfter(progress: RitualProgress, transition: RitualTransition): RitualProgress =
    match transition {
      | RitualRejected => progress
      | RitualStarted(required) => RitualCasting({ elapsed: 0, required: required })
      | RitualAdvanced(pending) => RitualCasting(pending)
      | RitualInterrupted => RitualIdle
      | RitualSettled => RitualIdle
    }
}
