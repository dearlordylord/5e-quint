// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.CALL_LIGHTNING_STRIKES
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-call-lightning-strikes
// RAW trace: SRD 5.2.1 spells.md#Call Lightning: the caster places a 60-foot-
// radius, 10-foot-tall Cylinder storm cloud at a point it can see within 120
// feet, then chooses a point it can see under the cloud; each creature within 5 feet of the point makes a
// Dexterity saving throw, taking 3d10 Lightning damage on a failure or half
// as much on a success. Until the spell ends, the caster can take a Magic
// action to call lightning that way again. Using a higher-level slot adds
// 1d10 per slot level above 3. rules-glossary.md#Concentration ends the
// spell. Elemental Affinity (A95): one damage roll of the casting, whichever
// bolt's, may take the caster's modifier, added before a save halves it.

module battleRuntimeCallLightning {
  import battleRuntimeGrantedAreaSaveDamage.* from "./battle-runtime-granted-area-save-damage"

  // The storm the casting leaves on its caster: its slot level, whether the
  // caster still concentrates on it, and whether one of its bolts took the
  // casting's spell damage roll modifier.
  type CallLightningStorm = {
    slotLevel: int,
    concentrating: bool,
    modifierUsed: bool,
  }

  // A bolt's outcome: the damage each affected creature takes, the storm
  // after it, and the Spell Slots it spent.
  type CallLightningBolt = {
    failedSaveDamage: int,
    successfulSaveDamage: int,
    storm: CallLightningStorm,
    spellSlotsSpent: int,
  }

  pure def callLightningDamageDice(slotLevel: int): int =
    grantedAreaSaveDamageDice(slotLevel, 3, 3)

  pure def callLightningDamageRollAccepted(damageRoll: int, slotLevel: int): bool =
    grantedAreaSaveDamageRollAccepted(damageRoll, callLightningDamageDice(slotLevel), 10)

  pure def callLightningCast(slotLevel: int): CallLightningStorm =
    { slotLevel: slotLevel, concentrating: true, modifierUsed: false }

  // The cast needs the caster to see the cloud's point and its first bolt's
  // point. Whether it sees a point is the shared sight decision
  // (observer-sight.qnt, A106).
  pure def callLightningCastAccepted(cloudPointSeen: bool, boltPointSeen: bool): bool =
    cloudPointSeen and boltPointSeen

  // A later bolt needs the storm (the caster's Concentration) and the
  // caster's Magic action.
  pure def callLightningBoltAvailable(storm: CallLightningStorm, actionAvailable: bool): bool =
    storm.concentrating and actionAvailable

  // A later bolt falls "in that way again": on a point the caster sees.
  pure def callLightningLaterBoltAccepted(
    storm: CallLightningStorm,
    actionAvailable: bool,
    boltPointSeen: bool,
  ): bool =
    callLightningBoltAvailable(storm, actionAvailable) and boltPointSeen

  // A bolt's damage: the modifier joins the roll when chosen and the casting
  // hasn't spent it, before a successful save halves the total.
  pure def callLightningBolt(
    storm: CallLightningStorm,
    damageRoll: int,
    abilityModifier: int,
    chooseModifier: bool,
    spellSlotsSpent: int,
  ): CallLightningBolt = {
    val addsModifier = chooseModifier and not(storm.modifierUsed)
    val total = damageRoll + (if (addsModifier) abilityModifier else 0)
    {
      failedSaveDamage: grantedAreaDamageAfterSave(total, false),
      successfulSaveDamage: grantedAreaDamageAfterSave(total, true),
      storm: { ...storm, modifierUsed: storm.modifierUsed or addsModifier },
      spellSlotsSpent: spellSlotsSpent,
    }
  }

  // The cast's bolt spends the casting's slot; a later bolt spends none.
  pure def callLightningCastBolt(
    slotLevel: int,
    damageRoll: int,
    abilityModifier: int,
    chooseModifier: bool,
  ): CallLightningBolt =
    callLightningBolt(callLightningCast(slotLevel), damageRoll, abilityModifier, chooseModifier, 1)

  pure def callLightningLaterBolt(
    storm: CallLightningStorm,
    damageRoll: int,
    abilityModifier: int,
    chooseModifier: bool,
  ): CallLightningBolt =
    callLightningBolt(storm, damageRoll, abilityModifier, chooseModifier, 0)

  pure def callLightningConcentrationEnds(storm: CallLightningStorm): CallLightningStorm =
    { ...storm, concentrating: false }
}
