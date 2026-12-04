// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.weapon-damage-dice-roll-choice
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS BATTLE.DAMAGE.ATTACK_BRANCHES

module unitFeatureWeaponDamageDiceRollChoiceCore {
  import damageComponentAdjustments.* from "./damage-component-adjustments"
  import unitFeatureAttackRiderCore.* from "./unit-feature-attack-rider-core"

  // RAW anchors:
  // - feats.md: Savage Attacker and Great Weapon Fighting.
  // - playing-the-game.md: Damage Rolls, Critical Hits, and Damage Adjustments.

  type WeaponDamageRoundChoice = FirstWeaponDamageRound | SecondWeaponDamageRound

  type WeaponDamageDiceRoll =
    | OrdinaryWeaponDamageDice(List[AttackDamageDieFloorSelection])
    | ChosenWeaponDamageDice({
      first: List[AttackDamageDieFloorSelection],
      second: List[AttackDamageDieFloorSelection],
      choice: WeaponDamageRoundChoice,
    })

  type WeaponDamageDiceRollChoiceFacts = {
    eligibleWeaponHit: bool,
    criticalHit: bool,
    usedThisTurn: bool,
    greatWeaponFightingEligible: bool,
    weaponDamageDieSizes: List[int],
    weaponDamageDiceRoll: WeaponDamageDiceRoll,
    weaponDamageType: RuleDamageType,
    weaponDamageModifier: int,
    // Validated nonweapon dice totals and static damage, before target adjustments.
    retainedDamage: List[{ damageType: RuleDamageType, amount: int }],
    targetAdjustments: DamageAdjustmentFacts,
  }

  type WeaponDamageDiceRollChoiceResult =
    | InvalidWeaponDamageDiceRoll
    | ResolvedWeaponDamageDiceRoll({
      admitted: bool,
      usedThisTurn: bool,
      weaponDamageDiceRolledPerCandidate: int,
      selectedWeaponDamageDiceTotal: int,
      effectiveDamage: int,
    })

  pure def resolveWeaponDamageDiceRound(
    expectedDieSizes: List[int],
    rolledDice: List[AttackDamageDieFloorSelection],
    facts: WeaponDamageDiceRollChoiceFacts,
  ): AttackDamageDieFloorResult = {
    val matchesExpectedDice =
      if (rolledDice.length() != expectedDieSizes.length()) false
      else rolledDice.indices().forall(index =>
        rolledDice[index].original.dieSize == expectedDieSizes[index]
      )
    if (matchesExpectedDice)
      resolveAttackDamageDieFloor({
        hitWithQualifyingAttack: facts.greatWeaponFightingEligible,
        damageDice: rolledDice,
        damageModifier: facts.weaponDamageModifier,
      })
    else
      InvalidAttackDamageDice
  }

  pure def resolveWeaponDamageDiceRollChoice(
    facts: WeaponDamageDiceRollChoiceFacts,
  ): WeaponDamageDiceRollChoiceResult = {
    val expectedDieSizes = if (facts.criticalHit)
      facts.weaponDamageDieSizes.concat(facts.weaponDamageDieSizes)
      else facts.weaponDamageDieSizes
    val admitted = match facts.weaponDamageDiceRoll {
      | OrdinaryWeaponDamageDice(_) => false
      | ChosenWeaponDamageDice(_) => facts.eligibleWeaponHit and not(facts.usedThisTurn)
    }
    val selected = match facts.weaponDamageDiceRoll {
      | OrdinaryWeaponDamageDice(dice) => resolveWeaponDamageDiceRound(expectedDieSizes, dice, facts)
      | ChosenWeaponDamageDice(candidates) => {
          val first = resolveWeaponDamageDiceRound(expectedDieSizes, candidates.first, facts)
          val second = resolveWeaponDamageDiceRound(expectedDieSizes, candidates.second, facts)
          if (not(admitted) or first == InvalidAttackDamageDice or second == InvalidAttackDamageDice)
            InvalidAttackDamageDice
          else if (candidates.choice == FirstWeaponDamageRound)
            first
          else
            second
        }
    }
    match selected {
      | InvalidAttackDamageDice => InvalidWeaponDamageDiceRoll
      | ResolvedAttackDamageDieFloor(round) => {
          val weaponDamage = addDamageAmountForType(emptyDamageByType, facts.weaponDamageType, round.effectiveDamage)
          val damageByType = facts.retainedDamage.foldl(weaponDamage, (totals, entry) =>
            addDamageAmountForType(totals, entry.damageType, entry.amount)
          )
          ResolvedWeaponDamageDiceRoll({
            admitted: admitted,
            usedThisTurn: facts.usedThisTurn or admitted,
            weaponDamageDiceRolledPerCandidate: expectedDieSizes.length(),
            selectedWeaponDamageDiceTotal: round.selectedAttackDamageDiceTotal,
            effectiveDamage: totalDamageAfterTargetAdjustments(damageByType, facts.targetAdjustments),
          })
        }
    }
  }
}
