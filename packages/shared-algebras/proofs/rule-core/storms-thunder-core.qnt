// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.giant-ancestry-retaliatory-damage
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS

module stormsThunderCore {
  // RAW anchors, character-origins.md: Goliath, Giant Ancestry (uses equal to
  // the Proficiency Bonus, all regained on a Long Rest) and Storm's Thunder
  // ("When you take damage from a creature within 60 feet of you, you can take
  // a Reaction to deal 1d8 Thunder damage to that creature."). ASSUMPTIONS.md
  // A224: it is offered once the damage is dealt, and a use is spent when it
  // is taken.

  pure val DIE_SIZE = 8
  pure val RANGE_FEET = 60

  type ThunderState = {
    usesRemaining: int,
    proficiencyBonus: int,
    reactionAvailable: bool,
  }

  pure def ready(proficiencyBonus: int): ThunderState =
    { usesRemaining: proficiencyBonus, proficiencyBonus: proficiencyBonus, reactionAvailable: true }

  /** Offered while a use and the Reaction are left, on damage from a creature within 60 feet. */
  pure def offered(state: ThunderState, damageTaken: int, sourceDistanceFeet: int): bool = and {
    state.usesRemaining > 0,
    state.reactionAvailable,
    damageTaken > 0,
    sourceDistanceFeet <= RANGE_FEET,
  }

  pure def validRoll(roll: int): bool = roll >= 1 and roll <= DIE_SIZE

  /** The Thunder damage the source takes: halved, rounded down, if it resists Thunder. */
  pure def damageDealt(roll: int, resistant: bool): int =
    if (resistant) roll / 2 else roll

  pure def taken(state: ThunderState): ThunderState =
    { ...state, usesRemaining: state.usesRemaining - 1, reactionAvailable: false }

  pure def newRound(state: ThunderState): ThunderState =
    { ...state, reactionAvailable: true }

  pure def longRest(state: ThunderState): ThunderState =
    { ...state, usesRemaining: state.proficiencyBonus }
}
