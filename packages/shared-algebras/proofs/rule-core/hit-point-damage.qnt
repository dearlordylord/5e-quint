// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner SHARED.HIT_POINTS.POSITIVE_DAMAGE

module hitPointDamage {
  type CreatureKind = PlayerCharacter | MonsterCreature

  type CreatureVitals = {
    kind: CreatureKind,
    hitPoints: int,
    hitPointMaximum: int,
    temporaryHitPoints: int,
    dead: bool,
    unconscious: bool,
  }

  type DamageResult = {
    vitals: CreatureVitals,
    damageToHitPoints: int,
    remainingDamageAtZero: int,
  }

  pure def nonnegative(n: int): int =
    if (n < 0) 0 else n

  // rules-glossary.md, Concentration, "Damage": "The DC equals 10 or half the
  // damage taken (round down), whichever number is higher, up to a maximum DC
  // of 30."
  pure def concentrationSavingThrowDc(effectiveDamage: int): int = {
    val halfDamage = effectiveDamage / 2
    val rawDc = if (halfDamage > 10) halfDamage else 10
    if (rawDc > 30) 30 else rawDc
  }

  pure def clampHitPoints(hitPoints: int, hitPointMaximum: int): int =
    if (hitPoints < 0) 0
    else if (hitPoints > hitPointMaximum) hitPointMaximum
    else hitPoints

  // playing-the-game.md, "Instant Death": "A creature dies if its Hit Point
  // maximum reaches 0." So a maximum of 0 is legal only for a dead creature;
  // a living one always has a positive maximum. No transition here lowers a
  // maximum: the effects that drain one aren't modeled yet.
  pure def legalVitals(vitals: CreatureVitals): bool = all {
    vitals.hitPointMaximum >= 0,
    not(vitals.dead) implies vitals.hitPointMaximum > 0,
    vitals.hitPoints >= 0,
    vitals.hitPoints <= vitals.hitPointMaximum,
    vitals.temporaryHitPoints >= 0,
    vitals.dead implies vitals.hitPoints == 0,
    (vitals.kind == MonsterCreature and vitals.hitPoints == 0) implies vitals.dead,
    (vitals.kind == PlayerCharacter and vitals.hitPoints == 0 and not(vitals.dead)) implies vitals.unconscious,
  }

  pure def canApplyResolvedDamageToPositiveHitPoints(vitals: CreatureVitals): bool =
    legalVitals(vitals) and (vitals.dead or vitals.hitPoints > 0)

  // playing-the-game.md, "They Don't Stack": "If you have Temporary Hit Points
  // and receive more of them, you decide whether to keep the ones you have or to
  // gain the new ones." The choice exists only while some are held; with none
  // there is nothing to keep, so the creature gains the new ones whatever the
  // choice says.
  pure def chooseTemporaryHitPointPool(
    existingTemporaryHitPoints: int,
    newTemporaryHitPoints: int,
    chooseNewTemporaryHitPoints: bool
  ): int =
    if (existingTemporaryHitPoints <= 0 or chooseNewTemporaryHitPoints) newTemporaryHitPoints
    else existingTemporaryHitPoints

  pure def absorbTemporaryHitPoints(vitals: CreatureVitals, damage: int): int =
    if (damage > vitals.temporaryHitPoints) vitals.temporaryHitPoints else damage

  pure def applyResolvedDamageToPositiveHitPoints(vitals: CreatureVitals, rawDamage: int): DamageResult =
    if (vitals.dead) {
      vitals: vitals,
      damageToHitPoints: 0,
      remainingDamageAtZero: 0,
    } else {
      val resolvedDamage = nonnegative(rawDamage)
      val absorbedByTemporaryHitPoints = absorbTemporaryHitPoints(vitals, resolvedDamage)
      val damageToHitPoints = resolvedDamage - absorbedByTemporaryHitPoints
      val remainingDamageAtZero =
        if (damageToHitPoints > vitals.hitPoints) damageToHitPoints - vitals.hitPoints else 0
      val nextHitPoints = clampHitPoints(vitals.hitPoints - damageToHitPoints, vitals.hitPointMaximum)
      val dropsToZero = vitals.hitPoints > 0 and nextHitPoints == 0
      val instantDeath =
        dropsToZero
          and vitals.kind == PlayerCharacter
          and remainingDamageAtZero >= vitals.hitPointMaximum
      val nextDead =
        vitals.dead
          or (vitals.kind == MonsterCreature and nextHitPoints == 0)
          or instantDeath
      val nextUnconscious =
        vitals.unconscious
          or (dropsToZero and vitals.kind == PlayerCharacter and not(instantDeath))
      {
        vitals: {
          kind: vitals.kind,
          hitPoints: nextHitPoints,
          hitPointMaximum: vitals.hitPointMaximum,
          temporaryHitPoints: vitals.temporaryHitPoints - absorbedByTemporaryHitPoints,
          dead: nextDead,
          unconscious: nextUnconscious,
        },
        damageToHitPoints: damageToHitPoints,
        remainingDamageAtZero: remainingDamageAtZero,
      }
    }
}
