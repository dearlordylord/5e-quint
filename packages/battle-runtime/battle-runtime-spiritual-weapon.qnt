// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.SPIRITUAL_WEAPON_ATTACK_PROXY
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-spiritual-weapon-attack-proxy
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-ongoing-spell-ending
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-spiritual-weapon-attack-proxy
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-ongoing-spell-ending

module battleRuntimeSpiritualWeapon {
  import battleRuntimeSpatialMeleeSpellAttackProxy.* from "./battle-runtime-spatial-melee-spell-attack-proxy"
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeTurnOrder.* from "./battle-runtime-turn-order"
  import battleRuntimeFighterRageFacts.* from "./battle-runtime-fighter-rage-facts"
  import battleRuntimeHitPoints.* from "./battle-runtime-hit-points"
  import battleRuntimeConcentration.* from "./battle-runtime-concentration"
  import battleRuntimeOngoingSpellDispel.* from "./battle-runtime-ongoing-spell-dispel"
  import battleRuntimeAntimagicSuppression.* from "./battle-runtime-antimagic-suppression"

  // RAW trace: .references/srd-5.2.1/spells.md:5164-5177.
  // The promoted model covers Spiritual Weapon's Bonus Action level-2 cast,
  // 60-foot force placement, Concentration up to 1 minute, immediate and later
  // optional melee Spell Attacks within 5 feet of the force, 20-foot later-turn force
  // movement, Force damage, and +1d8 damage per slot level above 2.
  pure val spiritualWeaponDurationTicks = spatialMeleeSpellAttackProxyDurationTicks
  pure val spiritualWeaponRangeFeet = spatialMeleeSpellAttackProxyCastRangeFeet
  pure val spiritualWeaponForceReachFeet = spatialMeleeSpellAttackProxyReachFeet
  pure val spiritualWeaponRepeatMoveMaxFeet = spatialMeleeSpellAttackProxyRepeatMoveMaxFeet

  type SpiritualWeaponForcePositionMode =
    | SpiritualWeaponCastPosition
    | SpiritualWeaponRepositionPosition

  type SpiritualWeaponForcePositionHole = {
    mode: SpiritualWeaponForcePositionMode,
    maxDistanceFeet: int,
  }

  type SpiritualWeaponForcePositionFill =
    | SpiritualWeaponCastForcePosition({ positionId: int, distanceFromCasterFeet: int })
    | SpiritualWeaponRepositionForcePosition({ positionId: int, moveDistanceFeet: int })

  type SpiritualWeaponTargetReachFact = {
    target: Actor,
    forcePositionId: int,
    reachFeet: int,
  }

  // Placing or moving the force allows an attack; it doesn't require one.
  type SpiritualWeaponTargeting =
    | SpiritualWeaponMakesNoAttack
    | SpiritualWeaponAttacks(SpiritualWeaponTargetReachFact)

  pure def spiritualWeaponDamageDice(slotLevel: int): int =
    spatialMeleeSpellAttackProxyDamageDice(slotLevel, 2)

  pure def spiritualWeaponEffectId(source: Actor): int =
    match source {
      | Fighter => 2101
      | Goblin => 2102
    }

  pure val spiritualWeaponCastForcePositionHole: SpiritualWeaponForcePositionHole =
    { mode: SpiritualWeaponCastPosition, maxDistanceFeet: spiritualWeaponRangeFeet }

  pure val spiritualWeaponRepeatForcePositionHole: SpiritualWeaponForcePositionHole =
    { mode: SpiritualWeaponRepositionPosition, maxDistanceFeet: spiritualWeaponRepeatMoveMaxFeet }

  pure def spiritualWeaponForcePositionId(fill: SpiritualWeaponForcePositionFill): int =
    match fill {
      | SpiritualWeaponCastForcePosition(data) => data.positionId
      | SpiritualWeaponRepositionForcePosition(data) => data.positionId
    }

