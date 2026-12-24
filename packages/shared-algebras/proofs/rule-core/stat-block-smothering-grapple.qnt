// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.SMOTHERING_GRAPPLE

// RAW anchors:
// - monsters-A-Z.md, Animated Rug of Smothering, Smother: "If the target is a
//   Medium or smaller creature, the rug can give it the Grappled condition
//   (escape DC 13) instead of dealing damage. Until the grapple ends, the target
//   has the Blinded and Restrained conditions, is suffocating, and takes 10
//   (2d6 + 3) Bludgeoning damage at the start of each of its turns. The rug can
//   smother only one creature at a time. While grappling the target, the rug
//   can't take this action [...]"
// - Tarrasque, Bite: "Until the grapple ends, the target has the Restrained
//   condition and can't teleport."
// - ASSUMPTIONS.md A158: the attacker chooses once the hit is settled, and only
//   when the grapple would take hold.
// Suffocating and the damage that the rug shares with its target follow the
// same rules as an attached monster's (stat-block-attach-on-hit.qnt).
module statBlockSmotheringGrapple {
  type SmotherChoice = SmotherTarget | DealDamage

  type HitResult =
    | HitDealsDamage
    | HitSmothers

  type Grapple =
    | NoGrapple
    | SmotheringGrapple
    | GrappleAgainstTeleporting

  type TargetsTurnStart = { takesDamage: bool, blinded: bool, suffocates: bool }

  /// Without a grapple to start, the hit has nothing to choose.
  pure def hitAsksForChoice(grappleWouldTakeHold: bool): bool = grappleWouldTakeHold

  pure def hitResult(grappleWouldTakeHold: bool, choice: SmotherChoice): HitResult =
    if (not(hitAsksForChoice(grappleWouldTakeHold))) HitDealsDamage
    else
      match choice {
        | SmotherTarget => HitSmothers
        | DealDamage => HitDealsDamage
      }

  pure def grappleAfterHit(grapple: Grapple, result: HitResult): Grapple =
    match result {
      | HitDealsDamage => grapple
      | HitSmothers => SmotheringGrapple
    }

  /// Against any creature, the one it holds included.
  pure def canMakeSmotheringAttack(heldByAttacker: Grapple): bool =
    match heldByAttacker {
      | NoGrapple => true
      | SmotheringGrapple => false
      | GrappleAgainstTeleporting => true
    }

  /// All of it lasts exactly as long as the grapple.
  pure def whileHeldBy(grapple: Grapple): TargetsTurnStart =
    match grapple {
      | NoGrapple => { takesDamage: false, blinded: false, suffocates: false }
      | SmotheringGrapple => { takesDamage: true, blinded: true, suffocates: true }
      | GrappleAgainstTeleporting => { takesDamage: false, blinded: false, suffocates: false }
    }

  pure def canTeleport(grapple: Grapple): bool =
    match grapple {
      | NoGrapple => true
      | SmotheringGrapple => true
      | GrappleAgainstTeleporting => false
    }
}
