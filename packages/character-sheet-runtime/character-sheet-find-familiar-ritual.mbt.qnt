// KERNEL-COVERAGE: qnt-owner SHEET.SPELLBOOK_RITUAL.RETAINED_CASTING_PROGRESS
// UNIT-PROFILE-COVERAGE: qnt-owner character-sheet.find-familiar-ritual-progress
module characterSheetFindFamiliarRitualMbt {
  import ritualCastingProgress as ritual from "../shared-algebras/proofs/rule-core/ritual-casting-progress"
  import spellbookRitualAccess as access from "../shared-algebras/proofs/rule-core/spellbook-ritual-access"
  import spellCastingTime as time from "../shared-algebras/proofs/rule-core/spell-casting-time"

  pure val contract = ritual::ritualCastingContract({
    spellDefinition: access::SpellbookRitualTaggedLevelOnePlusSpell,
    accessPath: access::SpellbookRitualInSpellbook,
    feature: access::SpellbookRitualFeaturePresentForSpellbookSource,
  }, time::CastingHours(1))

  pure val duration = match contract {
    | RitualAccessDenied => 0
    | RitualDuration(ticks) => ticks
  }

  var qState: {
    progress: ritual::RitualProgress,
    nextOrdinal: int,
    settlements: int,
    lastTransition: str,
    slotExpended: int,
  }

  action init = qState' = {
    progress: ritual::RitualIdle,
    nextOrdinal: 1,
    settlements: 0,
    lastTransition: "initial",
    slotExpended: 2,
  }

  val elapsed = match qState.progress {
    | RitualIdle => 0
    | RitualCasting(pending) => pending.elapsed
  }
  val isCasting = match qState.progress {
    | RitualIdle => false
    | RitualCasting(_) => true
  }
  val remaining = duration - elapsed

  action applyTransition(transition: ritual::RitualTransition): bool = {
    val label = match transition {
      | RitualRejected => "rejected"
      | RitualStarted(_) => "started"
      | RitualAdvanced(_) => "casting"
      | RitualInterrupted => "interrupted"
      | RitualSettled => "settled"
    }
    qState' = {
      ...qState,
      progress: ritual::progressAfter(qState.progress, transition),
      nextOrdinal: match transition {
        | RitualStarted(_) => qState.nextOrdinal + 1
        | _ => qState.nextOrdinal
      },
      settlements: qState.settlements + (if (transition == ritual::RitualSettled) 1 else 0),
      lastTransition: label,
    }
  }

  action start = all {
    not(isCasting),
    qState.settlements == 0,
    applyTransition(ritual::startRitual(qState.progress, contract, {
      casterCanConcentrate: true,
      readingBook: true,
      concentrationEstablished: true,
      componentsAvailable: true,
      effectAdmitted: true,
    })),
  }

  action reportInterval(ticks: int, componentsAvailable: bool, intent: ritual::RitualIntent): bool = all {
    isCasting,
    applyTransition(ritual::advanceRitual(qState.progress, contract, true, ticks, {
      readingBook: true,
      concentrationCertified: true,
      tookRequiredMagicActions: true,
      componentsAvailable: componentsAvailable,
    }, intent)),
  }

  pure def finishIntent(admitted: bool): ritual::RitualIntent =
    ritual::FinishRitual({ materialConsumed: true, effectAdmitted: admitted })

  action advanceOne = all { remaining > 1, reportInterval(1, true, ritual::ContinueRitual) }
  action advanceToLastTick = all { remaining > 1, reportInterval(remaining - 1, true, ritual::ContinueRitual) }
  action overshoot = reportInterval(remaining + 1, true, finishIntent(true))
  action finishEarly = all { remaining > 1, reportInterval(1, true, finishIntent(true)) }
  action missingComponents = all { remaining > 1, reportInterval(1, false, ritual::ContinueRitual) }
  action finishWithoutPlacement = reportInterval(remaining, true, finishIntent(false))
  action finish = reportInterval(remaining, true, finishIntent(true))
  action interrupt = all { isCasting, applyTransition(ritual::interruptRitual(qState.progress)) }

  // The Sheet validates the cursor before invoking the reusable progress rule.
  action staleElapsed = all { isCasting, elapsed > 0, applyTransition(ritual::RitualRejected) }
  action staleAttempt = all { isCasting, qState.nextOrdinal > 2, applyTransition(ritual::RitualRejected) }
  action replayFinish = all {
    qState.lastTransition == "settled",
    applyTransition(ritual::RitualRejected),
  }
  action restore = all {
    qState.nextOrdinal > 1,
    qState' = { ...qState, lastTransition: "restored" },
  }

  action step = any {
    start, advanceOne, advanceToLastTick, overshoot, finishEarly, missingComponents,
    finishWithoutPlacement, finish, interrupt, staleElapsed, staleAttempt, replayFinish, restore,
  }

  action boundaryStep = any {
    start,
    all { elapsed == 0, qState.lastTransition == "started", missingComponents },
    all { elapsed == 0, qState.lastTransition == "rejected", advanceToLastTick },
    all { remaining == 1, qState.lastTransition == "casting", restore },
    all { remaining == 1, qState.lastTransition == "restored", finishWithoutPlacement },
    all { remaining == 1, qState.lastTransition == "rejected", finish },
    replayFinish,
  }

  action earlyStep = any {
    start,
    all { elapsed == 0, qState.lastTransition == "started", finishEarly },
    all { elapsed == 0, qState.lastTransition == "rejected", advanceOne },
    all { elapsed == 1, qState.lastTransition == "casting", staleElapsed },
    all { elapsed == 1, qState.lastTransition == "rejected", overshoot },
  }

  action restartStep = any {
    start,
    all { qState.nextOrdinal == 2, elapsed == 0, advanceToLastTick },
    all { qState.nextOrdinal == 2, remaining == 1, interrupt },
    all { qState.nextOrdinal == 3, qState.lastTransition == "started", staleAttempt },
    all { qState.nextOrdinal == 3, qState.lastTransition == "rejected", finish },
    replayFinish,
  }
}
