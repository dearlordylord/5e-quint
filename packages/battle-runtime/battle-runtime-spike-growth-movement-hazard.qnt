// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-spike-growth-movement-hazard

// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.SPIKE_GROWTH_MOVEMENT_HAZARD
module battleRuntimeSpikeGrowthMovementHazard {
  import battleRuntimePersistentAreaCore.* from "./battle-runtime-persistent-area-core"
  import battleRuntimeMovementBridge.* from "./battle-runtime-movement-bridge"
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeTurnOrder.* from "./battle-runtime-turn-order"
  import battleRuntimeSpellCastResources.* from "./battle-runtime-spell-cast-resources"
  import battleRuntimeConcentration.* from "./battle-runtime-concentration"
  import battleRuntimeFighterRageFacts.* from "./battle-runtime-fighter-rage-facts"
  import battleRuntimeMovement.* from "./battle-runtime-movement"
  import battleRuntimeHitPoints.* from "./battle-runtime-hit-points"
  import battleRuntimeDamageTypeAdjustment.* from "./battle-runtime-damage-type-adjustment"

  pure val spikeGrowthDurationTicks = 100
  pure val spikeGrowthLifecycle: PersistentAreaLifecycle = StationaryPersistentArea
  pure val spikeGrowthAreaId = 7
  pure val spikeGrowthDamageIntervalFeet = 5

  pure def spikeGrowthMovementHazardActive(state: BattleState, areaId: int): bool =
    state.fighter.activeEffects.exists(effect => match effect { | SpikeGrowthMovementHazard(data) => data.areaId == areaId | _ => false })

  pure def spikeGrowthDifficultTerrainMovementCost(state: BattleState, areaId: int, totalDistanceFeet: int, difficultTerrainDistanceFeet: int): int =
    battleRuntimeDifficultTerrainMovementCost(spikeGrowthMovementHazardActive(state, areaId), state.fighter.prone, totalDistanceFeet, difficultTerrainDistanceFeet)
  pure def activeEffectsWithoutSpikeGrowthMovementHazard(effects: Set[ActiveEffect], areaId: int): Set[ActiveEffect] =
    effects.filter(effect => match effect {
      | SpikeGrowthMovementHazard(data) => data.areaId != areaId
      | _ => true
    })

  pure def moveFighterThroughSpikeGrowthDifficultTerrain(state: BattleState, areaId: int, totalDistanceFeet: int, difficultTerrainDistanceFeet: int, provokedByTable: bool): BattleState = {
    val movementCost = spikeGrowthDifficultTerrainMovementCost(state, areaId, totalDistanceFeet, difficultTerrainDistanceFeet)
    if (movementCost == 0)
      state
    else
      moveFighter(state, movementCost, provokedByTable)
  }

  pure def resolveSpikeGrowth(
    state: BattleState,
    areaId: int,
    slotLevel: int,
  ): BattleState =
    if (not(state.actionAvailable) or currentActor(state) != Fighter or state.fighter.unconscious or state.fighter.incapacitated or fighterHasRage(state) or not(canExpendSpellSlotThisTurn(state)) or slotLevel < 2)
      state
    else {
      val withoutPrior = breakConcentrationSpellEffects(state, Fighter)
      commitActorSpellSlotUse({
        ...withoutPrior,
        fighter: {
          ...withoutPrior.fighter,
          concentrating: true,
          activeEffects: activeEffectsWithoutSpikeGrowthMovementHazard(withoutPrior.fighter.activeEffects, areaId)
            .union(Set(SpikeGrowthMovementHazard({
              areaId: areaId,
              damageDice: 2,
              damagePerFeet: spikeGrowthDamageIntervalFeet,
              durationTicks: spikeGrowthDurationTicks,
            }))),
        },
        actionAvailable: false,
      }, Fighter)
    }

  // What the thorns deal to a creature for the next 5 feet it travels there.
  pure def combatantWithSpikeGrowthDamage(target: Combatant, rolledDamage: int): Combatant =
    applyDamageFromSource(
      target,
      damageAfterAdjustments(
        persistentAreaMovementDamageAmount(
          rolledDamage, spikeGrowthDamageIntervalFeet, spikeGrowthDamageIntervalFeet
        ),
        Piercing,
        Set(),
        Set(),
        Set(),
      ),
      1,
      true,
      OrdinaryDamage,
      Fighter,
    )

  // SRD 5.2.1 spells.md:5145: "it takes 2d4 Piercing damage for every 5 feet it
  // travels." Each 5 feet have their own roll and their own damage, in order. A
  // creature at 0 Hit Points travels no farther, so the rolls after that never come.
  pure def resolveSpikeGrowthMovementDamage(
    state: BattleState,
    targetActor: Actor,
    areaId: int,
    rolledDamages: List[int],
    movementFeet: int,
  ): BattleState =
    if (not(spikeGrowthMovementHazardActive(state, areaId)))
      state
    else
      rolledDamages.slice(0, travelledIntervals(rolledDamages.length(), movementFeet))
        .foldl(state, (now, rolled) => match targetActor {
          | Fighter =>
            if (now.fighter.hp > 0) { ...now, fighter: combatantWithSpikeGrowthDamage(now.fighter, rolled) }
            else now
          | Goblin =>
            if (now.goblin.hp > 0) { ...now, goblin: combatantWithSpikeGrowthDamage(now.goblin, rolled) }
            else now
        })

  pure def travelledIntervals(rolls: int, movementFeet: int): int = {
    val intervals = if (movementFeet <= 0) 0 else movementFeet / spikeGrowthDamageIntervalFeet
    if (intervals < rolls) intervals else rolls
  }

}
