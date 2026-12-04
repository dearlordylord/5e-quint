// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.attack-damage-die-floor unit-feature.attack-damage-rider unit-feature.attack-roll-miss-to-hit-replacement unit-feature.weapon-critical-range-19
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS BATTLE.DAMAGE.ATTACK_BRANCHES

module unitFeatureAttackRiderCore {
  import hitPointDamage.* from "./hit-point-damage"
  import attackRollDamageDiceCore.* from "./attack-roll-damage-dice-core"
  import attackDamageComposition.* from "./attack-damage-composition"
  import damageComponentAdjustments.* from "./damage-component-adjustments"

  // RAW anchors:
  // - classes.md: Sneak Attack.
  // - classes.md: Champion Improved Critical.
  // - feats.md: Great Weapon Fighting and Boon of Combat Prowess.
  // - playing-the-game.md: Attack Rolls, Damage Rolls, and Critical Hits.
  // - UBIQUITOUS_LANGUAGE.md: Attack Roll, Critical Hit, Advantage, and
  //   Disadvantage.

  type ChampionCriticalAttackForm =
    | ChampionWeaponAttack
    | ChampionUnarmedStrikeAttack

  // classes.md: Champion Superior Critical.
  type AttackCriticalTier = StandardCriticalTier | ImprovedCriticalTier | SuperiorCriticalTier

  type AttackCriticalThresholdProfile = {
    attackForm: ChampionCriticalAttackForm,
    tier: AttackCriticalTier,
  }

  type WeaponProcedureKind =
    | FinesseWeapon
    | RangedWeapon
    | OtherWeapon

  type SneakAttackFacts = {
    hitWithAttackRoll: bool,
    weaponKind: WeaponProcedureKind,
    hasAdvantage: bool,
    hasDisadvantage: bool,
    allyWithinFiveFeet: bool,
    allyIncapacitated: bool,
    usedThisTurn: bool,
    rogueLevel: int,
    weaponDamageType: RuleDamageType,
  }

  type SneakAttackResult = {
    admitted: bool,
    usedThisTurn: bool,
    damageDice: int,
    damageType: RuleDamageType,
  }

  type OriginalAttackDamageDie = {
    dieSize: int,
    face: int,
  }

  type AttackDamageDieFloorChoice = KeepOriginalDamageDie | TreatLowDamageDieAsThree

  type AttackDamageDieFloorSelection = {
    original: OriginalAttackDamageDie,
    choice: AttackDamageDieFloorChoice,
  }

  type AttackDamageDieFloorFacts = {
    hitWithQualifyingAttack: bool,
    damageDice: List[AttackDamageDieFloorSelection],
    damageModifier: int,
  }

  type AttackDamageDieFloorResult =
    | InvalidAttackDamageDice
    | ResolvedAttackDamageDieFloor({
      admitted: bool,
      selectedAttackDamageDiceTotal: int,
      effectiveDamage: int,
    })

  type AttackRollMissToHitReplacementFacts = {
    naturalD20: int,
    total: int,
    armorClass: int,
    usedSinceTurnStart: bool,
    choosesFeature: bool,
  }

  type AttackRollMissToHitReplacementResult = {
    admitted: bool,
    usedSinceTurnStart: bool,
    ordinaryHits: bool,
    effectiveHits: bool,
    critical: bool,
  }

  pure def attackDamageDieFloorMinimum: int = 3

  pure def attackDamageDieResultWithFloor(dieResult: int): int =
    if (dieResult == 1 or dieResult == 2)
      attackDamageDieFloorMinimum
    else dieResult

  pure def legalOriginalAttackDamageDie(die: OriginalAttackDamageDie): bool =
    die.dieSize > 0 and die.face >= 1 and die.face <= die.dieSize

  pure def legalAttackDamageDieFloorFacts(facts: AttackDamageDieFloorFacts): bool =
    facts.damageDice.length() > 0 and
    facts.damageDice.foldl(true, (legal, die) =>
      legal and legalOriginalAttackDamageDie(die.original) and
      (die.choice == KeepOriginalDamageDie or die.original.face <= 2)
    )

