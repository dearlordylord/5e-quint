// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.reaction-hellish-rebuke

module battleRuntimeHellishRebukeTests {
  import battleRuntimeHitPoints.* from "./battle-runtime-hit-points"
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeSpellAccessCasting as SpellAccess from "./battle-runtime-spell-access-casting"
  import battleRuntimeSpellCastResources.* from "./battle-runtime-spell-cast-resources"
  import battleRuntimeHellishRebukeReaction.* from "./battle-runtime-hellish-rebuke-reaction"
  import battleRuntimeReactionWindow.* from "./battle-runtime-reaction-window"
  import battleRuntimeTurnAdvancement.* from "./battle-runtime-turn-advancement"
  import d20TestRollMode.* from "../shared-algebras/proofs/rule-core/d20-test-roll-mode"

  pure def slot(slotLevel: int): SpellAccess::SpellAccessPayment =
    SpellAccess::OrdinarySlotPayment({ slotLevel: slotLevel })

  pure def rolledHellishRebukeSave(mode: D20TestRollMode, succeeded: bool): HellishRebukeSaveOutcome =
    RolledHellishRebukeSave({
      otherSources: { advantage: false, disadvantage: false },
      mode: mode,
      succeeded: succeeded,
    })

  pure val ordinaryFailedSave: HellishRebukeSavingThrow = {
    hasDangerSense: false,
    hasEvasion: false,
    outcome: rolledHellishRebukeSave(NormalD20TestRoll, false),
  }
  pure val ordinarySuccessfulSave: HellishRebukeSavingThrow = {
    ...ordinaryFailedSave,
    outcome: rolledHellishRebukeSave(NormalD20TestRoll, true),
  }

  run test_hellish_rebuke_after_damage_reaction_opens_srd_window_with_continuation_facts = {
    val awaiting = openHellishRebukeAfterDamageReactionWindow(
      initialState,
      Goblin,
      Fighter,
      HellishRebukeDamageFromVisibleCreatureWithin60Feet,
      true,
      slot(1),
    )
    all {
      assert(awaiting.interruptStack.length() == 1),
      assert(pendingReactionFrame(awaiting.interruptStack[0]) == HasPendingReactionFrame({
        request: AfterDamageHellishRebukeReactionRequest({
          damaged: Fighter,
          castLevel: 1,
          expendsSpellSlot: true,
        }),
      })),
    }
  }

  run test_hellish_rebuke_after_damage_reaction_requires_srd_trigger_and_availability_facts = {
    val noReaction = {
      ...initialState,
      fighter: { ...initialState.fighter, reactionAvailable: false },
    }
    val noSlot = commitActorSpellSlotUse(initialState, Fighter)
    val goblinTurnSpentSlot = commitActorSpellSlotUse(endTurn(initialState), Goblin)
    val offTurnWindow = openHellishRebukeAfterDamageReactionWindow(
      goblinTurnSpentSlot,
      Goblin,
      Fighter,
      HellishRebukeDamageFromVisibleCreatureWithin60Feet,
      true,
      slot(1),
    )
    // The Goblin is a Stat Block creature, so 0 Hit Points is its death.
    val deadGoblin = { ...initialState, goblin: { ...initialState.goblin, hp: 0 } }
    val available = {
      hellishRebukeAvailable: true,
      reactionAvailable: true,
      paymentAvailable: true,
    }
    all {
      assert(hellishRebukeAfterDamageReactionEligible(HellishRebukeDamageFromVisibleCreatureWithin60Feet, true, available)),
      assert(not(hellishRebukeAfterDamageReactionEligible(HellishRebukeDamageFromVisibleCreatureWithin60Feet, false, available))),
      assert(not(hellishRebukeAfterDamageReactionEligible(HellishRebukeNoDamageTaken, true, available))),
      assert(not(hellishRebukeAfterDamageReactionEligible(HellishRebukeDamageNotFromCreature, true, available))),
      assert(not(hellishRebukeAfterDamageReactionEligible(HellishRebukeDamagerNotVisible, true, available))),
      assert(not(hellishRebukeAfterDamageReactionEligible(HellishRebukeDamagerOutside60Feet, true, available))),
      assert(not(hellishRebukeAfterDamageReactionEligible(HellishRebukeDamageFromVisibleCreatureWithin60Feet, true, { ...available, hellishRebukeAvailable: false }))),
      assert(not(hellishRebukeAfterDamageReactionEligible(HellishRebukeDamageFromVisibleCreatureWithin60Feet, true, { ...available, reactionAvailable: false }))),
      assert(not(hellishRebukeAfterDamageReactionEligible(HellishRebukeDamageFromVisibleCreatureWithin60Feet, true, { ...available, paymentAvailable: false }))),
      assert(openHellishRebukeAfterDamageReactionWindow(initialState, Goblin, Fighter, HellishRebukeNoDamageTaken, true, slot(1)) == initialState),
      assert(openHellishRebukeAfterDamageReactionWindow(noReaction, Goblin, Fighter, HellishRebukeDamageFromVisibleCreatureWithin60Feet, true, slot(1)) == noReaction),
      assert(openHellishRebukeAfterDamageReactionWindow(noSlot, Goblin, Fighter, HellishRebukeDamageFromVisibleCreatureWithin60Feet, true, slot(1)) == noSlot),
      assert(openHellishRebukeAfterDamageReactionWindow(initialState, Goblin, Fighter, HellishRebukeDamageFromVisibleCreatureWithin60Feet, false, slot(1)) == initialState),
      assert(openHellishRebukeAfterDamageReactionWindow(initialState, Fighter, Fighter, HellishRebukeDamageFromVisibleCreatureWithin60Feet, true, slot(1)) == initialState),
      assert(openHellishRebukeAfterDamageReactionWindow(initialState, Goblin, Fighter, HellishRebukeDamageFromVisibleCreatureWithin60Feet, true, slot(0)) == initialState),
      assert(combatantIsDead(deadGoblin.goblin)),
      assert(openHellishRebukeAfterDamageReactionWindow(deadGoblin, Goblin, Fighter, HellishRebukeDamageFromVisibleCreatureWithin60Feet, true, slot(1)) == deadGoblin),
      assert(offTurnWindow.interruptStack.length() == 1),
    }
  }

