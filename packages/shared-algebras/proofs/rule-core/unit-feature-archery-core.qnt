// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.passive-ranged-attack-roll-bonus
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS BATTLE.DAMAGE.ATTACK_BRANCHES

module unitFeatureArcheryCore {
  import attackRollDamageDiceCore.* from "./attack-roll-damage-dice-core"
  import thrownWeaponAttack.* from "./thrown-weapon-attack"
  import unitFeatureAttackRiderCore.* from "./unit-feature-attack-rider-core"

  // SRD 5.2.1, feats.md: Archery; equipment.md: Thrown;
  // classes.md: Champion Improved Critical and Superior Critical.
  type ArcheryAttackRollFacts = {
    weaponCategory: WeaponCategory,
    criticalTier: AttackCriticalTier,
    baseAttackRollTotal: int,
    targetArmorClass: int,
    naturalD20: int,
  }

  type ArcheryAttackRollResolution =
    | InvalidArcheryAttackRoll
    | ArcheryAttackRollResolved({
      bonus: int,
      effectiveAttackRollTotal: int,
      outcome: AttackRollOutcome,
    })

  pure def resolveArcheryAttackRoll(facts: ArcheryAttackRollFacts): ArcheryAttackRollResolution = {
    val bonus = if (facts.weaponCategory == RangedWeaponCategory) 2 else 0
    val total = facts.baseAttackRollTotal + bonus
    val roll = { naturalD20: facts.naturalD20, total: total, armorClass: facts.targetArmorClass }
    val profile = { attackForm: ChampionWeaponAttack, tier: facts.criticalTier }
    match resolveProfiledAttackRoll(roll, profile) {
      | InvalidProfiledAttackRoll => InvalidArcheryAttackRoll
      | ProfiledAttackRollResolved(outcome) => ArcheryAttackRollResolved({
          bonus: bonus,
          effectiveAttackRollTotal: total,
          outcome: outcome,
        })
    }
  }
}
