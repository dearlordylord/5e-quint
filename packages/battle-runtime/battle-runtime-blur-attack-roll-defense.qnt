// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.BLUR_ATTACK_ROLL_DEFENSE_LIFECYCLE
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-blur-attack-roll-defense
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-blur-attack-roll-defense
//
// Focused semantic core for Blur's attack-roll defense lifecycle.
// RAW anchors:
// - .references/srd-5.2.1/spells.md#Blur: self spell,
//   Concentration up to 1 minute, attack-roll Disadvantage against the caster,
//   and Blindsight/Truesight bypass.
// - .references/srd-5.2.1/playing-the-game.md#Advantage/Disadvantage:
//   Advantage and Disadvantage cancel to a normal d20 roll.
// - .references/srd-5.2.1/rules-glossary.md#Concentration: losing
//   Concentration ends Concentration effects.
// - UBIQUITOUS_LANGUAGE.md: Attack Roll, Advantage, Disadvantage,
//   Concentration, Blindsight, and Truesight.

module battleRuntimeBlurAttackRollDefense {
  import battleRuntimePerceptionGatedAttackRollDefense.* from "./battle-runtime-perception-gated-attack-roll-defense"
  import battleRuntimeModel.* from "./battle-runtime-model"
  import observerSight as Sight from "../shared-algebras/proofs/rule-core/observer-sight"
  import battleRuntimeConcentration.* from "./battle-runtime-concentration"
  import battleRuntimeSpellAttackRollAndVisibilityFacts.* from "./battle-runtime-spell-attack-roll-and-visibility-facts"

  pure val blurAttackRollDefenseEffect: ActiveEffect = Blurred

  pure def activeEffectsWithBlurAttackRollDefense(effects: Set[ActiveEffect]): Set[ActiveEffect] =
    effects.union(Set(blurAttackRollDefenseEffect))

  pure def activeEffectsContainBlurAttackRollDefense(effects: Set[ActiveEffect]): bool =
    effects.contains(blurAttackRollDefenseEffect)

  // Blur's own question: does the attacker perceive the caster with Blindsight
  // or Truesight? Seeing the caster another way doesn't help.
  pure def attackerImmuneToBlur(attackerSight: Sight::ObserverSightFacts): bool =
    match Sight::observerSightBy(attackerSight, Set("blindsight", "truesight")) {
      | Sees(_) => true
      | DoesNotSee => false
      | NeedsSpatialFacts => false
    }

  pure def blurAttackRollDefenseAttackRollMode(
    attackerEffects: Set[ActiveEffect],
    targetEffects: Set[ActiveEffect],
    attackerCanSeeTargetBySight: bool,
    attackerSight: Sight::ObserverSightFacts,
  ): SpellAttackRollMode = {
    val immune = attackerImmuneToBlur(attackerSight)
    match perceptionGatedAttackRollMode(
      activeEffectsGrantAttackRollAdvantage(targetEffects, attackerCanSeeTargetBySight or immune),
      activeEffectsGrantAttackRollDisadvantage(attackerEffects),
      activeEffectsContainBlurAttackRollDefense(targetEffects),
      immune,
    ) {
      | PerceptionGatedAdvantageAttackRoll => AdvantageSpellAttackRoll
      | PerceptionGatedDisadvantageAttackRoll => DisadvantageSpellAttackRoll
      | PerceptionGatedNormalAttackRoll => NormalSpellAttackRoll
    }
  }

  pure def combatantWithBlurAttackRollDefenseApplied(caster: Combatant): Combatant = {
    val concentrationBase = breakConcentration(caster)
    {
      ...concentrationBase,
      concentrating: true,
      activeEffects: activeEffectsWithBlurAttackRollDefense(concentrationBase.activeEffects),
    }
  }

  pure def combatantWithBlurAttackRollDefenseConcentrationBroken(caster: Combatant): Combatant =
    breakConcentration(caster)
}
