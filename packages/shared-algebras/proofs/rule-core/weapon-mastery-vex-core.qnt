// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.weapon-mastery-vex
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.WEAPON_MASTERY_VEX
// RAW: .references/srd-5.2.1/equipment.md, Vex.
// The caller supplies settled damage to the hit creature and the canonical
// deadline. These operations project and update Vex marks in the effect owner.
module weaponMasteryVexCore {
  import attackOutcomeTriggerCore.* from "./attack-outcome-trigger-core"

  type VexMark[a] = { source: a, target: a, expiresAtRound: int }

  pure val vexDamageTrigger: AttackOutcomeTrigger = {
    on: AttackDamageDealt,
    anyOf: [{
      ...unconstrainedFacets,
      attackSource: OnlyAttackSource(WeaponAttack),
      target: OnlyAttackTarget(CreatureTarget),
      weaponMastery: OnlyWeaponMastery(UsableWeaponMastery),
    }],
  }

  pure def vexDamageQualifies(
    facts: AttackOutcomeFacts,
    selectedWeaponUsesVex: bool,
    hitCreatureWithWeapon: bool,
    damageToHitCreature: int,
  ): bool = all {
    selectedWeaponUsesVex,
    hitCreatureWithWeapon,
    damageToHitCreature > 0,
    attackOutcomeTriggerFires(vexDamageTrigger, AttackDamageDealt, facts),
  }

  pure def vexMarkMatches(mark: VexMark[a], attacker: a, target: a): bool =
    mark.source == attacker and mark.target == target

  pure def vexGrantsAdvantage(marks: Set[VexMark[a]], attacker: a, target: a): bool =
    marks.exists(mark => vexMarkMatches(mark, attacker, target))

  // Invoke only on the accepted creature Attack Roll, before hit resolution
  // or damage settlement. The same transition applies to weapon and spell rolls.
  pure def vexMarksAfterAcceptedCreatureAttackRoll(
    marks: Set[VexMark[a]],
    attacker: a,
    target: a,
  ): Set[VexMark[a]] =
    marks.filter(mark => not(vexMarkMatches(mark, attacker, target)))

  pure def vexMarksAfterWeaponDamage(
    marks: Set[VexMark[a]],
    facts: AttackOutcomeFacts,
    selectedWeaponUsesVex: bool,
    hitCreatureWithWeapon: bool,
    damageToHitCreature: int,
    mark: VexMark[a],
  ): Set[VexMark[a]] =
    if (vexDamageQualifies(facts, selectedWeaponUsesVex, hitCreatureWithWeapon, damageToHitCreature))
      marks.filter(existing => not(vexMarkMatches(existing, mark.source, mark.target))).union(Set(mark))
    else
      marks
}
