// -*- mode: Bluespec; -*-
module statBlockBurningOnHitTests {
  import statBlockBurningOnHit.* from "./stat-block-burning-on-hit"

  pure val BURN: FireRider = { creaturesAreUnaffected: false, objects: AnyFlammableObject }
  pure val TOUCH: FireRider = { ...BURN, objects: FlammableObjectNotWornOrCarried }
  pure val HURL_FLAME: FireRider = { ...TOUCH, creaturesAreUnaffected: true }
  pure val UNHARMED: CreatureState = { burning: false, prone: false, canHaveProne: true }
  pure val ALIGHT: CreatureState = { ...UNHARMED, burning: true }
  pure val ROLLS: FireEvent = RollsOnTheGround({ hasAction: true })

  run aCreatureOrAFlammableObjectStartsBurning = all {
    assert(hitStartsFire(BURN, CreatureTarget)),
    assert(hitStartsFire(TOUCH, CreatureTarget)),
    assert(hitStartsFire(BURN, ObjectTarget({ flammable: true, wornOrCarried: true }))),
    assert(hitStartsFire(TOUCH, ObjectTarget({ flammable: true, wornOrCarried: false }))),
  }

  run anotherObjectDoesNot = all {
    assert(not(hitStartsFire(BURN, ObjectTarget({ flammable: false, wornOrCarried: false })))),
    assert(not(hitStartsFire(TOUCH, ObjectTarget({ flammable: true, wornOrCarried: true })))),
  }

  run anAttackThatNamesAnObjectOnlyBurnsNoCreature = all {
    assert(not(hitStartsFire(HURL_FLAME, CreatureTarget))),
    assert(creatureAfterAttack(HURL_FLAME, UNHARMED, true) == UNHARMED),
    assert(creatureAfterAttack(HURL_FLAME, ALIGHT, true) == ALIGHT),
    assert(hitStartsFire(HURL_FLAME, ObjectTarget({ flammable: true, wornOrCarried: false }))),
    assert(not(hitStartsFire(HURL_FLAME, ObjectTarget({ flammable: true, wornOrCarried: true })))),
  }

  run onlyAHitStartsAFire = all {
    assert(creatureAfterAttack(BURN, UNHARMED, false) == UNHARMED),
    assert(creatureAfterAttack(BURN, UNHARMED, true) == ALIGHT),
  }

  run aSecondHitAddsNoFire = all {
    assert(creatureAfterAttack(BURN, ALIGHT, true) == ALIGHT),
    assert(greatestTurnStartFireDamage(creatureAfterAttack(BURN, ALIGHT, true)) == 4),
    assert(greatestTurnStartFireDamage(UNHARMED) == 0),
  }

  run rollingPutsTheFireOutAndLeavesProne = all {
    assert(creatureAfterEvent(ALIGHT, ROLLS) == { ...ALIGHT, burning: false, prone: true }),
    assert(creatureAfterEvent({ ...ALIGHT, prone: true }, ROLLS) == { ...ALIGHT, burning: false, prone: true }),
  }

  run rollingNeedsAnActionAndTheProneCondition = all {
    assert(creatureAfterEvent(ALIGHT, RollsOnTheGround({ hasAction: false })) == ALIGHT),
    assert(creatureAfterEvent({ ...ALIGHT, canHaveProne: false }, ROLLS) == { ...ALIGHT, canHaveProne: false }),
    assert(creatureAfterEvent(UNHARMED, ROLLS) == UNHARMED),
  }

  run dousingPutsTheFireOutOnly = all {
    assert(creatureAfterEvent(ALIGHT, DousedSubmergedOrSuffocated) == UNHARMED),
    assert(creatureAfterEvent({ ...ALIGHT, canHaveProne: false }, DousedSubmergedOrSuffocated) == { ...UNHARMED, canHaveProne: false }),
  }
}
