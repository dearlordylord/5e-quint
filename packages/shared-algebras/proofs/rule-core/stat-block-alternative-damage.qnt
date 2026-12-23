// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.ALTERNATIVE_DAMAGE

// RAW anchors:
// - animals.md, Swarm of Bats, Bites: "5 (2d4) Piercing damage, or 2 (1d4)
//   Piercing damage if the swarm is Bloodied."
// - animals.md, Blood Hawk, Beak: "or 6 (1d8 + 2) Piercing damage if the target
//   is Bloodied." Goat, Ram: "or 2 (1d4) Bludgeoning damage if the goat moved
//   20+ feet straight toward the target immediately before the hit."
// - monsters-A-Z.md, Mimic, Bite: "or 12 (2d8 + 3) Piercing damage if the
//   target is Grappled by the mimic".
// - rules-glossary.md, Bloodied: "A creature is Bloodied while it has half its
//   Hit Points or fewer remaining."
// - playing-the-game.md, Critical Hits: roll the attack's damage dice twice.
// - ASSUMPTIONS.md A110: the table judges the straight move.
module statBlockAlternativeDamage {
  import statBlockStraightMovementRider.* from "./stat-block-straight-movement-rider"

  type HitPoints = { current: int, maximum: int }

  type AttackTarget = TargetCreature(HitPoints) | TargetObject

  type AlternativeCondition =
    | SourceIsBloodied
    | TargetIsBloodied
    | TargetIsGrappledBySource
    | SourceMovedStraight(int)

  type DamageAmount = { dice: int, flat: int }

  type AlternativeDamage = {
    printed: DamageAmount,
    alternative: DamageAmount,
    condition: AlternativeCondition,
  }

  /// What is true when the attack hits, before its damage.
  type HitCircumstances = {
    source: HitPoints,
    target: AttackTarget,
    targetGrappledBySource: bool,
    move: StraightMove,
  }

  pure def isBloodied(hitPoints: HitPoints): bool =
    hitPoints.current * 2 <= hitPoints.maximum

  pure def targetIsBloodied(target: AttackTarget): bool =
    match target {
      | TargetCreature(hitPoints) => isBloodied(hitPoints)
      | TargetObject => false
    }

  pure def alternativeApplies(
    condition: AlternativeCondition,
    circumstances: HitCircumstances,
  ): bool =
    match condition {
      | SourceIsBloodied => isBloodied(circumstances.source)
      | TargetIsBloodied => targetIsBloodied(circumstances.target)
      | TargetIsGrappledBySource => circumstances.targetGrappledBySource
      | SourceMovedStraight(minimumFeet) => movedFarEnough(circumstances.move, minimumFeet)
    }

  /// The alternative takes the printed amount's place: a hit deals one of them.
  pure def damageAmountOnHit(
    damage: AlternativeDamage,
    circumstances: HitCircumstances,
  ): DamageAmount =
    if (alternativeApplies(damage.condition, circumstances)) damage.alternative else damage.printed

  pure def damageAmountAfterAttack(
    damage: AlternativeDamage,
    circumstances: HitCircumstances,
    outcome: AttackOutcome,
  ): DamageAmount = {
    val amount = damageAmountOnHit(damage, circumstances)
    match outcome {
      | AttackMissed => { dice: 0, flat: 0 }
      | AttackHit => amount
      | AttackCriticallyHit => { dice: amount.dice * 2, flat: amount.flat }
    }
  }
}
