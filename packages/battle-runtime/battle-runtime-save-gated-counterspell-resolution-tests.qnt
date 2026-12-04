// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.reaction-counterspell

module battleRuntimeSaveGatedCounterspellResolutionTests {
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeReactionWindow.* from "./battle-runtime-reaction-window"
  import battleRuntimeSpellCastResources.* from "./battle-runtime-spell-cast-resources"
  import battleRuntimeSaveGatedCounterspellResolution.* from "./battle-runtime-save-gated-counterspell-resolution"

  run test_counterspell_successful_save_resumes_ice_knife = {
    val awaiting = openReactionWindow(initialState, {
      request: SpellCastCounterspellReactionRequest({
        counterspell: {
          triggeringCaster: Fighter,
          triggeringCastingResource: CounterspellMagicAction,
          triggeringSpellUsesSlot: true,
          triggeringCasterConSaveSucceeded: true,
          counterspellSpellCastReaction: CounterspellSpellCastNoNestedReactionAttempt,
        },
        continuation: CounterspellResumesIceKnife,
      }),
    })
    val resolved = resolveSaveGatedCounterspellReactionOffer(awaiting)
    all {
      assert(resolved.interruptStack == []),
      assert(not(resolved.goblin.reactionAvailable)),
      assert(battleActorHasCommittedSpellSlotUse(resolved, Fighter)),
      assert(battleActorHasCommittedSpellSlotUse(resolved, Goblin)),
      assert(not(resolved.actionAvailable)),
    }
  }

  run test_declined_counterspell_resumes_ice_knife_into_shield_window = {
    val awaiting = openReactionWindow(initialState, {
      request: SpellCastCounterspellReactionRequest({
        counterspell: {
          triggeringCaster: Fighter,
          triggeringCastingResource: CounterspellMagicAction,
          triggeringSpellUsesSlot: true,
          triggeringCasterConSaveSucceeded: false,
          counterspellSpellCastReaction: CounterspellSpellCastNoNestedReactionAttempt,
        },
        continuation: CounterspellResumesIceKnife,
      }),
    })
    val resumed = declineSaveGatedCounterspellReactionOfferAndResume(awaiting)
    all {
      assert(battleActorHasCommittedSpellSlotUse(resumed, Fighter)),
      assert(not(battleActorHasSpellSlotUse(resumed, Goblin))),
      assert(resumed.interruptStack == [PendingReaction({
        request: AttackHitShieldReactionRequest(ShieldResumesIceKnife),
      })]),
      assert(resumed.actionAvailable),
      assert(resumed.goblin.reactionAvailable),
    }
  }
  run test_declined_counterspell_resumes_acid_splash_without_slot_or_reaction_spend = {
    val awaiting = openReactionWindow(initialState, {
      request: SpellCastCounterspellReactionRequest({
        counterspell: {
          triggeringCaster: Fighter,
          triggeringCastingResource: CounterspellMagicAction,
          triggeringSpellUsesSlot: false,
          triggeringCasterConSaveSucceeded: false,
          counterspellSpellCastReaction: CounterspellSpellCastNoNestedReactionAttempt,
        },
        continuation: CounterspellResumesSaveGateDamage,
      }),
    })
    val resumed = declineSaveGatedCounterspellReactionOfferAndResume(awaiting)
    all {
      assert(resumed.interruptStack == []),
      assert(not(resumed.actionAvailable)),
      assert(resumed.fighter.hp == awaiting.fighter.hp),
      assert(resumed.goblin.hp == awaiting.goblin.hp - 4),
      assert(resumed.goblin.reactionAvailable),
      assert(not(battleActorHasCommittedSpellSlotUse(resumed, Fighter))),
      assert(not(battleActorHasCommittedSpellSlotUse(resumed, Goblin))),
    }
  }
}
