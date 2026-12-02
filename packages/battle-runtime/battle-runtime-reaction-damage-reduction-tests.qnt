// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.light-extra-attack-damage-ability-modifier

module battleRuntimeReactionDamageReductionTests {
  import actionTurnProcedures as TurnRules from "../shared-algebras/proofs/rule-core/action-turn-procedures"
  import damageComponentAdjustments as DamageRules from "../shared-algebras/proofs/rule-core/damage-component-adjustments"
  import unitFeatureReactionReductionCore as ReactionReduction from "../shared-algebras/proofs/rule-core/unit-feature-reaction-reduction-core"
  import attackDamageComposition.* from "../shared-algebras/proofs/rule-core/attack-damage-composition"
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeAttackFacts.* from "./battle-runtime-attack-facts"
  import battleRuntimeBardicInspiration.* from "./battle-runtime-bardic-inspiration"
  import battleRuntimeMovement.* from "./battle-runtime-movement"
  import battleRuntimeWeaponAttacks.* from "./battle-runtime-weapon-attacks"


  run test_reaction_roll_or_damage_reductions = {
    all {
      assert(not(attackHits(cuttingWordsAttackRollTotal(12, 3), 10, 10, 20))),
      assert(not(abilityCheckSucceeds(cuttingWordsAbilityCheckTotal(15, 3), 14))),
      assert(uncannyDodgeDamage(9) == 4),
      assert(deflectAttacksDamage(8, 2, 3, 3) == 0),
    }
  }

  run test_deflect_attacks_zero_damage_redirect = {
    val damageType = DamageRules::SlashingDamage
    val facts = {
      incomingDamage: 8,
      hitDamageTypes: Set(damageType),
      realizedDamageTypes: Set(damageType),
      deflectRoll: 5,
      dexterityModifier: 0,
      monkLevel: 3,
    }
    val reduction = ReactionReduction::resolveDeflectAttacksReductionReaction(TurnRules::initialTurnProcedureState, facts)
    val partial = ReactionReduction::resolveDeflectAttacksReductionReaction(
      TurnRules::initialTurnProcedureState, { ...facts, incomingDamage: 9 }
    )
    val mixed = ReactionReduction::resolveDeflectAttacksReductionReaction(
      TurnRules::initialTurnProcedureState, { ...facts, realizedDamageTypes: Set(damageType, DamageRules::FireDamage) }
    )
    val meleeTarget = deflectAttacksRedirectTargetEligible(true, true, true, false, true)
    val rangedBehindTotalCover = deflectAttacksRedirectTargetEligible(true, false, false, true, true)
    val rolls = ReactionReduction::RolledRedirectDice({ first: 5, second: 5 })
    val failed = ReactionReduction::RedirectSaveFailed({
      typeDecision: ReactionReduction::NoRedirectTypeDecision, dice: rolls,
    })
    val mixedFailed = ReactionReduction::RedirectSaveFailed({
      typeDecision: ReactionReduction::NoRedirectTypeDecision, dice: ReactionReduction::AwaitingRedirectDice,
    })
    val fire = ReactionReduction::RedirectSaveFailed({
      typeDecision: ReactionReduction::ChosenRedirectType(DamageRules::FireDamage), dice: rolls,
    })
    val redirect = deflectAttacksRedirectProjection(reduction, 3, meleeTarget, failed, 0)
    val blocked = deflectAttacksRedirectProjection(partial, 3, meleeTarget, failed, 0)
    all {
      assert(reduction.reducedAmount == 0),
      assert(meleeTarget),
      assert(not(rangedBehindTotalCover)),
      assert(redirect == ReactionReduction::DeflectRedirectDamage({
        pool: { usesRemaining: 2, maximumUses: 3 },
        damageType: damageType,
        amount: 10,
      })),
      assert(blocked == ReactionReduction::DeflectRedirectRejected),
      assert(deflectAttacksRedirectProjection(mixed, 3, meleeTarget, mixedFailed, 0) ==
        ReactionReduction::DeflectRedirectNeedsType(Set(damageType, DamageRules::FireDamage))),
      assert(deflectAttacksRedirectProjection(mixed, 3, meleeTarget, fire, 0) ==
        ReactionReduction::DeflectRedirectDamage({
          pool: { usesRemaining: 2, maximumUses: 3 }, damageType: DamageRules::FireDamage, amount: 10,
        })),
      assert(deflectAttacksRedirectProjection(mixed, 3, meleeTarget, ReactionReduction::RedirectSaveSucceeded, 0) ==
        ReactionReduction::DeflectRedirectSaved({ usesRemaining: 2, maximumUses: 3 })),
    }
  }

  run test_off_hand_attack_host_accepts_damage_reduction = {
    val afterAttack = { ...initialState, lightWeaponAttackMade: true }
    val result = offHandAttackFighterWithDamageReduction(afterAttack, 15, 10, 6, 3)
    all {
      assert(result.bonusActionAvailable == false),
      assert(result.goblin.hp == 7),
    }
  }

  run test_off_hand_light_property_damage_omits_positive_modifier_and_keeps_negative = {
    val afterAttack = { ...initialState, lightWeaponAttackMade: true }
    val positive = offHandAttackFighterWithAbilityModifier(afterAttack, 15, 10, 4, 3)
    val negative = offHandAttackFighterWithAbilityModifier(afterAttack, 15, 10, 4, -1)
    val twoWeaponFighting = offHandAttackFighterWithDamageAbilityModifierFacts(
      afterAttack,
      15,
      10,
      4,
      3,
      LightExtraAttackNoExistingDamageAbilityModifier,
      true,
      ApplyLightExtraAttackDamageAbilityModifier
    )
    val twoWeaponFightingDeclined = offHandAttackFighterWithDamageAbilityModifierFacts(
      afterAttack,
      15,
      10,
      4,
      3,
      LightExtraAttackNoExistingDamageAbilityModifier,
      true,
      DeclineLightExtraAttackDamageAbilityModifier
    )
    val alreadyAdding = offHandAttackFighterWithDamageAbilityModifierFacts(
      afterAttack,
      15,
      10,
      4,
      3,
      LightExtraAttackExistingDamageAbilityModifier(2),
      true,
      DeclineLightExtraAttackDamageAbilityModifier
    )
    all {
      assert(positive.goblin.hp == 6),
      assert(negative.goblin.hp == 7),
      assert(twoWeaponFighting.goblin.hp == 3),
      assert(twoWeaponFightingDeclined.goblin.hp == 6),
      assert(alreadyAdding.goblin.hp == 4),
      assert(not(negative.bonusActionAvailable)),
    }
  }

  run test_opportunity_attack_host_accepts_hit_damage_reduction = {
    val result = resolveGoblinOpportunityAttackWithUncannyDodge(initialState, 20, 18, 6, true)
    all {
      assert(result.fighter.hp == 8),
      assert(result.fighter.movementSpent == 0),
    }
  }
}
