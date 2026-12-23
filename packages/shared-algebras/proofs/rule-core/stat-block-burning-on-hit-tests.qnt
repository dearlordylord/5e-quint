// -*- mode: Bluespec; -*-
module statBlockBurningOnHitTests {
  import statBlockBurningOnHit.* from "./stat-block-burning-on-hit"

  pure val UNHARMED: CreatureState = { burning: false, prone: false, canHaveProne: true }
  pure val ALIGHT: CreatureState = { ...UNHARMED, burning: true }
  pure val ROLLS: FireEvent = RollsOnTheGround({ hasAction: true })

  run aCreatureOrAFlammableObjectStartsBurning = all {
    assert(hitStartsFire(AnyFlammableObject, CreatureTarget)),
    assert(hitStartsFire(FlammableObjectNotWornOrCarried, CreatureTarget)),
    assert(hitStartsFire(AnyFlammableObject, ObjectTarget({ flammable: true, wornOrCarried: true }))),
    assert(hitStartsFire(FlammableObjectNotWornOrCarried, ObjectTarget({ flammable: true, wornOrCarried: false }))),
  }

  run anotherObjectDoesNot = all {
    assert(not(hitStartsFire(AnyFlammableObject, ObjectTarget({ flammable: false, wornOrCarried: false })))),
    assert(not(hitStartsFire(FlammableObjectNotWornOrCarried, ObjectTarget({ flammable: true, wornOrCarried: true })))),
  }

  run onlyAHitStartsAFire = all {
    assert(creatureAfterAttack(UNHARMED, false) == UNHARMED),
    assert(creatureAfterAttack(UNHARMED, true) == ALIGHT),
  }

  run aSecondHitAddsNoFire = all {
    assert(creatureAfterAttack(ALIGHT, true) == ALIGHT),
    assert(greatestTurnStartFireDamage(creatureAfterAttack(ALIGHT, true)) == 4),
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
