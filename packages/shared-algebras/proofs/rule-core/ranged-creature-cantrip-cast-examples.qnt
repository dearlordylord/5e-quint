// -*- mode: Bluespec; -*-

module rangedCreatureCantripCastExamples {
  import actionTurnProcedures.* from "./action-turn-procedures"
  import attackDamageComposition.* from "./attack-damage-composition"
  import attackRollDamageDiceCore.* from "./attack-roll-damage-dice-core"
  import coverDefenseCore.* from "./cover-defense-core"
  import damageComponentAdjustments.* from "./damage-component-adjustments"
  import hitPointDamage.* from "./hit-point-damage"
  import rangedCreatureCantripCastCore.* from "./ranged-creature-cantrip-cast-core"
  import spellInvocationResourceCore.* from "./spell-invocation-resource-core"
  import unitFeatureActionCountCore.* from "./unit-feature-action-count-core"
  import zeroHitPointLifecycle.* from "./zero-hit-point-lifecycle"

  pure val poisonSprayAtRangeLimit: RangedCreatureCantripCastFacts[str] = {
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
    targetParalyzed: false,
    targetDeathSavingThrows: resetDeathSavingThrowLifecycle,
    targetAdjustments: noDamageAdjustmentFacts,
    naturalD20: 13,
    attackTotal: 13,
    damageDice: [12],
  }

  pure val fireBoltAtRangeLimit: RangedCreatureCantripCastFacts[str] = {
    ...poisonSprayAtRangeLimit, distanceFeet: 120, damageDice: [10],
  }

  run test_negative_adjusted_cantrip_attack_spends_action_without_damage = {
    val spellcasting = initialSpellcastingProcedureState
    Set(
      { profile: PoisonSprayCreatureCantrip, facts: poisonSprayAtRangeLimit },
      { profile: FireBoltCreatureCantrip, facts: fireBoltAtRangeLimit },
    ).forall(example => assert(match resolveRangedCreatureCantripCast(
      spellcasting, example.profile, {
        ...example.facts, naturalD20: 2, attackTotal: -1, damageDice: [],
      }
    ) {
      | RejectedRangedCreatureCantripCast => false
      | ResolvedRangedCreatureCantripCast(cast) => all {
          cast.attackOutcome == Miss,
          cast.targetVitals == example.facts.targetVitals,
          cast.spellcasting.turn == { ...spellcasting.turn, actionQuota: ActionSpent },
        }
    }))
  }

  run test_ranged_creature_cantrip_cast_derives_all_damage_tiers = {
    val spellcasting = initialSpellcastingProcedureState
    val scenarios = Set(
      { profile: PoisonSprayCreatureCantrip, facts: poisonSprayAtRangeLimit, dieFace: 12 },
      { profile: FireBoltCreatureCantrip, facts: fireBoltAtRangeLimit, dieFace: 10 },
    )
    scenarios.forall(scenario => {
      val die = scenario.dieFace
      Set(
        { level: 1, dice: [die], damage: die },
        { level: 5, dice: [die, die], damage: 2 * die },
        { level: 11, dice: [die, die, die], damage: 3 * die },
        { level: 17, dice: [die, die, die, die], damage: 4 * die },
      ).forall(example => all {
        assert(match resolveRangedCreatureCantripCast(spellcasting, scenario.profile, {
          ...scenario.facts, characterLevel: example.level, damageDice: example.dice,
        }) {
          | RejectedRangedCreatureCantripCast => false
          | ResolvedRangedCreatureCantripCast(cast) => all {
              cast.target == scenario.facts.target,
              cast.attackOutcome == NormalHit,
              cast.targetVitals.hitPoints == 60 - example.damage,
              cast.spellcasting.turn == { ...spellcasting.turn, actionQuota: ActionSpent },
              cast.spellcasting.slotLedger == spellcasting.slotLedger,
              cast.spellcasting.slotSpellCastThisTurn == spellcasting.slotSpellCastThisTurn,
            }
        }),
        assert(resolveRangedCreatureCantripCast(spellcasting, scenario.profile, {
          ...scenario.facts, characterLevel: example.level, damageDice: example.dice.concat([1]),
        }) == RejectedRangedCreatureCantripCast),
      })
    })
  }