  run test_hellish_rebuke_after_damage_reaction_resolves_save_damage_and_spend = {
    val failedWindow = openHellishRebukeAfterDamageReactionWindow(
      initialState,
      Goblin,
      Fighter,
      HellishRebukeDamageFromVisibleCreatureWithin60Feet,
      true,
      slot(2),
    )
    val failedSave = resolveHellishRebukeReactionOffer(
      failedWindow,
      Fighter,
      ordinaryFailedSave,
      3,
      true,
    )
    val successfulWindow = openHellishRebukeAfterDamageReactionWindow(
      initialState,
      Goblin,
      Fighter,
      HellishRebukeDamageFromVisibleCreatureWithin60Feet,
      true,
      slot(2),
    )
    val successfulSave = resolveHellishRebukeReactionOffer(
      successfulWindow,
      Fighter,
      ordinarySuccessfulSave,
      5,
      true,
    )
    val goblinTurnSpentSlot = commitActorSpellSlotUse(endTurn(initialState), Goblin)
    val offTurnWindow = openHellishRebukeAfterDamageReactionWindow(
      goblinTurnSpentSlot,
      Goblin,
      Fighter,
      HellishRebukeDamageFromVisibleCreatureWithin60Feet,
      true,
      slot(2),
    )
    val offTurnResolved = resolveHellishRebukeReactionOffer(
      offTurnWindow,
      Fighter,
      ordinaryFailedSave,
      3,
      true,
    )
    all {
      assert(hellishRebukeDamageDice(1) == 2),
      assert(hellishRebukeDamageDice(2) == 3),
      assert(failedSave.goblin.hp == 7),
      assert(failedSave.fighter.reactionAvailable == false),
      assert(battleActorHasCommittedSpellSlotUse(failedSave, Fighter)),
      assert(successfulSave.goblin.hp == 8),
      assert(successfulSave.fighter.reactionAvailable == false),
      assert(battleActorHasCommittedSpellSlotUse(successfulSave, Fighter)),
      assert(battleActorHasCommittedSpellSlotUse(offTurnResolved, Goblin)),
      assert(battleActorHasCommittedSpellSlotUse(offTurnResolved, Fighter)),
      assert(failedSave.interruptStack == []),
      assert(successfulSave.interruptStack == []),
      assert(offTurnResolved.interruptStack == []),
    }
  }

