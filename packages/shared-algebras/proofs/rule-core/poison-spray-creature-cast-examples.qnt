// -*- mode: Bluespec; -*-

module poisonSprayCreatureCastExamples {
  import actionTurnProcedures.* from "./action-turn-procedures"
  import attackDamageComposition.* from "./attack-damage-composition"
  import attackRollDamageDiceCore.* from "./attack-roll-damage-dice-core"
  import coverDefenseCore.* from "./cover-defense-core"
  import damageComponentAdjustments.* from "./damage-component-adjustments"
  import hitPointDamage.* from "./hit-point-damage"
  import poisonSprayCreatureCastCore.* from "./poison-spray-creature-cast-core"
  import spellInvocationResourceCore.* from "./spell-invocation-resource-core"
  import unitFeatureActionCountCore.* from "./unit-feature-action-count-core"
  import zeroHitPointLifecycle.* from "./zero-hit-point-lifecycle"

  pure val castAtRangeLimit: PoisonSprayCreatureCastFacts[str] = {
    hasSpellAccess: true,
    canProvideVerbalAndSomaticComponents: true,
    characterLevel: 1,
    target: "opponent",
    distanceFeet: 30,
    cover: NoCover,
    targetArmorClass: 12,
    targetVitals: {
      kind: MonsterCreature,
      hitPoints: 60,
      hitPointMaximum: 60,
      temporaryHitPoints: 0,
      dead: false,
      unconscious: false,
    },
    targetDeathSavingThrows: resetDeathSavingThrowLifecycle,
    targetAdjustments: noDamageAdjustmentFacts,
    naturalD20: 13,
    attackTotal: 13,
    damageDice: [12],
  }

  run test_poison_spray_magic_cast_derives_all_damage_tiers = {
    val spellcasting = initialSpellcastingProcedureState
    Set(
      { level: 1, dice: [12], damage: 12 },
      { level: 5, dice: [12, 12], damage: 24 },
      { level: 11, dice: [12, 12, 12], damage: 36 },
      { level: 17, dice: [12, 12, 12, 12], damage: 48 },
    ).forall(example => all {
      assert(match resolvePoisonSprayCreatureCast(spellcasting, {
        ...castAtRangeLimit, characterLevel: example.level, damageDice: example.dice,
      }) {
        | RejectedPoisonSprayCreatureCast => false
        | ResolvedPoisonSprayCreatureCast(cast) => all {
            cast.target == castAtRangeLimit.target,
            cast.attackOutcome == NormalHit,
            cast.targetVitals.hitPoints == 60 - example.damage,
            cast.spellcasting.turn == { ...spellcasting.turn, actionQuota: ActionSpent },
            cast.spellcasting.slotLedger == spellcasting.slotLedger,
            cast.spellcasting.slotSpellCastThisTurn == spellcasting.slotSpellCastThisTurn,
          }
      }),
      assert(resolvePoisonSprayCreatureCast(spellcasting, {
        ...castAtRangeLimit, characterLevel: example.level, damageDice: example.dice.concat([1]),
      }) == RejectedPoisonSprayCreatureCast),
    })
  }

  run test_poison_spray_checks_targeting_before_a_successful_cast = {
    val spellcasting = initialSpellcastingProcedureState
    all {
      assert(resolvePoisonSprayCreatureCast(spellcasting, {
        ...castAtRangeLimit, distanceFeet: 31,
      }) == RejectedPoisonSprayCreatureCast),
      assert(resolvePoisonSprayCreatureCast(spellcasting, {
        ...castAtRangeLimit, cover: TotalCover,
      }) == RejectedPoisonSprayCreatureCast),
      assert(resolvePoisonSprayCreatureCast(spellcasting, {
        ...castAtRangeLimit, hasSpellAccess: false,
      }) == RejectedPoisonSprayCreatureCast),
      assert(resolvePoisonSprayCreatureCast(spellcasting, {
        ...castAtRangeLimit, canProvideVerbalAndSomaticComponents: false,
      }) == RejectedPoisonSprayCreatureCast),
      assert(match resolvePoisonSprayCreatureCast(spellcasting, {
        ...castAtRangeLimit,
        target: "caster",
        distanceFeet: 0,
        targetAdjustments: { ...noDamageAdjustmentFacts, resistances: Set(PoisonDamage) },
      }) {
        | RejectedPoisonSprayCreatureCast => false
        | ResolvedPoisonSprayCreatureCast(cast) =>
            cast.target == "caster" and cast.targetVitals.hitPoints == 54
      }),
    }
  }

