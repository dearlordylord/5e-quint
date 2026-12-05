module unitFeatureWeaponDamageProofFixtures {
  pure val weaponDamageProofFixtures = Set(
    { usedBefore: false, criticalHit: false, chooseSecond: false, damage: 5, dice: 1 },
    { usedBefore: false, criticalHit: false, chooseSecond: true, damage: 11, dice: 1 },
    { usedBefore: false, criticalHit: true, chooseSecond: false, damage: 7, dice: 2 },
    { usedBefore: false, criticalHit: true, chooseSecond: true, damage: 15, dice: 2 },
    { usedBefore: true, criticalHit: false, chooseSecond: false, damage: 7, dice: 1 },
    { usedBefore: true, criticalHit: true, chooseSecond: false, damage: 9, dice: 2 },
  )
}