  pure def spiritualWeaponForcePositionFillValid(
    fill: SpiritualWeaponForcePositionFill,
    hole: SpiritualWeaponForcePositionHole,
  ): bool =
    match fill {
      | SpiritualWeaponCastForcePosition(data) =>
          spatialMeleeSpellAttackProxyPositionValid(
            true,
            hole.mode == SpiritualWeaponCastPosition,
            data.distanceFromCasterFeet,
            hole.maxDistanceFeet,
          )
      | SpiritualWeaponRepositionForcePosition(data) =>
          spatialMeleeSpellAttackProxyPositionValid(
            false,
            hole.mode == SpiritualWeaponCastPosition,
            data.moveDistanceFeet,
            hole.maxDistanceFeet,
          )
    }

  pure def spiritualWeaponTargetReachFactMatches(
    fact: SpiritualWeaponTargetReachFact,
    target: Actor,
    forcePositionId: int,
  ): bool =
    spatialMeleeSpellAttackProxyTargetInReach(
      fact.target == target,
      fact.forcePositionId == forcePositionId,
      fact.reachFeet,
      spiritualWeaponForceReachFeet,
    )

  pure def spiritualWeaponTargetingLegal(
    targeting: SpiritualWeaponTargeting,
    target: Actor,
    forcePositionId: int,
  ): bool =
    match targeting {
      | SpiritualWeaponMakesNoAttack => true
      | SpiritualWeaponAttacks(fact) =>
          spiritualWeaponTargetReachFactMatches(fact, target, forcePositionId)
    }

  pure def spiritualWeaponEffect(
    source: Actor,
    forcePositionId: int,
    slotLevel: int,
    spellcastingAbilityModifier: int,
    startedRound: int,
  ): ActiveEffect =
    SpiritualWeapon({
      source: source,
      effectId: spiritualWeaponEffectId(source),
      sourceSpellLevel: slotLevel,
      forcePositionId: forcePositionId,
      forceReachFeet: spiritualWeaponForceReachFeet,
      repeatMoveMaxFeet: spiritualWeaponRepeatMoveMaxFeet,
      startedRound: startedRound,
      damageDice: spiritualWeaponDamageDice(slotLevel),
      spellcastingAbilityModifier: spellcastingAbilityModifier,
      durationTicks: spiritualWeaponDurationTicks,
    })

  pure def activeEffectsWithoutSpiritualWeapon(
    effects: Set[ActiveEffect],
    source: Actor,
  ): Set[ActiveEffect] =
    effects.filter(effect => match effect {
      | SpiritualWeapon(data) => data.source != source
      | _ => true
    })

  pure def activeEffectsContainSpiritualWeapon(
    effects: Set[ActiveEffect],
    source: Actor,
  ): bool =
    effects.exists(effect => match effect {
      | SpiritualWeapon(data) => data.source == source
      | _ => false
    })

  pure def activeEffectsContainSpiritualWeaponEffectId(
    effects: Set[ActiveEffect],
    effectId: int,
  ): bool =
    effects.exists(effect => match effect {
      | SpiritualWeapon(data) => data.effectId == effectId
      | _ => false
    })

  pure def stateActorHasSpiritualWeapon(state: BattleState, source: Actor): bool =
    match source {
      | Fighter => activeEffectsContainSpiritualWeapon(state.fighter.activeEffects, source)
      | Goblin => activeEffectsContainSpiritualWeapon(state.goblin.activeEffects, source)
    }

  pure def stateWithSpiritualWeaponConcentrationClearedAfterDispel(
    before: BattleState,
    after: BattleState,
    source: Actor,
  ): BattleState =
    if (
      stateActorHasSpiritualWeapon(before, source)
      and not(stateActorHasSpiritualWeapon(after, source))
    )
      match source {
        | Fighter => { ...after, fighter: { ...after.fighter, concentrating: false } }
        | Goblin => { ...after, goblin: { ...after.goblin, concentrating: false } }
      }
    else
      after

