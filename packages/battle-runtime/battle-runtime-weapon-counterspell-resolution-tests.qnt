// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.reaction-counterspell

module battleRuntimeWeaponCounterspellResolutionTests {
  import damageComponentAdjustments as DamageComponents from "../shared-algebras/proofs/rule-core/damage-component-adjustments"
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeReactionWindow.* from "./battle-runtime-reaction-window"
  import battleRuntimeSpellCastResources.* from "./battle-runtime-spell-cast-resources"
  import battleRuntimeWeaponCounterspellResolution.* from "./battle-runtime-weapon-counterspell-resolution"

  run test_counterspell_successful_save_resumes_true_strike_weapon_attack = {
    val radiantResistance = {
      ...DamageComponents::noDamageAdjustmentFacts,
      resistances: Set(DamageComponents::RadiantDamage),
    }
    val awaiting = openReactionWindow(initialState, {
      request: SpellCastCounterspellReactionRequest({
        counterspell: {
          triggeringCaster: Fighter,
          triggeringCastingResource: CounterspellMagicAction,
          triggeringSpellUsesSlot: false,
          triggeringCasterConSaveSucceeded: true,
          counterspellSpellCastReaction: CounterspellSpellCastNoNestedReactionAttempt,
        },
        continuation: CounterspellResumesTrueStrikeWeaponAttack,
      }),
    })
    val resolved = resolveWeaponCounterspellReactionOffer(awaiting, radiantResistance)
    all {
      assert(resolved.interruptStack == []),
      assert(not(resolved.goblin.reactionAvailable)),
      assert(not(battleActorHasSpellSlotUse(resolved, Fighter))),
      assert(battleActorHasCommittedSpellSlotUse(resolved, Goblin)),
      assert(not(resolved.actionAvailable)),
      assert(resolved.goblin.hp == 4),
    }
  }

  run test_declining_weapon_counterspell_resumes_true_strike_into_shield_window = {
    val awaiting = openReactionWindow(initialState, {
      request: SpellCastCounterspellReactionRequest({
        counterspell: {
          triggeringCaster: Fighter,
          triggeringCastingResource: CounterspellMagicAction,
          triggeringSpellUsesSlot: false,
          triggeringCasterConSaveSucceeded: true,
          counterspellSpellCastReaction: CounterspellSpellCastNoNestedReactionAttempt,
        },
        continuation: CounterspellResumesTrueStrikeWeaponAttack,
      }),
    })
    val resumed = declineWeaponCounterspellReactionOfferAndResume(awaiting, DamageComponents::noDamageAdjustmentFacts)
    all {
      assert(resumed.interruptStack == [PendingReaction({
        request: AttackHitShieldReactionRequest(ShieldResumesTrueStrikeWeaponAttack),
      })]),
      assert(resumed.goblin.reactionAvailable),
      assert(not(battleActorHasSpellSlotUse(resumed, Goblin))),
      assert(not(battleActorHasSpellSlotUse(resumed, Fighter))),
      assert(resumed.goblin.hp == 10),
      assert(resumed.actionAvailable),
    }
  }
}
