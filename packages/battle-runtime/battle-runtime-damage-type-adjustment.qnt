// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.DAMAGE.TYPE_CHOICE_AND_REDUCTION
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-damage-reduction unit-feature.passive-damage-resistance

module battleRuntimeDamageTypeAdjustment {
  import damageComponentAdjustments.* from "../shared-algebras/proofs/rule-core/damage-component-adjustments"
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeHitPoints.* from "./battle-runtime-hit-points"

  pure def damageAfterAdjustments(
    damage: int,
    damageType: DamageType,
    resistances: Set[DamageType],
    vulnerabilities: Set[DamageType],
    immunities: Set[DamageType],
  ): int =
    damageAmountAfterTargetAdjustments(
      damage,
      ruleDamageType(damageType),
      damageAdjustmentFacts(resistances, vulnerabilities, immunities),
    )

  pure def ruleDamageType(damageType: DamageType): RuleDamageType =
    match damageType {
      | Acid => AcidDamage
      | Bludgeoning => BludgeoningDamage
      | Poison => PoisonDamage
      | Force => ForceDamage
      | Cold => ColdDamage
      | Slashing => SlashingDamage
      | Piercing => PiercingDamage
      | Radiant => RadiantDamage
      | Necrotic => NecroticDamage
      | Lightning => LightningDamage
      | Psychic => PsychicDamage
      | Fire => FireDamage
      | Thunder => ThunderDamage
    }

  pure def damageTypeFromRuleDamageType(damageType: RuleDamageType): DamageType =
    match damageType {
      | AcidDamage => Acid
      | BludgeoningDamage => Bludgeoning
      | ColdDamage => Cold
      | FireDamage => Fire
      | ForceDamage => Force
      | LightningDamage => Lightning
      | NecroticDamage => Necrotic
      | PiercingDamage => Piercing
      | PoisonDamage => Poison
      | PsychicDamage => Psychic
      | RadiantDamage => Radiant
      | SlashingDamage => Slashing
      | ThunderDamage => Thunder
    }

  pure def damageAdjustmentFacts(
    resistances: Set[DamageType],
    vulnerabilities: Set[DamageType],
    immunities: Set[DamageType]
  ): DamageAdjustmentFacts = {
    immunities: immunities.map(ruleDamageType),
    resistances: resistances.map(ruleDamageType),
    vulnerabilities: vulnerabilities.map(ruleDamageType),
  }

  pure def sameTypeDamageAfterAdjustments(
    damageParts: List[int],
    damageType: DamageType,
    resistances: Set[DamageType],
    vulnerabilities: Set[DamageType],
    immunities: Set[DamageType],
  ): int =
    damageAfterAdjustments(
      damageParts.foldl(0, (total, damage) => total + damage),
      damageType,
      resistances,
      vulnerabilities,
      immunities,
    )

  /// A creature benefits from Resistance once per turn, whichever casting gave
  /// it (.references/srd-5.2.1/spells.md:4632).
  pure def resistanceDamageReductionAvailable(effects: Set[ActiveEffect], damageType: DamageType): bool = and {
    effects.exists(effect => match effect {
      | ResistanceDamageReduction(data) => data.damageType == damageType
      | _ => false
    }),
    effects.forall(effect => match effect {
      | ResistanceDamageReduction(data) => not(data.usedThisTurn)
      | _ => true
    }),
  }

  pure def damageAfterResistanceSpellReduction(damage: int, damageType: DamageType, effects: Set[ActiveEffect], reductionRoll: int): int =
    if (
      damage > 0 and
        resistanceDamageReductionAvailable(effects, damageType)
    )
      if (damage - reductionRoll < 0) 0 else damage - reductionRoll
    else
      damage

  pure def activeEffectsAfterResistanceSpellReduction(effects: Set[ActiveEffect], damageType: DamageType): Set[ActiveEffect] =
    if (resistanceDamageReductionAvailable(effects, damageType))
      effects.map(effect => match effect {
        | ResistanceDamageReduction(data) =>
            if (data.damageType == damageType)
              ResistanceDamageReduction({ ...data, usedThisTurn: true })
            else
              effect
        | _ => effect
      })
    else
      effects

  pure def applyResistanceSpellReductionToFighter(
    state: BattleState,
    damageType: DamageType,
    damage: int,
    reductionRoll: int,
  ): BattleState = {
    val reducedDamage = damageAfterResistanceSpellReduction(
      damage,
      damageType,
      state.fighter.activeEffects,
      reductionRoll,
    )
    val updatedEffects = activeEffectsAfterResistanceSpellReduction(
      state.fighter.activeEffects,
      damageType,
    )
    {
      ...state,
      fighter: applyDamage(
        { ...state.fighter, activeEffects: updatedEffects },
        reducedDamage,
        1,
        true,
      ),
    }
  }
}