  pure def resolveDispelMagicAgainstSpiritualWeaponMagicalEffectTarget(
    state: BattleState,
    source: Actor,
    effectId: int,
    slotLevel: int,
    successfulCheckEffectIds: Set[int],
  ): BattleState = {
    val dispelled = {
      ...state,
      fighter: {
        ...state.fighter,
        activeEffects: dispelMagicMagicalEffectTargetActiveEffects(
          state.fighter.activeEffects,
          OngoingSpellSpiritualWeaponEffect,
          effectId,
          slotLevel,
          successfulCheckEffectIds,
        ),
      },
      goblin: {
        ...state.goblin,
        activeEffects: dispelMagicMagicalEffectTargetActiveEffects(
          state.goblin.activeEffects,
          OngoingSpellSpiritualWeaponEffect,
          effectId,
          slotLevel,
          successfulCheckEffectIds,
        ),
      },
    }
    stateWithSpiritualWeaponConcentrationClearedAfterDispel(state, dispelled, source)
  }

  pure def activeEffectsContainLaterTurnSpiritualWeapon(
    effects: Set[ActiveEffect],
    source: Actor,
    state: BattleState,
  ): bool =
    effects.exists(effect => match effect {
      | SpiritualWeapon(data) =>
          data.source == source and
            not(antimagicSuppressesOngoingSpellActiveEffect(
              state,
              OngoingSpellSpiritualWeaponEffect,
              data.effectId,
            )) and
            (currentActor(state) != data.source or
              state.initiative.round != data.startedRound)
      | _ => false
    })

  pure def activeEffectsWithSpiritualWeaponPosition(
    effects: Set[ActiveEffect],
    source: Actor,
    forcePositionId: int,
  ): Set[ActiveEffect] =
    effects.map(effect => match effect {
      | SpiritualWeapon(data) =>
          if (data.source == source)
            SpiritualWeapon({ ...data, forcePositionId: forcePositionId })
          else
            effect
      | _ => effect
    })

  pure def spiritualWeaponAttackDamage(
    effects: Set[ActiveEffect],
    source: Actor,
    damageDiceRoll: int,
  ): int =
    effects
      .map(effect => match effect {
        | SpiritualWeapon(data) =>
            if (data.source == source)
              damageDiceRoll + data.spellcastingAbilityModifier
            else
              0
        | _ => 0
      })
      .fold(0, (highest, damage) => if (highest > damage) highest else damage)

  pure def spiritualWeaponActorHasSpellSlotUse(state: BattleState, actor: Actor): bool =
    state.spellSlotUsesThisTurn.exists(slotUse => match slotUse {
      | BattlePendingSpellSlotUse(slotActor) => slotActor == actor
      | BattleCommittedSpellSlotUse(slotActor) => slotActor == actor
    })

  pure def spiritualWeaponActorHasCommittedSpellSlotUse(state: BattleState, actor: Actor): bool =
    state.spellSlotUsesThisTurn.contains(BattleCommittedSpellSlotUse(actor))

  pure def spiritualWeaponCanExpendSpellSlotThisTurn(state: BattleState, actor: Actor): bool =
    not(spiritualWeaponActorHasSpellSlotUse(state, actor))

  pure def commitSpiritualWeaponSpellSlotUse(state: BattleState, actor: Actor): BattleState =
    if (spiritualWeaponActorHasCommittedSpellSlotUse(state, actor))
      state
    else
      {
        ...state,
        spellSlotUsesThisTurn: state.spellSlotUsesThisTurn
          .filter(slotUse => slotUse != BattlePendingSpellSlotUse(actor))
          .union(Set(BattleCommittedSpellSlotUse(actor))),
        levelOnePlusSpellCastsThisTurn: state.levelOnePlusSpellCastsThisTurn.union(Set(actor)),
      }

