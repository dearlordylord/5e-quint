// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-revive-dead-creature

module spellReviveDeadCreatureExamples {
  import hitPointDamage.* from "./hit-point-damage"
  import zeroHitPointLifecycle.* from "./zero-hit-point-lifecycle"
  import hitPointRecovery.* from "./hit-point-recovery"
  import spellReviveDeadCreature.* from "./spell-revive-dead-creature"

  // One minute, with 1 Hit Point and 1 fewer Exhaustion level.
  pure val REVIVAL: Revival = {
    deathWindowRounds: 10,
    hitPoints: 1,
    exhaustionReduction: 1,
  }
  pure val DEATH_TURN: RevivalTurn = { round: 2, place: 1 }
  pure val DEATH: DeathTime = DiedOnTurn(DEATH_TURN)

  pure val DEAD_CHARACTER: RevivableCreature = {
    vitals: {
      kind: PlayerCharacter,
      hitPoints: 0,
      hitPointMaximum: 12,
      temporaryHitPoints: 0,
      dead: true,
      unconscious: true,
    },
    deathSavingThrows: Dead,
    exhaustionLevel: 3,
  }
  pure val DEAD_MONSTER: RevivableCreature = {
    vitals: { ...DEAD_CHARACTER.vitals, kind: MonsterCreature, unconscious: false },
    deathSavingThrows: resetDeathSavingThrowLifecycle,
    exhaustionLevel: 0,
  }

  pure def reviveInRound(creature: RevivableCreature, round: int, place: int): bool =
    canBeRevived(creature, DEATH, { round: round, place: place }, REVIVAL)

  pure def withMaximum(creature: RevivableCreature, maximum: int): RevivableCreature =
    { ...creature, vitals: { ...creature.vitals, hitPointMaximum: maximum } }

  run test_revival_character_returns_with_one_hit_point_and_a_level_less_exhaustion = {
    val revived = resolveRevival(DEAD_CHARACTER, SpiritReturns, REVIVAL)
    all {
      assert(revived.vitals.hitPoints == 1),
      assert(not(revived.vitals.dead)),
      assert(not(revived.vitals.unconscious)),
      assert(revived.deathSavingThrows == resetDeathSavingThrowLifecycle),
      assert(revived.exhaustionLevel == 2),
      assert(
        legalHitPointRecoveryState(
          revived.vitals,
          revived.deathSavingThrows,
          NoPositiveHitPointUnconsciousRecovery
        )
      ),
    }
  }

  run test_revival_monster_returns_and_has_no_exhaustion_to_lose = {
    val revived = resolveRevival(DEAD_MONSTER, SpiritReturns, REVIVAL)
    all {
      assert(revived.vitals.hitPoints == 1),
      assert(not(revived.vitals.dead)),
      assert(revived.exhaustionLevel == 0),
      assert(legalVitals(revived.vitals)),
    }
  }

  run test_revival_refusing_spirit_leaves_the_creature_as_it_was =
    assert(resolveRevival(DEAD_CHARACTER, SpiritRefuses, REVIVAL) == DEAD_CHARACTER)

  run test_revival_window_ends_after_the_death_turns_place_ten_rounds_later =
    all {
      assert(reviveInRound(DEAD_CHARACTER, 2, 1)),
      assert(reviveInRound(DEAD_CHARACTER, 11, 3)),
      assert(reviveInRound(DEAD_CHARACTER, 12, 0)),
      assert(reviveInRound(DEAD_CHARACTER, 12, 1)),
      assert(not(reviveInRound(DEAD_CHARACTER, 12, 2))),
      assert(not(reviveInRound(DEAD_CHARACTER, 13, 0))),
    }

  run test_revival_needs_a_dead_creature_with_a_hit_point_maximum =
    all {
      assert(not(reviveInRound(revivedCreature(DEAD_CHARACTER, REVIVAL), 2, 1))),
      assert(reviveInRound(withMaximum(DEAD_CHARACTER, 1), 2, 1)),
      assert(not(reviveInRound(withMaximum(DEAD_CHARACTER, 0), 2, 1))),
    }

  run test_revival_creature_dead_before_the_battle_is_out_of_time =
    assert(not(canBeRevived(DEAD_MONSTER, DiedBeforeBattle, DEATH_TURN, REVIVAL)))
}