  run test_hellish_rebuke_composes_danger_sense_and_evasion = {
    val awaiting = openHellishRebukeAfterDamageReactionWindow(
      initialState,
      Goblin,
      Fighter,
      HellishRebukeDamageFromVisibleCreatureWithin60Feet,
      true,
      slot(1),
    )
    val incapacitatedTarget = {
      ...awaiting,
      goblin: { ...awaiting.goblin, incapacitated: true },
    }
    val bothFeatures = {
      hasDangerSense: true,
      hasEvasion: true,
      outcome: rolledHellishRebukeSave(AdvantageD20TestRoll, true),
    }
    val dangerSenseOnly = { ...bothFeatures, hasEvasion: false }
    val evasionOnly = { ...ordinaryFailedSave, hasEvasion: true }
    val suppressedFeatures = { ...ordinaryFailedSave, hasDangerSense: true, hasEvasion: true }
    val evaded = resolveHellishRebukeReactionOffer(awaiting, Fighter, bothFeatures, 5, true)
    val advantageHalf = resolveHellishRebukeReactionOffer(awaiting, Fighter, dangerSenseOnly, 5, true)
    val failedEvasion = resolveHellishRebukeReactionOffer(awaiting, Fighter, evasionOnly, 5, true)
    val suppressedFailure = resolveHellishRebukeReactionOffer(incapacitatedTarget, Fighter, suppressedFeatures, 5, true)
    val suppressedSuccess = resolveHellishRebukeReactionOffer(
      incapacitatedTarget,
      Fighter,
      { ...suppressedFeatures, outcome: ordinarySuccessfulSave.outcome },
      5,
      true,
    )
    all {
      assert(evaded.goblin == awaiting.goblin),
      assert(advantageHalf.goblin.hp == 8),
      assert(failedEvasion.goblin.hp == 8),
      assert(suppressedFailure.goblin.hp == 5),
      assert(suppressedSuccess.goblin.hp == 8),
      assert(resolveHellishRebukeReactionOffer(incapacitatedTarget, Fighter, bothFeatures, 5, true) == incapacitatedTarget),
      assert(resolveHellishRebukeReactionOffer(awaiting, Fighter, suppressedFeatures, 5, true) == awaiting),
      assert(evaded.interruptStack == []),
      assert(not(evaded.fighter.reactionAvailable)),
      assert(battleActorHasCommittedSpellSlotUse(evaded, Fighter)),
      assert(not(battleActorHasCommittedSpellSlotUse(evaded, Goblin))),
      assert(resolveHellishRebukeReactionOffer(evaded, Fighter, bothFeatures, 5, true) == evaded),
    }
  }

  run test_hellish_rebuke_accepts_automatic_failure_and_cancels_opposing_roll_sources = {
    val awaiting = openHellishRebukeAfterDamageReactionWindow(
      initialState,
      Goblin,
      Fighter,
      HellishRebukeDamageFromVisibleCreatureWithin60Feet,
      true,
      slot(1),
    )
    val cancellingSources: HellishRebukeSavingThrow = {
      hasDangerSense: true,
      hasEvasion: false,
      outcome: RolledHellishRebukeSave({
        otherSources: { advantage: false, disadvantage: true },
        mode: NormalD20TestRoll,
        succeeded: true,
      }),
    }
    val unconsciousTarget = {
      ...awaiting,
      goblin: { ...awaiting.goblin, unconscious: true },
    }
    val automaticFailure = {
      hasDangerSense: true,
      hasEvasion: true,
      outcome: AutomaticHellishRebukeSaveFailure,
    }
    all {
      assert(resolveHellishRebukeReactionOffer(awaiting, Fighter, cancellingSources, 5, true).goblin.hp == 8),
      assert(resolveHellishRebukeReactionOffer(unconsciousTarget, Fighter, ordinarySuccessfulSave, 5, true) == unconsciousTarget),
      assert(resolveHellishRebukeReactionOffer(unconsciousTarget, Fighter, automaticFailure, 5, true).goblin.hp == 5),
    }
  }

  run test_hellish_rebuke_after_damage_reaction_uses_specific_typed_owner = {
    // After-damage spell Reactions use their specific typed owner; there is no
    // generic no-op Reaction procedure that can consume an unrelated reactor.
    val awaiting = openHellishRebukeAfterDamageReactionWindow(
      initialState,
      Goblin,
      Fighter,
      HellishRebukeDamageFromVisibleCreatureWithin60Feet,
      true,
      slot(1),
    )
    val resolved = resolveHellishRebukeReactionOffer(
      awaiting,
      Fighter,
      ordinaryFailedSave,
      3,
      true,
    )
    all {
      assert(resolved.interruptStack == []),
      assert(not(resolved.fighter.reactionAvailable)),
      assert(battleActorHasCommittedSpellSlotUse(resolved, Fighter)),
      assert(resolved.goblin.hp == 7),
    }
  }

