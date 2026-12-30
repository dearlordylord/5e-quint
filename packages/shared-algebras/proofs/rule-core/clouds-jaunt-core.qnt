// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.giant-ancestry-teleport
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS

module cloudsJauntCore {
  // RAW anchors, character-origins.md: Goliath, Giant Ancestry (uses equal to
  // the Proficiency Bonus, all regained on a Long Rest) and Cloud's Jaunt ("As
  // a Bonus Action, you magically teleport up to 30 feet to an unoccupied space
  // you can see."). rules-glossary.md, Teleportation: no movement is spent and
  // no Opportunity Attack is provoked. ASSUMPTIONS.md A225: a magical teleport
  // of the Goliath alone, kept in by an Antimagic Field, a grapple that
  // prevents teleportation or a Wild Shape form.

  pure val RANGE_FEET = 30

  type JauntState = {
    usesRemaining: int,
    proficiencyBonus: int,
    bonusActionAvailable: bool,
    movementRemaining: int,
    riding: bool,
  }

  type Keeper = { inAntimagicField: bool, teleportGrappled: bool, inWildShape: bool }

  pure val FREE: Keeper = { inAntimagicField: false, teleportGrappled: false, inWildShape: false }

  pure def ready(proficiencyBonus: int, movement: int): JauntState =
    {
      usesRemaining: proficiencyBonus,
      proficiencyBonus: proficiencyBonus,
      bonusActionAvailable: true,
      movementRemaining: movement,
      riding: false,
    }

  pure def kept(keeper: Keeper): bool =
    keeper.inAntimagicField or keeper.teleportGrappled or keeper.inWildShape

  /** Offered while a use and the Bonus Action are left, and nothing keeps the teleport in. */
  pure def offered(state: JauntState, keeper: Keeper): bool = and {
    state.usesRemaining > 0,
    state.bonusActionAvailable,
    not(kept(keeper)),
  }

  /** Another space within 30 feet that the Goliath can see, and not into an Antimagic Field. */
  pure def validDestination(distanceFeet: int, seen: bool, intoAntimagicField: bool): bool = and {
    distanceFeet > 0,
    distanceFeet <= RANGE_FEET,
    seen,
    not(intoAntimagicField),
  }

  /** The teleport spends the Bonus Action and a use, keeps movement, and leaves the mount behind. */
  pure def taken(state: JauntState): JauntState =
    { ...state, usesRemaining: state.usesRemaining - 1, bonusActionAvailable: false, riding: false }

  pure def provokesOpportunityAttack: bool = false

  pure def nextTurn(state: JauntState, movement: int): JauntState =
    { ...state, bonusActionAvailable: true, movementRemaining: movement }

  pure def longRest(state: JauntState): JauntState =
    { ...state, usesRemaining: state.proficiencyBonus }
}