  run test_poison_spray_critical_validates_both_dice_and_partial_cover_can_cause_a_miss = {
    val spellcasting = initialSpellcastingProcedureState
    val critical = { ...castAtRangeLimit, naturalD20: 20, damageDice: [12, 1] }
    all {
      assert(match resolvePoisonSprayCreatureCast(spellcasting, critical) {
        | RejectedPoisonSprayCreatureCast => false
        | ResolvedPoisonSprayCreatureCast(cast) =>
            cast.attackOutcome == CriticalHit and cast.targetVitals.hitPoints == 47
      }),
      assert(resolvePoisonSprayCreatureCast(spellcasting, {
        ...critical, damageDice: [13, 1],
      }) == RejectedPoisonSprayCreatureCast),
      assert(resolvePoisonSprayCreatureCast(spellcasting, {
        ...critical, damageDice: [12],
      }) == RejectedPoisonSprayCreatureCast),
      assert(match resolvePoisonSprayCreatureCast(spellcasting, {
        ...castAtRangeLimit, cover: HalfCover, damageDice: [],
      }) {
        | RejectedPoisonSprayCreatureCast => false
        | ResolvedPoisonSprayCreatureCast(cast) => all {
            cast.attackOutcome == Miss,
            cast.targetVitals == castAtRangeLimit.targetVitals,
            cast.spellcasting.turn.actionQuota == ActionSpent,
          }
      }),
    }
  }

  run test_poison_spray_nearby_unconscious_creature_hit_doubles_damage_dice = {
    val spellcasting = initialSpellcastingProcedureState
    val nearby = {
      ...castAtRangeLimit,
      distanceFeet: 5,
      targetVitals: { ...castAtRangeLimit.targetVitals, unconscious: true },
    }
    all {
      assert(resolvePoisonSprayCreatureCast(spellcasting, nearby) == RejectedPoisonSprayCreatureCast),
      assert(match resolvePoisonSprayCreatureCast(spellcasting, { ...nearby, damageDice: [12, 1] }) {
        | RejectedPoisonSprayCreatureCast => false
        | ResolvedPoisonSprayCreatureCast(cast) =>
            cast.attackOutcome == CriticalHit and cast.targetVitals.hitPoints == 47
      }),
      assert(match resolvePoisonSprayCreatureCast(spellcasting, { ...nearby, distanceFeet: 6 }) {
        | RejectedPoisonSprayCreatureCast => false
        | ResolvedPoisonSprayCreatureCast(cast) =>
            cast.attackOutcome == NormalHit and cast.targetVitals.hitPoints == 48
      }),
    }
  }

  run test_poison_spray_accepts_large_attack_totals_and_armor_class = {
    val facts = { ...castAtRangeLimit, attackTotal: 41, targetArmorClass: 41 }
    assert(match resolvePoisonSprayCreatureCast(initialSpellcastingProcedureState, facts) {
      | RejectedPoisonSprayCreatureCast => false
      | ResolvedPoisonSprayCreatureCast(cast) =>
          cast.attackOutcome == NormalHit and cast.targetVitals.hitPoints == 48
    })
  }

  run test_poison_spray_cannot_use_only_the_action_surge_grant = {
    val spellcasting = initialSpellcastingProcedureState
    val ordinaryAction = spendActionCost(spellcasting.turn, StandardActionCost(DashAction))
    val onlySurged = { ...spellcasting, turn: ordinaryAction.turn }
    val surged = activateActionSurge(initialActionSurgeState({ usesRemaining: 1, maximumUses: 1 }), true)
    val magic = spendActionSurgeAction(surged, MagicAction)
    all {
      assert(ordinaryAction.admitted),
      assert(surged.actionGrant == ActionSurgeActionAvailable),
      assert(not(magic.actionWasTaken)),
      assert(resolvePoisonSprayCreatureCast(onlySurged, castAtRangeLimit) == RejectedPoisonSprayCreatureCast),
    }
  }
}