  pure def resolveAttackDamageDieFloor(
    facts: AttackDamageDieFloorFacts,
  ): AttackDamageDieFloorResult =
    if (not(legalAttackDamageDieFloorFacts(facts)))
      InvalidAttackDamageDice
    else {
      val selectedTotal = facts.damageDice.foldl(0, (total, die) =>
        total + (
          if (facts.hitWithQualifyingAttack and die.choice == TreatLowDamageDieAsThree)
            attackDamageDieResultWithFloor(die.original.face)
          else die.original.face
        )
      )
      val admitted = facts.hitWithQualifyingAttack and
        facts.damageDice.foldl(false, (selected, die) => selected or die.choice == TreatLowDamageDieAsThree)
      ResolvedAttackDamageDieFloor({
        admitted: admitted,
        selectedAttackDamageDiceTotal: selectedTotal,
        effectiveDamage: nonnegative(selectedTotal + facts.damageModifier),
      })
    }

  pure def resolveAttackRollMissToHitReplacement(
    facts: AttackRollMissToHitReplacementFacts
  ): AttackRollMissToHitReplacementResult = {
    val ordinaryOutcome = resolveAttackRoll({
      naturalD20: facts.naturalD20,
      total: facts.total,
      armorClass: facts.armorClass,
      criticalThreshold: 20,
    })
    val admitted = all {
      legalAttackRollProcedureFacts({
        naturalD20: facts.naturalD20,
        total: facts.total,
        armorClass: facts.armorClass,
        criticalThreshold: 20,
      }),
      not(attackRollOutcomeHits(ordinaryOutcome)),
      not(facts.usedSinceTurnStart),
      facts.choosesFeature,
    }
    {
      admitted: admitted,
      usedSinceTurnStart: facts.usedSinceTurnStart or admitted,
      ordinaryHits: attackRollOutcomeHits(ordinaryOutcome),
      effectiveHits: attackRollOutcomeHits(ordinaryOutcome) or admitted,
      critical: attackRollOutcomeIsCriticalHit(ordinaryOutcome),
    }
  }

  pure def attackCriticalThreshold(profile: AttackCriticalThresholdProfile): int =
    match profile.tier {
      | StandardCriticalTier => 20
      | ImprovedCriticalTier => 19
      | SuperiorCriticalTier => 18
    }

  type ProfiledAttackRollResolution =
    | InvalidProfiledAttackRoll
    | ProfiledAttackRollResolved(AttackRollOutcome)

  pure def resolveProfiledAttackRoll(
    roll: { naturalD20: int, total: int, armorClass: int },
    profile: AttackCriticalThresholdProfile,
  ): ProfiledAttackRollResolution = {
    val facts = {
      naturalD20: roll.naturalD20,
      total: roll.total,
      armorClass: roll.armorClass,
      criticalThreshold: attackCriticalThreshold(profile),
    }
    if (legalAttackRollProcedureShape(facts))
      ProfiledAttackRollResolved(resolveAttackRoll(facts))
    else
      InvalidProfiledAttackRoll
  }

  pure def sneakAttackDiceForRogueLevel(rogueLevel: int): int =
    if (rogueLevel >= 19) 10
    else if (rogueLevel >= 17) 9
    else if (rogueLevel >= 15) 8
    else if (rogueLevel >= 13) 7
    else if (rogueLevel >= 11) 6
    else if (rogueLevel >= 9) 5
    else if (rogueLevel >= 7) 4
    else if (rogueLevel >= 5) 3
    else if (rogueLevel >= 3) 2
    else if (rogueLevel >= 1) 1
    else 0

  pure def sneakAttackWeaponEligible(kind: WeaponProcedureKind): bool =
    kind == FinesseWeapon or kind == RangedWeapon

  pure def rollHasEffectiveAdvantage(hasAdvantage: bool, hasDisadvantage: bool): bool =
    hasAdvantage and not(hasDisadvantage)

  pure def sneakAttackEligibilityBranch(facts: SneakAttackFacts): bool =
    rollHasEffectiveAdvantage(facts.hasAdvantage, facts.hasDisadvantage)
      or (facts.allyWithinFiveFeet and not(facts.allyIncapacitated) and not(facts.hasDisadvantage))

  pure def resolveSneakAttack(facts: SneakAttackFacts): SneakAttackResult = {
    val admitted = all {
      facts.hitWithAttackRoll,
      sneakAttackWeaponEligible(facts.weaponKind),
      sneakAttackEligibilityBranch(facts),
      not(facts.usedThisTurn),
      sneakAttackDiceForRogueLevel(facts.rogueLevel) > 0,
    }
    {
      admitted: admitted,
      usedThisTurn: facts.usedThisTurn or admitted,
      damageDice: if (admitted) sneakAttackDiceForRogueLevel(facts.rogueLevel) else 0,
      damageType: facts.weaponDamageType,
    }
  }
}
