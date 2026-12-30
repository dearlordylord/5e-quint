// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.PERCEPTION.OBSERVER_SIGHT

module battleRuntimeAttackedCreatureSightMbt {
  import observerSight.* from "../shared-algebras/proofs/rule-core/observer-sight"
  import unitFeatureReactionReductionCore.* from "../shared-algebras/proofs/rule-core/unit-feature-reaction-reduction-core"

  // RAW anchors:
  // - .references/srd-5.2.1/classes.md, "Uncanny Dodge": "When an attacker that
  //   you can see hits you with an attack roll, you can take a Reaction to halve
  //   the attack's damage against you (round down)."
  // - .references/srd-5.2.1/rules-glossary.md, "Blindsight" and "Reaction".
  // - ASSUMPTIONS.md A196: the table's word that the target can't see the
  //   attacker stands.
  //
  // An attacker with two attacks in each turn strikes a Rogue. Each attack has its
  // own word of the table, and the Rogue dodges whenever it may and wants to.

  var qRogueHitPoints: int
  var qReactionAvailable: bool
  var qAttacksLeft: int
  var qBlindsightRange: int
  // Whether the last attack let the Rogue choose to dodge.
  var qDodgeOffered: bool

  pure val ATTACK_DAMAGE = 7

  // The Rogue has working eyes, and the attacker is neither Invisible nor hidden.
  pure def rogueSight(blindsightRange: int, distanceFeet: int, totalCover: bool): ObserverSightFacts = {
    observerBlinded: false,
    observerUnconscious: false,
    targetHidden: false,
    targetInvisible: false,
    targetEthereal: false,
    observerSeesInvisibleAndEthereal: false,
    blindsightRange: blindsightRange,
    truesightRange: 0,
    darkvisionRange: 0,
    darkvisionUnimpededByMagicalDarkness: false,
    normalSightInTheDarkRange: 0,
    tremorsenseRange: 0,
    stoneTremorsenseRange: 0,
    hasSpatialFacts: true,
    spatial: {
      distanceFeet: distanceFeet,
      totalCover: totalCover,
      hasSightLine: false,
      illumination: "darkness",
      obscuredBy: "none",
      sharedSurfaceContact: false,
      observerTouchingStone: false,
    },
  }

  pure def sees(decision: SightDecision): bool =
    match decision {
      | Sees(_) => true
      | DoesNotSee => false
      | NeedsSpatialFacts => false
    }

  action init = {
    nondet blindsightRange = Set(0, 5, 10).oneOf()
    all {
      qBlindsightRange' = blindsightRange,
      qRogueHitPoints' = 100,
      qReactionAvailable' = true,
      qAttacksLeft' = 2,
      qDodgeOffered' = false,
    }
  }

  action doAttack = {
    nondet unseen = Set(true, false).oneOf()
    nondet attackerCover = Set("unstated", "none", "total").oneOf()
    nondet distanceFeet = Set(5, 10).oneOf()
    nondet hits = Set(true, false).oneOf()
    nondet dodges = Set(true, false).oneOf()
    val word =
      if (unseen) AttackerUnseen({ coverStated: attackerCover != "unstated" }) else NothingSaid
    val facts = rogueSight(qBlindsightRange, distanceFeet, attackerCover == "total")
    val offered = all {
      hits,
      qReactionAvailable,
      sees(attackedCreatureSight(facts, word)),
    }
    val dodged = offered and dodges
    val damage = uncannyDodgeDamage({
      attackerSeen: dodged,
      hitWithAttackRoll: hits,
      incomingDamage: if (hits) ATTACK_DAMAGE else 0,
    })
    all {
      qAttacksLeft > 0,
      qAttacksLeft' = qAttacksLeft - 1,
      qDodgeOffered' = offered,
      qReactionAvailable' = (qReactionAvailable and not(dodged)),
      qRogueHitPoints' = qRogueHitPoints - damage,
      qBlindsightRange' = qBlindsightRange,
    }
  }

  // The Rogue's own turn passes, which gives its Reaction back.
  action doNextRound = all {
    qAttacksLeft' = 2,
    qDodgeOffered' = false,
    qReactionAvailable' = true,
    qRogueHitPoints' = qRogueHitPoints,
    qBlindsightRange' = qBlindsightRange,
  }

  action step = any {
    doAttack,
    doNextRound,
  }
}
