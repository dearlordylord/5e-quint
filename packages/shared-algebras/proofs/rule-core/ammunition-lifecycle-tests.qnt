// -*- mode: Bluespec; -*-
module ammunitionLifecycleTests {
  import ammunitionLifecycle.* from "./ammunition-lifecycle"

  pure val arrow = nonmagicalAmmunition(ArrowAmmunition)
  pure val bolt = nonmagicalAmmunition(BoltAmmunition)
  pure val bullet = nonmagicalAmmunition(BulletAmmunition)
  pure val needle = nonmagicalAmmunition(NeedleAmmunition)
  pure val slingBullet = nonmagicalAmmunition(SlingBulletAmmunition)
  pure val plusOneArrow = { ...arrow, magicBonus: 1 }

  pure val arrowStock = { piece: arrow, remaining: 2 }
  pure val slingBulletStock = { piece: slingBullet, remaining: 1 }
  pure val boltStock = { piece: bolt, remaining: 1 }

  run ammunitionAvailabilityAndExactSpend = all {
    assert(ammunitionAttackAvailable(arrowStock, arrow)),
    assert(ammunitionAttackAvailable(boltStock, bolt)),
    assert(
      ammunitionRemaining(
        ammunitionAfterAcceptedAttack(arrowStock, arrow),
        arrow,
      ) == 1
    ),
    assert(
      ammunitionRemaining(
        ammunitionAfterAcceptedAttack(boltStock, arrow),
        bolt,
      ) == 1
    ),
    assert(
      not(ammunitionAttackAvailable(
        { piece: arrow, remaining: 0 },
        arrow,
      ))
    ),
  }

  run eachMagicBonusIsItsOwnStock = {
    val plusOneArrows = { piece: plusOneArrow, remaining: 1 }
    all {
      assert(ammunitionAttackAvailable(plusOneArrows, plusOneArrow)),
      assert(not(ammunitionAttackAvailable(plusOneArrows, arrow))),
      assert(not(ammunitionAttackAvailable(arrowStock, plusOneArrow))),
      assert(ammunitionAfterAcceptedAttack(plusOneArrows, plusOneArrow).remaining == 0),
      assert(ammunitionAfterAcceptedAttack(plusOneArrows, arrow) == plusOneArrows),
      assert(ammunitionAfterAcceptedAttack(arrowStock, plusOneArrow) == arrowStock),
      assert(not(legalAmmunitionStock({ ...plusOneArrows, piece: { ...arrow, magicBonus: 4 } }))),
    }
  }

  run everyAmmunitionKindUsesTheSameScalarLifecycle = all {
    assert(ammunitionAttackAvailable({ piece: arrow, remaining: 1 }, arrow)),
    assert(ammunitionAttackAvailable({ piece: bolt, remaining: 1 }, bolt)),
    assert(ammunitionAttackAvailable({ piece: bullet, remaining: 1 }, bullet)),
    assert(ammunitionAttackAvailable({ piece: needle, remaining: 1 }, needle)),
    assert(ammunitionAttackAvailable({ piece: slingBullet, remaining: 1 }, slingBullet)),
    assert(ammunitionAfterAcceptedAttack({ piece: arrow, remaining: 1 }, arrow).remaining == 0),
    assert(ammunitionAfterAcceptedAttack({ piece: bolt, remaining: 1 }, bolt).remaining == 0),
    assert(ammunitionAfterAcceptedAttack({ piece: bullet, remaining: 1 }, bullet).remaining == 0),
    assert(ammunitionAfterAcceptedAttack({ piece: needle, remaining: 1 }, needle).remaining == 0),
    assert(ammunitionAfterAcceptedAttack({ piece: slingBullet, remaining: 1 }, slingBullet).remaining == 0),
  }

  run ammunitionAttackNeedsAFreeHandToLoad = all {
    assert(ammunitionAttackReady(slingBulletStock, slingBullet, OneHandedLoadingHand(AmmunitionHandFree))),
    assert(not(ammunitionAttackReady(slingBulletStock, slingBullet, OneHandedLoadingHand(AmmunitionHandOccupied)))),
    assert(ammunitionAttackReady(slingBulletStock, slingBullet, StatBlockHandsNotStated)),
    assert(
      not(ammunitionAttackReady(
        { piece: slingBullet, remaining: 0 },
        slingBullet,
        OneHandedLoadingHand(AmmunitionHandFree),
      ))
    ),
  }

  run twoHandedAmmunitionUsesTheHandsHoldingThatWeapon = all {
    assert(ammunitionAttackReady(arrowStock, arrow,
      TwoHandedOperatingHands({ left: AmmunitionHandHoldsAttackingWeapon, right: AmmunitionHandHoldsAttackingWeapon }))),
    assert(ammunitionAttackReady(arrowStock, arrow,
      TwoHandedOperatingHands({ left: AmmunitionHandFree, right: AmmunitionHandHoldsAttackingWeapon }))),
    assert(not(ammunitionAttackReady(arrowStock, arrow,
      TwoHandedOperatingHands({ left: AmmunitionHandOccupied, right: AmmunitionHandHoldsAttackingWeapon })))),
    assert(not(ammunitionAttackReady(arrowStock, arrow,
      TwoHandedOperatingHands({ left: AmmunitionHandHoldsAttackingWeapon, right: AmmunitionHandOccupied })))),
    assert(not(ammunitionAttackReady(arrowStock, arrow,
      TwoHandedOperatingHands({ left: AmmunitionHandFree, right: AmmunitionHandFree })))),
    assert(not(ammunitionAttackReady(arrowStock, arrow, AttackingWeaponGripUnavailable))),
    assert(not(ammunitionAttackReady(slingBulletStock, slingBullet,
      OneHandedLoadingHand(AmmunitionHandHoldsAttackingWeapon)))),
  }

}