  run test_fire_bolt_rejects_out_of_range_blocked_or_invalid_die_and_settles_fire_on_self = {
    val spellcasting = initialSpellcastingProcedureState
    all {
      assert(resolveRangedCreatureCantripCast(spellcasting, FireBoltCreatureCantrip, {
        ...fireBoltAtRangeLimit, distanceFeet: 121,
      }) == RejectedRangedCreatureCantripCast),
      assert(resolveRangedCreatureCantripCast(spellcasting, FireBoltCreatureCantrip, {
        ...fireBoltAtRangeLimit, cover: TotalCover,
      }) == RejectedRangedCreatureCantripCast),
      assert(resolveRangedCreatureCantripCast(spellcasting, FireBoltCreatureCantrip, {
        ...fireBoltAtRangeLimit, damageDice: [11],
      }) == RejectedRangedCreatureCantripCast),
      assert(match resolveRangedCreatureCantripCast(spellcasting, FireBoltCreatureCantrip, {
        ...fireBoltAtRangeLimit,
        target: "caster",
        distanceFeet: 0,
        targetAdjustments: { ...noDamageAdjustmentFacts, resistances: Set(FireDamage) },
      }) {
        | RejectedRangedCreatureCantripCast => false
        | ResolvedRangedCreatureCantripCast(cast) =>
            cast.target == "caster" and cast.targetVitals.hitPoints == 55
      }),
    }
  }

  run test_poison_spray_checks_targeting_before_a_successful_cast = {
    val spellcasting = initialSpellcastingProcedureState
    all {
      assert(resolveRangedCreatureCantripCast(spellcasting, PoisonSprayCreatureCantrip, {
        ...poisonSprayAtRangeLimit, distanceFeet: 31,
      }) == RejectedRangedCreatureCantripCast),
      assert(resolveRangedCreatureCantripCast(spellcasting, PoisonSprayCreatureCantrip, {
        ...poisonSprayAtRangeLimit, cover: TotalCover,
      }) == RejectedRangedCreatureCantripCast),
      assert(resolveRangedCreatureCantripCast(spellcasting, PoisonSprayCreatureCantrip, {
        ...poisonSprayAtRangeLimit, hasSpellAccess: false,
      }) == RejectedRangedCreatureCantripCast),
      assert(resolveRangedCreatureCantripCast(spellcasting, PoisonSprayCreatureCantrip, {
        ...poisonSprayAtRangeLimit, canProvideVerbalAndSomaticComponents: false,
      }) == RejectedRangedCreatureCantripCast),
      assert(match resolveRangedCreatureCantripCast(spellcasting, PoisonSprayCreatureCantrip, {
        ...poisonSprayAtRangeLimit,
        target: "caster",
        distanceFeet: 0,
        targetAdjustments: { ...noDamageAdjustmentFacts, resistances: Set(PoisonDamage) },
      }) {
        | RejectedRangedCreatureCantripCast => false
        | ResolvedRangedCreatureCantripCast(cast) =>
            cast.target == "caster" and cast.targetVitals.hitPoints == 54
      }),
    }
  }

  run test_poison_spray_critical_validates_both_dice_and_partial_cover_can_cause_a_miss = {
    val spellcasting = initialSpellcastingProcedureState
    val critical = { ...poisonSprayAtRangeLimit, naturalD20: 20, damageDice: [12, 1] }
    all {
      assert(match resolveRangedCreatureCantripCast(spellcasting, PoisonSprayCreatureCantrip, critical) {
        | RejectedRangedCreatureCantripCast => false
        | ResolvedRangedCreatureCantripCast(cast) =>
            cast.attackOutcome == CriticalHit and cast.targetVitals.hitPoints == 47
      }),
      assert(resolveRangedCreatureCantripCast(spellcasting, PoisonSprayCreatureCantrip, {
        ...critical, damageDice: [13, 1],
      }) == RejectedRangedCreatureCantripCast),
      assert(resolveRangedCreatureCantripCast(spellcasting, PoisonSprayCreatureCantrip, {
        ...critical, damageDice: [12],
      }) == RejectedRangedCreatureCantripCast),
      assert(match resolveRangedCreatureCantripCast(spellcasting, PoisonSprayCreatureCantrip, {
        ...poisonSprayAtRangeLimit, cover: HalfCover, damageDice: [],
      }) {
        | RejectedRangedCreatureCantripCast => false
        | ResolvedRangedCreatureCantripCast(cast) => all {
            cast.attackOutcome == Miss,
            cast.targetVitals == poisonSprayAtRangeLimit.targetVitals,
            cast.spellcasting.turn.actionQuota == ActionSpent,
          }
      }),
    }
  }

