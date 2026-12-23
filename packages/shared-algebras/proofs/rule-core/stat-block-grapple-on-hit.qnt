// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.GRAPPLE_ON_HIT

// RAW anchors:
// - animals.md, Giant Crocodile, Bite: "If the target is a Large or smaller
//   creature, it has the Grappled condition (escape DC 15). While Grappled, the
//   target has the Restrained condition and can't be targeted by the
//   crocodile's Tail."
// - animals.md, Giant Crab, Claw: "it has the Grappled condition (escape DC 11)
//   from one of two claws."
// - rules-glossary.md, Grappling, One Grapple per Hand: "Whatever part a
//   grappler uses, it can grapple only one creature at a time with that part,
//   and the grappler can't use that part to target another creature unless it
//   ends the grapple."
// - ASSUMPTIONS.md A128: how many creatures an attack holds, and one grapple on
//   a creature at a time.
module statBlockGrappleOnHit {
  type AttackOutcome = AttackMissed | AttackHit

  /// Sizes are ranks: Tiny is 0 and Gargantuan 5.
  type SizeLimit =
    | AnySize
    | AtMostSize(int)

  type GrappleRider = {
    sizeLimit: SizeLimit,
    creatureLimit: int,
    restrains: bool,
  }

  type TargetFacts = {
    size: int,
    grappled: bool,
    immuneToGrappled: bool,
    immuneToRestrained: bool,
  }

  pure def sizeAllowsGrapple(limit: SizeLimit, targetSize: int): bool =
    match limit {
      | AnySize => true
      | AtMostSize(maxSize) => targetSize <= maxSize
    }

  pure def hitStartsGrapple(
    rider: GrappleRider,
    outcome: AttackOutcome,
    target: TargetFacts,
  ): bool =
    match outcome {
      | AttackMissed => false
      | AttackHit =>
          sizeAllowsGrapple(rider.sizeLimit, target.size)
            and not(target.grappled)
            and not(target.immuneToGrappled)
    }

  /// Restrained lasts exactly as long as the grapple that gives it.
  pure def restrainedByGrapple(
    rider: GrappleRider,
    held: bool,
    target: TargetFacts,
  ): bool =
    held and rider.restrains and not(target.immuneToRestrained)

  /// With a body part free the attack can target any creature; with none, only
  /// one that it holds.
  pure def grapplingAttackMayTarget(
    heldByAttack: Set[int],
    creatureLimit: int,
    target: int,
  ): bool =
    heldByAttack.size() < creatureLimit or heldByAttack.contains(target)

  /// The attack a grapple keeps off the creature it holds, such as the Tail.
  pure def barredAttackMayTarget(heldByGrapple: Set[int], target: int): bool =
    not(heldByGrapple.contains(target))

  pure def heldAfterAttack(
    heldByAttack: Set[int],
    target: int,
    startsGrapple: bool,
  ): Set[int] =
    if (startsGrapple) heldByAttack.union(Set(target)) else heldByAttack
}
