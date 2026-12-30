// -*- mode: Bluespec; -*-

module battleRuntimeResistanceSpellReductionTests {
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeDamageTypeAdjustment.* from "./battle-runtime-damage-type-adjustment"
  import battleRuntimeHitPoints.* from "./battle-runtime-hit-points"
  import battleRuntimeTurnAdvancement.* from "./battle-runtime-turn-advancement"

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

  run test_resistance_spell_reduces_matching_damage_once_per_turn = {
    val protected = { ...initialState, fighter: { ...initialState.fighter, activeEffects: Set(ResistanceDamageReduction({ damageType: Slashing, usedThisTurn: false })) } }
    val reduced = applyResistanceSpellReductionToFighter(protected, Slashing, 4, 3)
    val second = applyResistanceSpellReductionToFighter(reduced, Slashing, 4, 3)
    all {
      assert(reduced.fighter.hp == 11),
      assert(reduced.fighter.activeEffects.contains(ResistanceDamageReduction({ damageType: Slashing, usedThisTurn: true }))),
      assert(second.fighter.hp == 7),
    }
  }

  run test_resistance_spell_ignores_nonmatching_damage_and_resets_next_turn = {
    val protected = { ...initialState, fighter: { ...initialState.fighter, activeEffects: Set(ResistanceDamageReduction({ damageType: Piercing, usedThisTurn: true })) } }
    val nonmatching = applyResistanceSpellReductionToFighter(protected, Slashing, 4, 3)
    val reset = endTurn(endTurn(nonmatching))
    all {
      assert(nonmatching.fighter.hp == 8),
      assert(reset.fighter.activeEffects.contains(ResistanceDamageReduction({ damageType: Piercing, usedThisTurn: false }))),
    }
  }

  // .references/srd-5.2.1/spells.md:4632: "A creature can benefit from this
  // spell only once per turn", whichever casting gave it the die.
  run test_two_castings_of_resistance_reduce_damage_once_per_turn = {
    val protected = { ...initialState, fighter: { ...initialState.fighter, activeEffects: Set(
      ResistanceDamageReduction({ damageType: Slashing, usedThisTurn: false }),
      ResistanceDamageReduction({ damageType: Fire, usedThisTurn: false }),
    ) } }
    val first = applyResistanceSpellReductionToFighter(protected, Slashing, 4, 3)
    val second = applyResistanceSpellReductionToFighter(first, Fire, 4, 3)
    val nextTurn = applyResistanceSpellReductionToFighter(endTurn(endTurn(second)), Fire, 4, 3)
    all {
      assert(first.fighter.hp == 11),
      assert(second.fighter.hp == 7),
      assert(second.fighter.activeEffects.contains(ResistanceDamageReduction({ damageType: Fire, usedThisTurn: false }))),
      assert(nextTurn.fighter.hp == 6),
    }
  }
}
