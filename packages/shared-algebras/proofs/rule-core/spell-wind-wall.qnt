// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.WIND_WALL
// KERNEL-COVERAGE: qnt-owner BATTLE.ATTACK.PROJECTILE_DEFLECTION
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-wind-wall

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Wind Wall": "When the wall appears, each
//   creature in its area makes a Strength saving throw, taking 4d8 Bludgeoning
//   damage on a failed save or half as much damage on a successful one."
// - Same entry: "Arrows, bolts, and other ordinary projectiles launched at
//   targets behind the wall are deflected upward and miss automatically."
//
// Scope: one wall, one creature, and one attack roll. The table says where the
// creature is as the wall appears, whether an attack's target is behind the
// wall and whether its projectile is ordinary, and rolls the dice.
// ASSUMPTIONS.md A155: a deflected attack still makes its attack roll, which
// misses whatever it shows. As after any miss, a die can be added to the roll;
// here it mends nothing. A feature that turns a miss into a hit still does.

module spellWindWall {
  type Wall =
    | WallGone
    | WallStanding

  type WallMoment =
    | WallAppears
    | CreatureMoves
    | CreatureEndsTurn

  type AttackDelivery =
    | MeleeAttack
    | OrdinaryProjectile
    | OtherProjectile

  type Attack = {
    delivery: AttackDelivery,
    targetBehindWall: bool,
    naturalD20: int,
    total: int,
    armorClass: int,
  }

  pure def windDamageDice(_slotLevel: int): int = 4

  pure def saveIsDue(wall: Wall, moment: WallMoment, insideWall: bool): bool =
    wall == WallStanding and moment == WallAppears and insideWall

  pure def savedDamage(succeeded: bool, damageRoll: int): int =
    if (succeeded) damageRoll / 2 else damageRoll

  pure def isDeflected(wall: Wall, attack: Attack): bool =
    wall == WallStanding and
      attack.delivery == OrdinaryProjectile and
      attack.targetBehindWall

  pure def rollHits(attack: Attack): bool =
    attack.naturalD20 == 20 or
      (attack.naturalD20 != 1 and attack.total >= attack.armorClass)

  pure def attackHits(wall: Wall, attack: Attack): bool =
    not(isDeflected(wall, attack)) and rollHits(attack)

  // classes.md, "Bardic Inspiration": "when the creature fails a D20 Test, the
  // creature can roll the Bardic Inspiration die".
  pure def addedDieIsOffered(wall: Wall, attack: Attack): bool =
    not(attackHits(wall, attack))

  pure def hitsAfterReplacement(
    wall: Wall,
    attack: Attack,
    missBecomesHit: bool
  ): bool =
    attackHits(wall, attack) or missBecomesHit
}
