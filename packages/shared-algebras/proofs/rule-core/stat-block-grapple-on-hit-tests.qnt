// -*- mode: Bluespec; -*-
module statBlockGrappleOnHitTests {
  import statBlockGrappleOnHit.* from "./stat-block-grapple-on-hit"

  pure val MEDIUM = 2
  pure val LARGE = 3
  pure val HUGE = 4
  pure val GARGANTUAN = 5

  pure val CROCODILE_BITE = { sizeLimit: AtMostSize(LARGE), creatureLimit: 1, restrains: true }
  pure val CRAB_CLAW = { sizeLimit: AtMostSize(MEDIUM), creatureLimit: 2, restrains: false }
  pure val KRAKEN_TENTACLE = { sizeLimit: AnySize, creatureLimit: 10, restrains: true }

  pure val FREE_MEDIUM =
    { size: MEDIUM, grappled: false, immuneToGrappled: false, immuneToRestrained: false }

  run onlyAHitStartsAGrapple = all {
    assert(hitStartsGrapple(CROCODILE_BITE, AttackHit, FREE_MEDIUM)),
    assert(not(hitStartsGrapple(CROCODILE_BITE, AttackMissed, FREE_MEDIUM))),
  }

  run theSizeLimitDecides = all {
    assert(hitStartsGrapple(CROCODILE_BITE, AttackHit, { ...FREE_MEDIUM, size: LARGE })),
    assert(not(hitStartsGrapple(CROCODILE_BITE, AttackHit, { ...FREE_MEDIUM, size: HUGE }))),
    assert(hitStartsGrapple(KRAKEN_TENTACLE, AttackHit, { ...FREE_MEDIUM, size: GARGANTUAN })),
  }

  run aHeldOrImmuneTargetIsNotGrappled = all {
    assert(not(hitStartsGrapple(CROCODILE_BITE, AttackHit, { ...FREE_MEDIUM, grappled: true }))),
    assert(not(hitStartsGrapple(CROCODILE_BITE, AttackHit, { ...FREE_MEDIUM, immuneToGrappled: true }))),
  }

  run restrainedLastsAsLongAsTheGrapple = all {
    assert(restrainedByGrapple(CROCODILE_BITE, true, FREE_MEDIUM)),
    assert(not(restrainedByGrapple(CROCODILE_BITE, false, FREE_MEDIUM))),
    assert(not(restrainedByGrapple(CROCODILE_BITE, true, { ...FREE_MEDIUM, immuneToRestrained: true }))),
    assert(not(restrainedByGrapple(CRAB_CLAW, true, FREE_MEDIUM))),
  }

  run twoClawsHoldTwoCreatures = {
    val first = heldAfterAttack(Set(), 1, true)
    val second = heldAfterAttack(first, 2, true)
    all {
      assert(grapplingAttackMayTarget(first, CRAB_CLAW.creatureLimit, 2)),
      assert(second == Set(1, 2)),
      assert(grapplingAttackMayTarget(second, CRAB_CLAW.creatureLimit, 1)),
      assert(not(grapplingAttackMayTarget(second, CRAB_CLAW.creatureLimit, 3))),
    }
  }

  run theTailCannotTargetTheBittenCreature = {
    val held = heldAfterAttack(Set(), 1, true)
    all {
      assert(not(barredAttackMayTarget(held, 1))),
      assert(barredAttackMayTarget(held, 2)),
      assert(barredAttackMayTarget(heldAfterAttack(Set(), 1, false), 1)),
    }
  }
}
