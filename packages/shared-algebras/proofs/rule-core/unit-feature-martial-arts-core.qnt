// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.martial-arts-attack-projection
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS BATTLE.DAMAGE.ATTACK_BRANCHES

module unitFeatureMartialArtsCore {
  import actionTurnProcedures.* from "./action-turn-procedures"

  // RAW anchors:
  // - classes.md: Martial Arts, Monk Features table, and Monk weapons.
  // - rules-glossary.md: Unarmed Strike Damage, Grapple, and Shove.
  // - playing-the-game.md: Attack Rolls, Damage Rolls, and Bonus Actions.
  // - UBIQUITOUS_LANGUAGE.md: Unarmed Strike, Grapple, and Shove.

  type MartialArtsAttackForm =
    | MartialArtsUnarmedStrike
    | MartialArtsMonkWeapon
    | MartialArtsOtherWeapon

  type MartialArtsEligibilityFacts = {
    unarmored: bool,
    wieldingShield: bool,
    attackForm: MartialArtsAttackForm,
  }

  type MartialArtsDamageChoice = KeepOrdinaryDamage | UseMartialArtsDie
  type MartialArtsAbilityChoice = RetainStrength | UseDexterousAttacks

  type MartialArtsAttackSelection = {
    damage: MartialArtsDamageChoice,
    ability: MartialArtsAbilityChoice,
  }

  type MartialArtsAttackProjectionFacts = {
    eligibility: MartialArtsEligibilityFacts,
    // The caller qualifies the whole wielded loadout, including empty hands.
    unarmedOrWieldingOnlyMonkWeapons: bool,
    selection: MartialArtsAttackSelection,
    monkLevel: int,
    strengthModifier: int,
    dexterityModifier: int,
    normalDamageDice: int,
    normalDamageDieSize: int,
    proficiencyBonus: int,
  }

  type MartialArtsAttackProjectionResult =
    | RejectedMartialArtsAttackSelection
    | ResolvedMartialArtsAttackProjection({
      eligible: bool,
      attackAbilityModifier: int,
      damageAbilityModifier: int,
      damageDice: int,
      damageDieSize: int,
      unarmedStrikeSaveDc: int,
    })

  type MartialArtsBonusUnarmedStrikeResult = {
    turn: TurnProcedureState,
    admitted: bool,
  }

  pure def martialArtsAttackEligible(facts: MartialArtsEligibilityFacts): bool =
    facts.unarmored and
    not(facts.wieldingShield) and
    (
      facts.attackForm == MartialArtsUnarmedStrike or
      facts.attackForm == MartialArtsMonkWeapon
    )

  pure def martialArtsDieSizeAtMonkLevel(monkLevel: int): int =
    if (monkLevel >= 17) 12
    else if (monkLevel >= 11) 10
    else if (monkLevel >= 5) 8
    else 6

  pure def resolveMartialArtsAttackProjection(
    facts: MartialArtsAttackProjectionFacts
  ): MartialArtsAttackProjectionResult = {
    val eligible = facts.monkLevel >= 1 and facts.unarmedOrWieldingOnlyMonkWeapons
      and martialArtsAttackEligible(facts.eligibility)
    val usesMartialArtsDie = facts.selection.damage == UseMartialArtsDie
    val usesDexterousAttacks = facts.selection.ability == UseDexterousAttacks
    if (not(eligible) and (usesMartialArtsDie or usesDexterousAttacks))
      RejectedMartialArtsAttackSelection
    else {
      val modifier = if (usesDexterousAttacks) facts.dexterityModifier else facts.strengthModifier
      ResolvedMartialArtsAttackProjection({
        eligible: eligible,
        attackAbilityModifier: modifier,
        damageAbilityModifier: modifier,
        damageDice: if (usesMartialArtsDie) 1 else facts.normalDamageDice,
        damageDieSize: if (usesMartialArtsDie) martialArtsDieSizeAtMonkLevel(facts.monkLevel) else facts.normalDamageDieSize,
        unarmedStrikeSaveDc: 8 + modifier + facts.proficiencyBonus,
      })
    }
  }

  pure def resolveMartialArtsBonusUnarmedStrike(
    turn: TurnProcedureState,
    facts: MartialArtsEligibilityFacts
  ): MartialArtsBonusUnarmedStrikeResult = {
    val admitted = turn.bonusActionAvailable and martialArtsAttackEligible(facts)
    {
      turn: if (admitted) spendActionCost(turn, BonusActionCost).turn else turn,
      admitted: admitted,
    }
  }
}
