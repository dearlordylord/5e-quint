// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.DAMAGE_SAVE_OR_ATTACK_PROCEDURE

// SRD 5.2.1, spells.md: Casting Time, Components, Targets, Fire Bolt, and Poison Spray.
// The caller supplies Spell Access, V/S availability, the table's target
// geometry, and the settled Attack Roll for this instantaneous creature cast.
module rangedCreatureCantripCastCore {
  import attackDamageComposition.* from "./attack-damage-composition"
  import attackRollDamageDiceCore.* from "./attack-roll-damage-dice-core"
  import coverDefenseCore.* from "./cover-defense-core"
  import damageComponentAdjustments.* from "./damage-component-adjustments"
  import hitPointDamage.* from "./hit-point-damage"
  import spellAttackDamageProjectionCore.* from "./spell-attack-damage-projection-core"
  import spellInvocationResourceCore.* from "./spell-invocation-resource-core"
  import zeroHitPointLifecycle.* from "./zero-hit-point-lifecycle"

  type RangedCreatureCantripProfile = PoisonSprayCreatureCantrip | FireBoltCreatureCantrip

  pure def rangedCreatureCantripSpellFacts(profile: RangedCreatureCantripProfile): {
    attackProfile: SpellAttackDamageProfile,
    rangeFeet: int,
    damageDieSize: int,
  } =
    match profile {
      | PoisonSprayCreatureCantrip =>
          { attackProfile: PoisonSpraySpellAttackProfile, rangeFeet: 30, damageDieSize: 12 }
      | FireBoltCreatureCantrip =>
          { attackProfile: FireBoltSpellAttackProfile, rangeFeet: 120, damageDieSize: 10 }
    }

  type RangedCreatureCantripCastFacts[t] = {
    hasSpellAccess: bool,
    canProvideVerbalAndSomaticComponents: bool,
    characterLevel: int,
    target: t,
    distanceFeet: int,
    cover: CoverDegree,
    targetArmorClass: int,
    targetVitals: CreatureVitals,
    targetParalyzed: bool,
    targetDeathSavingThrows: DeathSavingThrowLifecycle,
    targetAdjustments: DamageAdjustmentFacts,
    naturalD20: int,
    attackTotal: int,
    damageDice: List[int],
  }

  type RangedCreatureCantripCastResult[t] =
    | RejectedRangedCreatureCantripCast
    | ResolvedRangedCreatureCantripCast({
      spellcasting: SpellcastingProcedureState,
      target: t,
      attackOutcome: AttackRollOutcome,
      targetVitals: CreatureVitals,
      targetDeathSavingThrows: DeathSavingThrowLifecycle,
    })

  pure def rangedCreatureCantripBaseDamageDice(characterLevel: int): int =
    if (characterLevel >= 17) 4
    else if (characterLevel >= 11) 3
    else if (characterLevel >= 5) 2
    else 1

  pure def resolveRangedCreatureCantripCast(
    spellcasting: SpellcastingProcedureState,
    profile: RangedCreatureCantripProfile,
    facts: RangedCreatureCantripCastFacts[t],
  ): RangedCreatureCantripCastResult[t] = {
    val spell = rangedCreatureCantripSpellFacts(profile)
    val targetInRange = legalAttackTargetFact(RangedAttack, resolveAttackRangeFacts(RangedAttack, {
      capability: SingleRangedRangeCapability({ rangeFeet: spell.rangeFeet }),
      distanceFeet: facts.distanceFeet,
    }))
    val invocationFacts = {
      invocationAction: ActionTimeSpellInvocation,
      hasSpellAccess: facts.hasSpellAccess,
      slotSpend: SpellInvocationWithoutSlot,
      selectedSlotLevel: 0,
      targetCount: 1,
      targetCardinality: SpellInvocationBoundedTargets({
        minimumTargetCount: 1,
        maximumTargetCount: 1,
      }),
      targetsAreValid: targetInRange and coverAllowsDirectTargeting(facts.cover),
    }
    val invocation = resolveSpellInvocationResource(spellcasting, invocationFacts)
    val attackRoll = {
      naturalD20: facts.naturalD20,
      total: facts.attackTotal,
      armorClass: armorClassBehindCover(facts.targetArmorClass, facts.cover),
      criticalThreshold: 20,
    }
    val attackOutcome = resolveAttackRollAgainstTarget(attackRoll, {
      paralyzed: facts.targetParalyzed,
      unconscious: facts.targetVitals.unconscious,
      distanceFeet: facts.distanceFeet,
    })
    val hit = attackRollOutcomeHits(attackOutcome)
    val criticalHit = attackRollOutcomeIsCriticalHit(attackOutcome)
    val legalDamageRoll = if (hit)
      damageDiceCountMatchesCritical(
        rangedCreatureCantripBaseDamageDice(facts.characterLevel),
        facts.damageDice.length(),
        criticalHit,
      ) and facts.damageDice.foldl(true, (legal, face) => legal and face >= 1 and face <= spell.damageDieSize)
      else facts.damageDice.length() == 0
    if (
      facts.characterLevel < 1 or not(facts.canProvideVerbalAndSomaticComponents) or
      not(legalAttackRollProcedureFacts(attackRoll)) or
      not(attackTargetCanTakeDamage(facts.targetVitals, facts.targetDeathSavingThrows)) or
      not(spellInvocationResourceCanAffectTargets(invocation, invocationFacts)) or
      not(legalDamageRoll)
    ) RejectedRangedCreatureCantripCast
    else {
      val targetAfterCast = if (hit) {
        val settled = resolveAttackDamage(facts.targetVitals, facts.targetDeathSavingThrows, {
          attackKind: RangedAttack,
          damageType: spellAttackDamageProfileDamageType(spell.attackProfile),
          rolledDamage: facts.damageDice.foldl(0, (total, face) => total + face),
          damageModifier: 0,
          targetAdjustments: facts.targetAdjustments,
          disposition: OrdinaryAttackDamage,
        }, criticalHit)
        { vitals: settled.vitals, deathSavingThrows: settled.deathSavingThrows }
      } else {
        { vitals: facts.targetVitals, deathSavingThrows: facts.targetDeathSavingThrows }
      }
      ResolvedRangedCreatureCantripCast({
        spellcasting: invocation.state,
        target: facts.target,
        attackOutcome: attackOutcome,
        targetVitals: targetAfterCast.vitals,
        targetDeathSavingThrows: targetAfterCast.deathSavingThrows,
      })
    }
  }
}