  // character-origins.md, "Fiendish Legacy": "You can cast it once without a spell
  // slot". spells.md, "One Spell with a Spell Slot per Turn": "On a turn, you can
  // expend only one spell slot to cast a spell."
  run test_hellish_rebuke_free_cast_neither_needs_nor_uses_a_spell_slot = {
    val free = SpellAccess::FreeLongRestPayment
    val slotSpent = commitActorSpellSlotUse(initialState, Fighter)
    val resolved = Set(initialState, slotSpent).map(state => {
      val awaiting = openHellishRebukeAfterDamageReactionWindow(
        state,
        Goblin,
        Fighter,
        HellishRebukeDamageFromVisibleCreatureWithin60Feet,
        true,
        free,
      )
      {
        before: state,
        awaiting: awaiting,
        after: resolveHellishRebukeReactionOffer(awaiting, Fighter, ordinaryFailedSave, 3, true),
      }
    })
    val noReaction = {
      ...initialState,
      fighter: { ...initialState.fighter, reactionAvailable: false },
    }
    all {
      assert(hellishRebukeContinuation(Fighter, free) == { damaged: Fighter, castLevel: 1, expendsSpellSlot: false }),
      assert(resolved.forall(cast => all {
        cast.awaiting.interruptStack.length() == 1,
        cast.after.interruptStack == [],
        cast.after.goblin.hp == 7,
        not(cast.after.fighter.reactionAvailable),
        cast.after.spellSlotUsesThisTurn == cast.before.spellSlotUsesThisTurn,
        battleActorHasCastLevelOnePlusSpellThisTurn(cast.after, Fighter),
      })),
      assert(openHellishRebukeAfterDamageReactionWindow(noReaction, Goblin, Fighter, HellishRebukeDamageFromVisibleCreatureWithin60Feet, true, free) == noReaction),
      assert(openHellishRebukeAfterDamageReactionWindow(initialState, Goblin, Fighter, HellishRebukeDamageFromVisibleCreatureWithin60Feet, false, free) == initialState),
      assert(resolveHellishRebukeAfterDamage(noReaction, hellishRebukeContinuation(Fighter, free), ordinaryFailedSave, 3, true) == HellishRebukeRejected),
      // A level 1 spell isn't a cantrip.
      assert(openHellishRebukeAfterDamageReactionWindow(initialState, Goblin, Fighter, HellishRebukeDamageFromVisibleCreatureWithin60Feet, true, SpellAccess::NoSlotPayment) == initialState),
    }
  }

  run test_hellish_rebuke_decline_closes_frame_without_spending_reaction_slot_or_damage = {
    val awaiting = openHellishRebukeAfterDamageReactionWindow(
      initialState,
      Goblin,
      Fighter,
      HellishRebukeDamageFromVisibleCreatureWithin60Feet,
      true,
      slot(1),
    )
    val declined = declineHellishRebukeReactionOffer(awaiting, Fighter)
    all {
      assert(awaiting.interruptStack.length() == 1),
      assert(declined.interruptStack == []),
      assert(declined.fighter == initialState.fighter),
      assert(declined.goblin == initialState.goblin),
      assert(not(battleActorHasCommittedSpellSlotUse(declined, Fighter))),
    }
  }

  run test_hellish_rebuke_rejects_incapacitated_or_terminal_reactor = {
    val incapacitated = {
      ...initialState,
      fighter: { ...initialState.fighter, incapacitated: true },
    }
    val terminal = {
      ...initialState,
      fighter: {
        ...initialState.fighter,
        hp: 0,
        deathFailures: 3,
      },
    }
    val awaiting = openHellishRebukeAfterDamageReactionWindow(
      initialState,
      Goblin,
      Fighter,
      HellishRebukeDamageFromVisibleCreatureWithin60Feet,
      true,
      slot(1),
    )
    val incapacitatedAwaiting = {
      ...awaiting,
      fighter: { ...awaiting.fighter, incapacitated: true },
    }
    val terminalAwaiting = {
      ...awaiting,
      fighter: {
        ...awaiting.fighter,
        hp: 0,
        deathFailures: 3,
      },
    }
    all {
      assert(openHellishRebukeAfterDamageReactionWindow(incapacitated, Goblin, Fighter, HellishRebukeDamageFromVisibleCreatureWithin60Feet, true, slot(1)) == incapacitated),
      assert(openHellishRebukeAfterDamageReactionWindow(terminal, Goblin, Fighter, HellishRebukeDamageFromVisibleCreatureWithin60Feet, true, slot(1)) == terminal),
      assert(resolveHellishRebukeReactionOffer(incapacitatedAwaiting, Fighter, ordinaryFailedSave, 3, true) == incapacitatedAwaiting),
      assert(resolveHellishRebukeReactionOffer(terminalAwaiting, Fighter, ordinaryFailedSave, 3, true) == terminalAwaiting),
    }
  }

  run test_hellish_rebuke_after_damage_reaction_rejects_unavailable_or_invalid_slot = {
    val noReaction = {
      ...initialState,
      fighter: { ...initialState.fighter, reactionAvailable: false },
    }
    val noSlot = commitActorSpellSlotUse(initialState, Fighter)
    val continuation = hellishRebukeContinuation(Fighter, slot(1))
    all {
      assert(resolveHellishRebukeAfterDamage(noReaction, continuation, ordinaryFailedSave, 3, true) == HellishRebukeRejected),
      assert(resolveHellishRebukeAfterDamage(noSlot, continuation, ordinaryFailedSave, 3, true) == HellishRebukeRejected),
      assert(resolveHellishRebukeAfterDamage(initialState, hellishRebukeContinuation(Fighter, slot(0)), ordinaryFailedSave, 3, true) == HellishRebukeRejected),
    }
  }

}
