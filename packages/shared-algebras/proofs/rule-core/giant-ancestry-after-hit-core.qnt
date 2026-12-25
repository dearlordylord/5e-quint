// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.giant-ancestry-after-hit
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS

module giantAncestryAfterHitCore {
  // RAW anchors, character-origins.md: Goliath, Giant Ancestry (uses equal to
  // the Proficiency Bonus, all regained on a Long Rest), Fire's Burn (1d10
  // Fire damage), Frost's Chill (1d6 Cold damage and the target's Speed 10
  // feet lower until the start of your next turn) and Hill's Tumble (the Prone
  // condition on a Large or smaller creature). Each comes when the Goliath hits
  // with an attack roll and deals damage. ASSUMPTIONS.md A199: the use is spent
  // when the benefit is taken, and each Chill lowers the Speed.

  pure val CHILL_SPEED_REDUCTION_FEET = 10

  /** Sizes, from Tiny (0) to Gargantuan (5). Large is 3. */
  pure val LARGE = 3

  type Benefit = FiresBurn | FrostsChill | HillsTumble

  type AncestryState = {
    usesRemaining: int,
    proficiencyBonus: int,
  }

  type Hit = {
    isAttackRoll: bool,
    hits: bool,
    damageDealt: int,
    targetSize: int,
  }

  pure def ready(proficiencyBonus: int): AncestryState =
    { usesRemaining: proficiencyBonus, proficiencyBonus: proficiencyBonus }

  /** The benefit is offered while a use is left, after a hit with an attack roll. */
  pure def offered(benefit: Benefit, state: AncestryState, hit: Hit): bool = and {
    state.usesRemaining > 0,
    hit.isAttackRoll,
    hit.hits,
    match benefit {
      | FiresBurn => true
      | FrostsChill => true
      // Tumble comes once the damage is dealt, and only on Large or smaller.
      | HillsTumble => hit.damageDealt > 0 and hit.targetSize <= LARGE
    },
  }

  pure def taken(state: AncestryState): AncestryState =
    { ...state, usesRemaining: state.usesRemaining - 1 }

  pure def extraDamageDie(benefit: Benefit): int = match benefit {
    | FiresBurn => 10
    | FrostsChill => 6
    | HillsTumble => 0
  }

  /** Chill lowers the Speed only if the hit dealt damage; each Chill applies. */
  pure def speedReductionAfter(benefit: Benefit, hit: Hit, reductionBefore: int): int =
    match benefit {
      | FrostsChill =>
        if (hit.damageDealt > 0) reductionBefore + CHILL_SPEED_REDUCTION_FEET
        else reductionBefore
      | FiresBurn => reductionBefore
      | HillsTumble => reductionBefore
    }

  pure def proneAfter(benefit: Benefit, hit: Hit, proneBefore: bool): bool =
    match benefit {
      | HillsTumble => proneBefore or (hit.damageDealt > 0 and hit.targetSize <= LARGE)
      | FiresBurn => proneBefore
      | FrostsChill => proneBefore
    }

  pure def longRest(state: AncestryState): AncestryState =
    { ...state, usesRemaining: state.proficiencyBonus }
}
