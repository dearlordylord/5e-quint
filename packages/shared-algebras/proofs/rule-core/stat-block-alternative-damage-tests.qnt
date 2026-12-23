// -*- mode: Bluespec; -*-
module statBlockAlternativeDamageTests {
  import statBlockStraightMovementRider.* from "./stat-block-straight-movement-rider"
  import statBlockAlternativeDamage.* from "./stat-block-alternative-damage"

  pure val INSECT_BITES = {
    printed: { dice: 2, flat: 1 },
    alternative: { dice: 1, flat: 1 },
    condition: SourceIsBloodied,
  }
  pure val HAWK_BEAK = {
    printed: { dice: 1, flat: 2 },
    alternative: { dice: 1, flat: 3 },
    condition: TargetIsBloodied,
  }
  pure val GOAT_RAM = {
    printed: { dice: 0, flat: 1 },
    alternative: { dice: 1, flat: 0 },
    condition: SourceMovedStraight(20),
  }
  pure val MIMIC_BITE = {
    printed: { dice: 1, flat: 3 },
    alternative: { dice: 2, flat: 3 },
    condition: TargetIsGrappledBySource,
  }

  pure val UNHURT = {
    source: { current: 19, maximum: 19 },
    target: TargetCreature({ current: 12, maximum: 12 }),
    targetGrappledBySource: false,
    move: NoStraightMove,
  }

  run aBloodiedSourceDealsTheAlternative = all {
    assert(damageAmountAfterAttack(INSECT_BITES, UNHURT, AttackHit) == INSECT_BITES.printed),
    assert(
      damageAmountAfterAttack(
        INSECT_BITES, { ...UNHURT, source: { current: 9, maximum: 19 } }, AttackHit
      ) == INSECT_BITES.alternative
    ),
  }

  run halfTheHitPointsIsBloodiedAndMoreIsNot = all {
    assert(isBloodied({ current: 6, maximum: 12 })),
    assert(not(isBloodied({ current: 7, maximum: 12 }))),
    assert(isBloodied({ current: 9, maximum: 19 })),
    assert(not(isBloodied({ current: 10, maximum: 19 }))),
  }

  run onlyABloodiedTargetCreatureCounts = all {
    assert(damageAmountAfterAttack(HAWK_BEAK, UNHURT, AttackHit) == HAWK_BEAK.printed),
    assert(
      damageAmountAfterAttack(
        HAWK_BEAK, { ...UNHURT, target: TargetCreature({ current: 6, maximum: 12 }) }, AttackHit
      ) == HAWK_BEAK.alternative
    ),
    assert(
      damageAmountAfterAttack(HAWK_BEAK, { ...UNHURT, target: TargetObject }, AttackHit)
        == HAWK_BEAK.printed
    ),
  }

  run aLongEnoughStraightMoveDealsTheAlternative = all {
    assert(
      damageAmountAfterAttack(GOAT_RAM, { ...UNHURT, move: MovedStraightTowardTarget(20) }, AttackHit)
        == GOAT_RAM.alternative
    ),
    assert(
      damageAmountAfterAttack(GOAT_RAM, { ...UNHURT, move: MovedStraightTowardTarget(19) }, AttackHit)
        == GOAT_RAM.printed
    ),
  }

  run aTargetTheSourceGrapplesTakesTheAlternative = all {
    assert(damageAmountAfterAttack(MIMIC_BITE, UNHURT, AttackHit) == MIMIC_BITE.printed),
    assert(
      damageAmountAfterAttack(MIMIC_BITE, { ...UNHURT, targetGrappledBySource: true }, AttackHit)
        == MIMIC_BITE.alternative
    ),
  }

  run aCriticalHitDoublesTheDiceOfTheAmountDealt = all {
    assert(damageAmountAfterAttack(INSECT_BITES, UNHURT, AttackCriticallyHit) == { dice: 4, flat: 1 }),
    assert(
      damageAmountAfterAttack(
        INSECT_BITES, { ...UNHURT, source: { current: 9, maximum: 19 } }, AttackCriticallyHit
      ) == { dice: 2, flat: 1 }
    ),
  }

  run aMissDealsNothing = all {
    assert(damageAmountAfterAttack(INSECT_BITES, UNHURT, AttackMissed) == { dice: 0, flat: 0 }),
  }
}