  run test_poison_spray_nearby_unconscious_creature_hit_doubles_damage_dice = {
    val spellcasting = initialSpellcastingProcedureState
    val nearby = {
      ...poisonSprayAtRangeLimit,
      distanceFeet: 5,
      targetVitals: { ...poisonSprayAtRangeLimit.targetVitals, unconscious: true },
    }
    all {
      assert(resolveRangedCreatureCantripCast(spellcasting, PoisonSprayCreatureCantrip, nearby) == RejectedRangedCreatureCantripCast),
      assert(match resolveRangedCreatureCantripCast(spellcasting, PoisonSprayCreatureCantrip, { ...nearby, damageDice: [12, 1] }) {
        | RejectedRangedCreatureCantripCast => false
        | ResolvedRangedCreatureCantripCast(cast) =>
            cast.attackOutcome == CriticalHit and cast.targetVitals.hitPoints == 47
      }),
      assert(match resolveRangedCreatureCantripCast(spellcasting, PoisonSprayCreatureCantrip, { ...nearby, distanceFeet: 6 }) {
        | RejectedRangedCreatureCantripCast => false
        | ResolvedRangedCreatureCantripCast(cast) =>
            cast.attackOutcome == NormalHit and cast.targetVitals.hitPoints == 48
      }),
    }
  }

  run test_poison_spray_nearby_paralyzed_creature_hit_doubles_damage_dice = {
    val spellcasting = initialSpellcastingProcedureState
    val nearby = {
      ...poisonSprayAtRangeLimit,
      distanceFeet: 5,
      targetParalyzed: true,
    }
    all {
      assert(resolveRangedCreatureCantripCast(spellcasting, PoisonSprayCreatureCantrip, nearby) == RejectedRangedCreatureCantripCast),
      assert(match resolveRangedCreatureCantripCast(spellcasting, PoisonSprayCreatureCantrip, { ...nearby, damageDice: [12, 1] }) {
        | RejectedRangedCreatureCantripCast => false
        | ResolvedRangedCreatureCantripCast(cast) =>
            cast.attackOutcome == CriticalHit and cast.targetVitals.hitPoints == 47
      }),
      assert(match resolveRangedCreatureCantripCast(spellcasting, PoisonSprayCreatureCantrip, { ...nearby, distanceFeet: 6 }) {
        | RejectedRangedCreatureCantripCast => false
        | ResolvedRangedCreatureCantripCast(cast) =>
            cast.attackOutcome == NormalHit and cast.targetVitals.hitPoints == 48
      }),
    }
  }

  run test_poison_spray_accepts_large_attack_totals_and_armor_class = {
    val facts = { ...poisonSprayAtRangeLimit, attackTotal: 41, targetArmorClass: 41 }
    assert(match resolveRangedCreatureCantripCast(initialSpellcastingProcedureState, PoisonSprayCreatureCantrip, facts) {
      | RejectedRangedCreatureCantripCast => false
      | ResolvedRangedCreatureCantripCast(cast) =>
          cast.attackOutcome == NormalHit and cast.targetVitals.hitPoints == 48
    })
  }

  run test_ranged_creature_cantrip_cast_cannot_use_only_the_action_surge_grant = {
    val spellcasting = initialSpellcastingProcedureState
    val ordinaryAction = spendActionCost(spellcasting.turn, StandardActionCost(DashAction))
    val onlySurged = { ...spellcasting, turn: ordinaryAction.turn }
    val surged = activateActionSurge(initialActionSurgeState({ usesRemaining: 1, maximumUses: 1 }), true)
    val magic = spendActionSurgeAction(surged, MagicAction)
    all {
      assert(ordinaryAction.admitted),
      assert(surged.actionGrant == ActionSurgeActionAvailable),
      assert(not(magic.actionWasTaken)),
      assert(resolveRangedCreatureCantripCast(onlySurged, PoisonSprayCreatureCantrip, poisonSprayAtRangeLimit) == RejectedRangedCreatureCantripCast),
      assert(resolveRangedCreatureCantripCast(onlySurged, FireBoltCreatureCantrip, fireBoltAtRangeLimit) == RejectedRangedCreatureCantripCast),
    }
  }
}
