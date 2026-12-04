// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.SAVE_GATED_CONDITION_LIFECYCLE

module battleRuntimeSaveGatedDamageTarget {
  import battleRuntimeSaveGatedFacts.* from "./battle-runtime-save-gated-facts"
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeHitPoints.* from "./battle-runtime-hit-points"
  import battleRuntimeDamageTypeAdjustment.* from "./battle-runtime-damage-type-adjustment"
  import damageComponentAdjustments as Damage from "../shared-algebras/proofs/rule-core/damage-component-adjustments"

  pure def saveGatedTargetAfterDamageAmount(
    invocation: SaveGatedDamageInvocation,
    target: Combatant,
    damageAmount: int,
    adjustments: Damage::DamageAdjustmentFacts,
    concentrationSaveSucceeded: bool,
    damageSource: Actor,
  ): Combatant = {
    val adjustedDamage = Damage::damageAmountAfterTargetAdjustments(
      damageAmount,
      ruleDamageType(saveGatedDamageType(invocation)),
      adjustments,
    )
    if (adjustedDamage == 0)
      target
    else
      applyDamageFromSource(
        target,
        adjustedDamage,
        1,
        concentrationSaveSucceeded,
        OrdinaryDamage,
        damageSource,
      )
  }

  pure def saveGatedDamageTarget(
    invocation: SaveGatedDamageInvocation,
    target: Combatant,
    savingThrowSucceeded: bool,
    damageRoll: int,
    concentrationSaveSucceeded: bool,
    damageSource: Actor,
  ): Combatant =
    saveGatedTargetAfterDamageAmount(
      invocation,
      target,
      saveGatedDamageAmount(invocation, damageRoll, savingThrowSucceeded),
      Damage::noDamageAdjustmentFacts,
      concentrationSaveSucceeded,
      damageSource,
    )
}