  pure def fighterSpiritualWeaponCastAdmitted(
    state: BattleState,
    slotLevel: int,
    fill: SpiritualWeaponForcePositionFill,
    targeting: SpiritualWeaponTargeting,
  ): bool =
    spatialMeleeSpellAttackProxyCastAdmitted(
      currentActor(state) == Fighter,
      state.bonusActionAvailable,
      not(state.fighter.unconscious) and not(state.fighter.incapacitated),
      not(fighterHasRage(state)) and spiritualWeaponCanExpendSpellSlotThisTurn(state, Fighter),
      slotLevel,
      2,
      spiritualWeaponForcePositionFillValid(fill, spiritualWeaponCastForcePositionHole),
      spiritualWeaponTargetingLegal(
        targeting,
        Goblin,
        spiritualWeaponForcePositionId(fill),
      ),
    )

  pure def resolveFighterSpiritualWeaponAttackProxy(
    state: BattleState,
    slotLevel: int,
    fill: SpiritualWeaponForcePositionFill,
    targeting: SpiritualWeaponTargeting,
    attackHits: bool,
    damageDiceRoll: int,
    spellcastingAbilityModifier: int,
    concentrationSaveSucceeded: bool,
  ): BattleState =
    if (not(fighterSpiritualWeaponCastAdmitted(state, slotLevel, fill, targeting)))
      state
    else {
      val forcePositionId = spiritualWeaponForcePositionId(fill)
      val effect = spiritualWeaponEffect(
        Fighter,
        forcePositionId,
        slotLevel,
        spellcastingAbilityModifier,
        state.initiative.round,
      )
      val recorded = commitSpiritualWeaponSpellSlotUse({
        ...state,
        fighter: {
          ...state.fighter,
          activeEffects: activeEffectsWithoutSpiritualWeapon(state.fighter.activeEffects, Fighter)
            .union(Set(effect)),
          concentrating: true,
        },
        bonusActionAvailable: false,
      }, Fighter)
      if (attackHits and targeting != SpiritualWeaponMakesNoAttack)
        {
          ...recorded,
          goblin: applyDamageFromSource(
            recorded.goblin,
            damageDiceRoll + spellcastingAbilityModifier,
            1,
            concentrationSaveSucceeded,
            OrdinaryDamage,
            Fighter,
          ),
        }
      else
        recorded
    }

  pure def fighterSpiritualWeaponRepeatAdmitted(
    state: BattleState,
    fill: SpiritualWeaponForcePositionFill,
    targeting: SpiritualWeaponTargeting,
  ): bool =
    spatialMeleeSpellAttackProxyRepeatAdmitted(
      currentActor(state) == Fighter,
      state.bonusActionAvailable,
      activeEffectsContainLaterTurnSpiritualWeapon(state.fighter.activeEffects, Fighter, state),
      spiritualWeaponForcePositionFillValid(fill, spiritualWeaponRepeatForcePositionHole),
      spiritualWeaponTargetingLegal(
        targeting,
        Goblin,
        spiritualWeaponForcePositionId(fill),
      ),
    )

  pure def resolveFighterSpiritualWeaponRepeatAttack(
    state: BattleState,
    fill: SpiritualWeaponForcePositionFill,
    targeting: SpiritualWeaponTargeting,
    attackHits: bool,
    damageDiceRoll: int,
    concentrationSaveSucceeded: bool,
  ): BattleState =
    if (not(fighterSpiritualWeaponRepeatAdmitted(state, fill, targeting)))
      state
    else {
      val forcePositionId = spiritualWeaponForcePositionId(fill)
      val positionedEffects = activeEffectsWithSpiritualWeaponPosition(
        state.fighter.activeEffects,
        Fighter,
        forcePositionId,
      )
      val positioned = {
        ...state,
        fighter: { ...state.fighter, activeEffects: positionedEffects },
        bonusActionAvailable: false,
      }
      if (attackHits and targeting != SpiritualWeaponMakesNoAttack)
        {
          ...positioned,
          goblin: applyDamageFromSource(
            positioned.goblin,
            spiritualWeaponAttackDamage(positionedEffects, Fighter, damageDiceRoll),
            1,
            concentrationSaveSucceeded,
            OrdinaryDamage,
            Fighter,
          ),
        }
      else
        positioned
    }

}
