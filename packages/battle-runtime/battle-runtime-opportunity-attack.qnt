// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.REACTION.OFFER_DECLINE_RESUME BATTLE.PROTOCOL.INTERRUPT_STACK_RESUME_REPLAY

module battleRuntimeOpportunityAttack {
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeAttackFacts.* from "./battle-runtime-attack-facts"
  import battleRuntimeArmorClass.* from "./battle-runtime-armor-class"
  import battleRuntimeHitPoints.* from "./battle-runtime-hit-points"
  import battleRuntimeActorCombatants.* from "./battle-runtime-actor-combatants"
  import battleRuntimeConcentration.* from "./battle-runtime-concentration"
  import battleRuntimeDamageTypeAdjustment.* from "./battle-runtime-damage-type-adjustment"
  import battleRuntimeFighterRageResistances.* from "./battle-runtime-fighter-rage-resistances"
  import battleRuntimeMirrorImage.* from "./battle-runtime-mirror-image"
  import battleRuntimeTargetActionEffectEarlyEnd.* from "./battle-runtime-target-action-effect-early-end"

  pure def opportunityAttackDamageModifier(attacker: Actor): int =
    match attacker {
      | Fighter => 3
      | Goblin => 2
    }

  pure def opportunityAttackDefenderResistances(
    state: BattleState,
    defender: Actor,
  ): Set[DamageType] =
    match defender {
      | Fighter => fighterRageResistances(state)
      | Goblin => Set()
    }

  pure def resolveOpportunityAttack(
    state: BattleState,
    attacker: Actor,
    defender: Actor,
    attackTotal: int,
    naturalD20: int,
    damageRoll: int,
    concentrationSaveSucceeded: bool,
  ): BattleState =
    resolveOpportunityAttackWithDispositionAndMirrorImageDuplicateRoll(
      state,
      attacker,
      defender,
      attackTotal,
      naturalD20,
      damageRoll,
      concentrationSaveSucceeded,
      OrdinaryDamage,
      0,
      false,
    )

  pure def resolveOpportunityAttackWithDispositionAndMirrorImageDuplicateRoll(
    state: BattleState,
    attackerActor: Actor,
    defenderActor: Actor,
    attackTotal: int,
    naturalD20: int,
    damageRoll: int,
    concentrationSaveSucceeded: bool,
    damageDisposition: DamageDisposition,
    mirrorImageDuplicateHighestRoll: int,
    attackerHasBlindsightOrTruesight: bool,
  ): BattleState = {
    val attacker = combatantForActor(state, attackerActor)
    // The attack roll ends the attacker's Sanctuary, a miss included.
    val rolled = battleStateAfterTargetActionEarlyEndForActor(state, attackerActor)
    val defender = combatantForActor(rolled, defenderActor)
    if (attackerActor == defenderActor or attacker.hp == 0)
      state
    else if (not(attackHits(attackTotal, naturalD20, combatantArmorClass(defender), 20)))
      rolled
    else if (
      mirrorImageRedirectsAttackRollHit(
        attacker.activeEffects,
        defender.activeEffects,
        attackerHasBlindsightOrTruesight,
        mirrorImageDuplicateHighestRoll,
      )
    )
      stateWithActorCombatant(rolled, defenderActor, combatantAfterMirrorImageAttackRollHit(
        attacker.activeEffects,
        defender,
        attackerHasBlindsightOrTruesight,
        mirrorImageDuplicateHighestRoll,
      ))
    else {
      val adjustedDamage = damageAfterAdjustments(
        damageRoll + opportunityAttackDamageModifier(attackerActor),
        Slashing,
        opportunityAttackDefenderResistances(rolled, defenderActor),
        Set(),
        Set(),
      )
      stateWithActorDamage(
        rolled,
        defenderActor,
        applyDamageFromSource(
          defender,
          adjustedDamage,
          if (attackHitIsCriticalAgainstTarget(
            attackTotal,
            naturalD20,
            combatantArmorClass(defender),
            20,
            defender,
            5,
          )) 2 else 1,
          concentrationSaveSucceeded,
          damageDisposition,
          attackerActor,
        ),
      )
    }
  }

  pure def resolveGoblinOpportunityAttackWithDisposition(
    state: BattleState,
    attackTotal: int,
    naturalD20: int,
    damageRoll: int,
    concentrationSaveSucceeded: bool,
    damageDisposition: DamageDisposition,
  ): BattleState =
    resolveGoblinOpportunityAttackWithDispositionAndMirrorImageDuplicateRoll(
      state,
      attackTotal,
      naturalD20,
      damageRoll,
      concentrationSaveSucceeded,
      damageDisposition,
      0,
      false,
    )

  pure def resolveGoblinOpportunityAttackWithDispositionAndMirrorImageDuplicateRoll(
    state: BattleState,
    attackTotal: int,
    naturalD20: int,
    damageRoll: int,
    concentrationSaveSucceeded: bool,
    damageDisposition: DamageDisposition,
    mirrorImageDuplicateHighestRoll: int,
    attackerHasBlindsightOrTruesight: bool,
  ): BattleState =
    resolveOpportunityAttackWithDispositionAndMirrorImageDuplicateRoll(
      state,
      Goblin,
      Fighter,
      attackTotal,
      naturalD20,
      damageRoll,
      concentrationSaveSucceeded,
      damageDisposition,
      mirrorImageDuplicateHighestRoll,
      attackerHasBlindsightOrTruesight,
    )
}
