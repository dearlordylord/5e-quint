// RAW-COVERAGE: verification-owner:qnt-proof RAW-WIZARD-FIND-FAMILIAR-RITUAL-PROGRESS-001
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof character-sheet.find-familiar-ritual-progress
module ritualCastingProgressExamples {
  import spellbookRitualAccess.* from "./spellbook-ritual-access"
  import spellCastingTime.* from "./spell-casting-time"
  import ritualCastingProgress.* from "./ritual-casting-progress"

  pure val eligible = {
    spellDefinition: SpellbookRitualTaggedLevelOnePlusSpell,
    accessPath: SpellbookRitualInSpellbook,
    feature: SpellbookRitualFeaturePresentForSpellbookSource,
  }
  pure val duration = ritualCastingContract(eligible, CastingHours(1))
  pure val startFacts = {
    casterCanConcentrate: true, readingBook: true, concentrationEstablished: true,
    componentsAvailable: true, effectAdmitted: true,
  }
  pure val interval = {
    readingBook: true, concentrationCertified: true, tookRequiredMagicActions: true, componentsAvailable: true,
  }
  pure val finish = FinishRitual({ materialConsumed: true, effectAdmitted: true })
  pure val started = progressAfter(RitualIdle, startRitual(RitualIdle, duration, startFacts))
  pure val at699 = progressAfter(started, advanceRitual(started, duration, true, 699, interval, ContinueRitual))

  run test_source_access_and_actual_start_evidence = all {
    assert(duration == RitualDuration(700)),
    assert(spellbookRitualInvocationProjection.spellSlotCostKind == "none"),
    assert(ritualCastingContract(eligible.with("accessPath", SpellbookRitualPreparedOnlyNotInSpellbook), CastingHours(1)) == RitualAccessDenied),
    assert(startRitual(RitualIdle, RitualAccessDenied, startFacts) == RitualRejected),
    assert(startRitual(RitualIdle, duration, startFacts.with("readingBook", false)) == RitualRejected),
    assert(startRitual(RitualIdle, duration, startFacts.with("concentrationEstablished", false)) == RitualRejected),
    assert(startRitual(RitualIdle, duration, startFacts.with("componentsAvailable", false)) == RitualRejected),
    assert(startRitual(RitualIdle, duration, startFacts.with("effectAdmitted", false)) == RitualRejected),
    assert(startRitual(RitualIdle, duration, startFacts.with("casterCanConcentrate", false)) == RitualRejected),
    assert(started == RitualCasting({ elapsed: 0, required: 700 })),
    assert(startRitual(started, duration, startFacts) == RitualRejected),
  }

  run test_accepted_intervals_settle_once_at_exact_duration = {
    val terminal = advanceRitual(at699, duration, true, 1, interval, finish)
    val retired = progressAfter(at699, terminal)
    all {
      assert(at699 == RitualCasting({ elapsed: 699, required: 700 })),
      assert(advanceRitual(started, duration, true, 699, interval, finish) == RitualRejected),
      assert(advanceRitual(started, duration, true, 700, interval, ContinueRitual) == RitualRejected),
      assert(advanceRitual(started, duration, true, 701, interval, finish) == RitualRejected),
      assert(advanceRitual(started, duration, true, 700, interval, finish) == terminal),
      assert(terminal == RitualSettled),
      assert(retired == RitualIdle),
      assert(advanceRitual(retired, duration, true, 1, interval, finish) == RitualRejected),
    }
  }

  run test_started_duration_cannot_be_substituted = {
    val shorter = ritualCastingContract(eligible, CastingMinutes(59))
    val longer = ritualCastingContract(eligible, CastingMinutes(61))
    val early = advanceRitual(started, shorter, true, 690, interval, finish)
    val late = advanceRitual(at699, longer, true, 11, interval, finish)
    all {
      assert(shorter == RitualDuration(690)),
      assert(longer == RitualDuration(710)),
      assert(early == RitualRejected),
      assert(advanceRitual(started, shorter, true, 1, interval, ContinueRitual) == RitualRejected),
      assert(late == RitualRejected),
      assert(progressAfter(at699, late) == at699),
      assert(advanceRitual(progressAfter(at699, late), duration, true, 1, interval, finish) == RitualSettled),
    }
  }

  run test_rejected_evidence_does_not_credit_or_consume_progress = all {
    assert(advanceRitual(at699, duration, true, 0, interval, ContinueRitual) == RitualRejected),
    assert(advanceRitual(at699, RitualAccessDenied, true, 1, interval, finish) == RitualRejected),
    assert(advanceRitual(at699, duration, true, 1, interval.with("readingBook", false), finish) == RitualRejected),
    assert(advanceRitual(at699, duration, true, 1, interval.with("concentrationCertified", false), finish) == RitualRejected),
    assert(advanceRitual(at699, duration, true, 1, interval.with("tookRequiredMagicActions", false), finish) == RitualRejected),
    assert(advanceRitual(at699, duration, true, 1, interval.with("componentsAvailable", false), finish) == RitualRejected),
    assert(advanceRitual(at699, duration, true, 1, interval, FinishRitual({ materialConsumed: false, effectAdmitted: true })) == RitualRejected),
    assert(advanceRitual(at699, duration, true, 1, interval, FinishRitual({ materialConsumed: true, effectAdmitted: false })) == RitualRejected),
    assert(progressAfter(at699, RitualRejected) == at699),
  }

  run test_missing_certification_and_observed_concentration_loss = {
    val missing = interval.with("concentrationCertified", false)
    val uncredited = progressAfter(at699, advanceRitual(at699, duration, true, 1, missing, finish))
    val broken = progressAfter(at699, interruptRitual(at699))
    all {
      assert(uncredited == at699),
      assert(advanceRitual(uncredited, duration, true, 1, interval, finish) == RitualSettled),
      assert(broken == RitualIdle),
      assert(advanceRitual(broken, duration, true, 1, interval, finish) == RitualRejected),
    }
  }

  run test_observed_interruption_requires_full_restart = {
    val interrupted = advanceRitual(at699, duration, false, 1, interval, finish)
    val retired = progressAfter(at699, interrupted)
    val restarted = progressAfter(retired, startRitual(retired, duration, startFacts))
    all {
      assert(interrupted == RitualInterrupted),
      assert(interruptRitual(at699) == interrupted),
      assert(interruptRitual(retired) == RitualRejected),
      assert(restarted == RitualCasting({ elapsed: 0, required: 700 })),
      assert(advanceRitual(restarted, duration, true, 1, interval, finish) == RitualRejected),
    }
  }
}
