// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.SAVE_GATED_CONDITION_LIFECYCLE

module battleRuntimeSaveGatedDamageTarget {
  import battleRuntimeSaveGatedFacts.* from "./battle-runtime-save-gated-facts"
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeHitPoints.* from "./battle-runtime-hit-points"
  import battleRuntimeDamageTypeAdjustment.* from "./battle-runtime-damage-type-adjustment"

  pure def saveGatedTargetAfterDamageAmount(
    invocation: SaveGatedDamageInvocation,
    target: Combatant,
    damageAmount: int,
    concentrationSaveSucceeded: bool,
    damageSource: Actor,
  ): Combatant =
    if (damageAmount == 0)
      target
    else
      applyDamageFromSource(
        target,
        damageAfterAdjustments(
          damageAmount,
          saveGatedDamageType(invocation),
          Set(),
          Set(),
          Set()
        ),
        1,
        concentrationSaveSucceeded,
        OrdinaryDamage,
        damageSource,
      )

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
      concentrationSaveSucceeded,
      damageSource,
    )
}
