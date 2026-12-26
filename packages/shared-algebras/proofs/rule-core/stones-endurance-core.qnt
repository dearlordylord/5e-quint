// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.giant-ancestry-damage-taken
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS

module stonesEnduranceCore {
  // RAW anchors, character-origins.md: Goliath, Giant Ancestry (uses equal to
  // the Proficiency Bonus, all regained on a Long Rest) and Stone's Endurance
  // ("When you take damage, you can take a Reaction to roll 1d12. Add your
  // Constitution modifier to the number rolled and reduce the damage by that
  // total."). ASSUMPTIONS.md A201: it is offered once an attack roll's damage
  // against the Goliath is rolled, and a use is spent when it is taken.

  pure val DIE_SIZE = 12

  type EnduranceState = {
    usesRemaining: int,
    proficiencyBonus: int,
    reactionAvailable: bool,
  }

  pure def ready(proficiencyBonus: int): EnduranceState =
    { usesRemaining: proficiencyBonus, proficiencyBonus: proficiencyBonus, reactionAvailable: true }

  /** Offered while a use and the Reaction are left, on damage the Goliath takes. */
  pure def offered(state: EnduranceState, damage: int): bool = and {
    state.usesRemaining > 0,
    state.reactionAvailable,
    damage > 0,
  }

  pure def validRoll(roll: int): bool = roll >= 1 and roll <= DIE_SIZE

  /** The damage after the reduction: never below 0, and a total below 0 reduces nothing. */
  pure def damageAfter(damage: int, roll: int, constitutionModifier: int): int = {
    val total = if (roll + constitutionModifier < 0) 0 else roll + constitutionModifier
    val reduced = damage - total
    if (reduced < 0) 0 else reduced
  }

  pure def taken(state: EnduranceState): EnduranceState =
    { ...state, usesRemaining: state.usesRemaining - 1, reactionAvailable: false }

  pure def newRound(state: EnduranceState): EnduranceState =
    { ...state, reactionAvailable: true }

  pure def longRest(state: EnduranceState): EnduranceState =
    { ...state, usesRemaining: state.proficiencyBonus }
}
