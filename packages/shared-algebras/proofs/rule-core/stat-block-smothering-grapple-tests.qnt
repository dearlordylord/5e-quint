// -*- mode: Bluespec; -*-
module statBlockSmotheringGrappleTests {
  import statBlockSmotheringGrapple.* from "./stat-block-smothering-grapple"

  run theAttackerChoosesBetweenDamageAndSmothering = all {
    assert(hitResult(true, SmotherTarget) == HitSmothers),
    assert(hitResult(true, DealDamage) == HitDealsDamage),
  }

  run aHitThatCannotGrappleDealsDamage = all {
    assert(not(hitAsksForChoice(false))),
    assert(hitResult(false, SmotherTarget) == HitDealsDamage),
    assert(hitResult(false, DealDamage) == HitDealsDamage),
  }

  run onlySmotheringStartsTheGrapple = all {
    assert(grappleAfterHit(NoGrapple, HitSmothers) == SmotheringGrapple),
    assert(grappleAfterHit(NoGrapple, HitDealsDamage) == NoGrapple),
  }

  run aRugThatSmothersCannotAttackAgain = all {
    assert(canMakeSmotheringAttack(NoGrapple)),
    assert(canMakeSmotheringAttack(GrappleAgainstTeleporting)),
    assert(not(canMakeSmotheringAttack(SmotheringGrapple))),
  }

  run smotheringEndsWithTheGrapple = all {
    assert(whileHeldBy(SmotheringGrapple) == { takesDamage: true, blinded: true, suffocates: true }),
    assert(whileHeldBy(NoGrapple) == { takesDamage: false, blinded: false, suffocates: false }),
    assert(not(whileHeldBy(GrappleAgainstTeleporting).takesDamage)),
  }

  run onlySomeGrapplesPreventTeleporting = all {
    assert(canTeleport(NoGrapple)),
    assert(canTeleport(SmotheringGrapple)),
    assert(not(canTeleport(GrappleAgainstTeleporting))),
  }
}
