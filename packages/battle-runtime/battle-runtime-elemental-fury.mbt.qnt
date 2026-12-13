// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.class-cantrip-damage-modifier
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt unit-feature.class-cantrip-damage-modifier

module battleRuntimeElementalFuryMbt {
  import battleRuntimeWitnessProtocol.* from "./battle-runtime-witness-protocol"
  import attackOutcomeTriggerCore as AttackTrigger from "../shared-algebras/proofs/rule-core/attack-outcome-trigger-core"
  import unitFeatureClassCantripDamageModifierCore.* from "../shared-algebras/proofs/rule-core/unit-feature-class-cantrip-damage-modifier-core"

  // RAW anchors:
  // - .references/srd-5.2.1/classes.md:3610: Potent Spellcasting adds the
  //   Wisdom modifier to the damage you deal with any Druid cantrip.
  // - .references/srd-5.2.1/classes.md:3612: Primal Strike, once on each of
  //   your turns, a hit on a creature with an attack roll using a weapon or a
  //   Beast form's attack in Wild Shape can deal an extra 1d8 Cold, Fire,
  //   Lightning, or Thunder damage (choose when you hit).

  type WitnessHole = | WitnessProtocolHole

  type ElementalFuryScenarioOutcome =
    | Init
    | PrimalStrikeFireFormHit
    | PrimalStrikeDeclinedWeaponHit
    | PotentSpellcastingCantrip

  type ElementalFuryWitnessState = {
    qTargetHpLost: int,
    qRiderUsesThisTurn: int,
    qScenarioOutcome: ElementalFuryScenarioOutcome,
    protocol: WitnessProtocol[WitnessHole],
  }

  var qState: ElementalFuryWitnessState

  pure def scenarioOutcome: ElementalFuryScenarioOutcome = qState.qScenarioOutcome

  pure val creatureHitOnYourTurn: AttackTrigger::AttackOutcomeFacets = {
    ...AttackTrigger::unconstrainedFacets,
    target: AttackTrigger::OnlyAttackTarget(AttackTrigger::CreatureTarget),
    turn: AttackTrigger::OnlyAttackTurn(AttackTrigger::AttackersTurn),
  }

  // Primal Strike's trigger: a weapon hit or a Wild Shape form's attack hit on
  // a creature, on its owner's turn.
  pure val primalStrikeTrigger: AttackTrigger::AttackOutcomeTrigger = {
    on: AttackTrigger::AttackHit,
    anyOf: [
      {
        ...creatureHitOnYourTurn,
        attackSource: AttackTrigger::OnlyAttackSource(AttackTrigger::WeaponAttack),
      },
      {
        ...creatureHitOnYourTurn,
        attackSource: AttackTrigger::OnlyAttackSource(AttackTrigger::WildShapeFormAttack),
      },
    ],
  }

  // The Riding Horse form's Hooves hitting a creature on the Druid's turn.
  pure val formHoovesHit: AttackTrigger::AttackOutcomeFacts = {
    madeWith: AttackTrigger::MadeWithWildShapeFormAttack,
    attackRange: AttackTrigger::MeleeAttack,
    target: AttackTrigger::CreatureTarget,
    attackAbility: AttackTrigger::NamedAbilityAttack(AttackTrigger::StrengthAttack),
    turn: AttackTrigger::AttackersTurn,
    grantedBy: AttackTrigger::AttackActionGrant,
  }

  // Hooves (1d8 + 3) or a longsword (1d8 + 3) rolled as 2, on a target with
  // 10 Hit Points.
  pure val witnessedAttackDamage: int = 2 + 3
  // The Primal Strike die rolled as 4, when the trigger fires.
  pure val witnessedFormPrimalStrikeDamage: int =
    if (AttackTrigger::attackOutcomeTriggerFires(
      primalStrikeTrigger,
      AttackTrigger::AttackHit,
      formHoovesHit,
    )) 4 else 0
  // Poison Spray's 2d12 rolled as 5 + 5, cast with Wisdom 16.
  pure val witnessedCantripDamage: int =
    classCantripDamage({
      isCantrip: true,
      castThroughFeatureClass: true,
      abilityModifier: 3,
      rolledDamage: 10,
    })

  action recordProjection(
    targetHpLost: int,
    riderUsesThisTurn: int,
    lastResult: ElementalFuryScenarioOutcome,
  ): bool = all {
    qState' = {
      qTargetHpLost: targetHpLost,
      qRiderUsesThisTurn: riderUsesThisTurn,
      qScenarioOutcome: lastResult,
      protocol:
        if (lastResult == Init) witnessInit(WitnessProtocolHole)
        else witnessResolved(WitnessProtocolHole),
    },
  }

  action init = recordProjection(0, 0, Init)

  action doPrimalStrikeFireFormHit = all {
    scenarioOutcome == Init,
    recordProjection(
      witnessedAttackDamage + witnessedFormPrimalStrikeDamage,
      1,
      PrimalStrikeFireFormHit,
    ),
  }

  action doPrimalStrikeDeclinedWeaponHit = all {
    scenarioOutcome == Init,
    recordProjection(witnessedAttackDamage, 0, PrimalStrikeDeclinedWeaponHit),
  }

  action doPotentSpellcastingCantrip = all {
    scenarioOutcome == Init,
    recordProjection(witnessedCantripDamage, 0, PotentSpellcastingCantrip),
  }

  action step = any {
    doPrimalStrikeFireFormHit,
    doPrimalStrikeDeclinedWeaponHit,
    doPotentSpellcastingCantrip,
  }
}
