// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.REVIVE_DEAD_CREATURE
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-revive-dead-creature

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Revivify": "You touch a creature that
//   has died within the last minute. That creature revives with 1 Hit Point."
// - .references/srd-5.2.1/rules-glossary.md, "Dead": "When such a spell is
//   cast, the spirit knows who is casting it and can refuse." "If the creature
//   died with any Exhaustion levels, it returns with 1 fewer level."
// - .references/srd-5.2.1/playing-the-game.md, "Instant Death": "A creature
//   dies if its Hit Point maximum reaches 0."
//
// Scope: which creatures can be revived, and what returning to life sets. When
// a minute is over in a battle's turns is ASSUMPTIONS.md A112. Range, the
// casting's cost and the effects still on the creature are other owners'.

module spellReviveDeadCreature {
  import hitPointDamage.* from "./hit-point-damage"
  import zeroHitPointLifecycle.* from "./zero-hit-point-lifecycle"

  // A turn of the battle: its round, and its actor's place in the Initiative
  // order.
  type RevivalTurn = { round: int, place: int }

  type DeathTime =
    // Dead when it entered the battle, which doesn't know when it died.
    | DiedBeforeBattle
    | DiedOnTurn(RevivalTurn)

  type RevivableCreature = {
    vitals: CreatureVitals,
    deathSavingThrows: DeathSavingThrowLifecycle,
    exhaustionLevel: int,
  }

  type SpiritDecision = SpiritReturns | SpiritRefuses

  type Revival = {
    deathWindowRounds: int,
    hitPoints: int,
    exhaustionReduction: int,
  }

  pure def turnIsWithin(turn: RevivalTurn, now: RevivalTurn, rounds: int): bool = {
    val elapsedRounds = now.round - turn.round
    or {
      elapsedRounds < rounds,
      // The last round is over once that turn's place in it has passed.
      elapsedRounds == rounds and now.place <= turn.place,
    }
  }

  pure def diedWithin(deathTime: DeathTime, now: RevivalTurn, rounds: int): bool =
    match deathTime {
      | DiedBeforeBattle => false
      | DiedOnTurn(turn) => turnIsWithin(turn, now, rounds)
    }

  pure def canBeRevived(
    creature: RevivableCreature,
    deathTime: DeathTime,
    now: RevivalTurn,
    revival: Revival
  ): bool = all {
    creature.vitals.dead,
    creature.vitals.hitPointMaximum > 0,
    diedWithin(deathTime, now, revival.deathWindowRounds),
  }

  pure def revivedCreature(creature: RevivableCreature, revival: Revival): RevivableCreature =
    {
      vitals: {
        ...creature.vitals,
        // Set, not regained: what stops Hit Points being regained doesn't
        // stop the revival.
        hitPoints: clampHitPoints(revival.hitPoints, creature.vitals.hitPointMaximum),
        dead: false,
        unconscious: false,
      },
      deathSavingThrows: resetDeathSavingThrowLifecycle,
      exhaustionLevel: nonnegative(creature.exhaustionLevel - revival.exhaustionReduction),
    }

  // The casting is spent whatever the spirit answers.
  pure def resolveRevival(
    creature: RevivableCreature,
    decision: SpiritDecision,
    revival: Revival
  ): RevivableCreature =
    match decision {
      | SpiritReturns => revivedCreature(creature, revival)
      | SpiritRefuses => creature
    }
}
