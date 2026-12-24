// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.WALL_AREA_SAVE_DAMAGE
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-wall-area-save-damage

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Wall of Fire": "When the wall appears,
//   each creature in its area makes a Dexterity saving throw, taking 5d8 Fire
//   damage on a failed save or half as much damage on a successful one."
// - Same entry: "One side of the wall, selected by you when you cast this
//   spell, deals 5d8 Fire damage to each creature that ends its turn within 10
//   feet of that side or inside the wall. A creature takes the same damage when
//   it enters the wall for the first time on a turn or ends its turn there. The
//   other side of the wall deals no damage."
// - Same entry: "The damage increases by 1d8 for each spell slot level above
//   4."
//
// Scope: one wall and one creature. The table says where the creature is as the
// wall appears, as it enters the wall and as it ends its turn, and rolls the
// dice.
// ASSUMPTIONS.md A152: entering the wall and ending a turn by it each deal the
// damage once a turn, so a creature that does both burns twice. The end of a
// turn inside the wall is one burn, though both sentences name it. The save as
// the wall appears is apart from both.

module spellWallAreaSaveDamage {
  type Wall =
    | WallGone
    | WallStanding

  type Place =
    | InsideWall
    | NearBurningSide
    | NearOtherSide
    | AwayFromWall

  type WallMoment =
    | WallAppears
    | CreatureMoves
    | CreatureEndsTurn
    | CreatureStartsTurn

  type Creature = {
    hitPoints: int,
    burnedOnEntryThisTurn: bool,
    burnedOnTurnEndThisTurn: bool,
  }

  pure def wallDamageDice(slotLevel: int): int = 5 + (slotLevel - 4)

  pure def saveIsDue(wall: Wall, moment: WallMoment, place: Place): bool =
    wall == WallStanding and moment == WallAppears and place == InsideWall

  // A move burns only when it takes the creature into the wall itself.
  pure def isExposed(moment: WallMoment, place: Place): bool =
    (moment == CreatureMoves and place == InsideWall) or
      (moment == CreatureEndsTurn and
        (place == InsideWall or place == NearBurningSide))

  pure def alreadyBurned(moment: WallMoment, creature: Creature): bool =
    match moment {
      | CreatureMoves => creature.burnedOnEntryThisTurn
      | CreatureEndsTurn => creature.burnedOnTurnEndThisTurn
      | _ => false
    }

  pure def burnIsDue(
    wall: Wall,
    moment: WallMoment,
    place: Place,
    creature: Creature
  ): bool =
    wall == WallStanding and
      isExposed(moment, place) and
      not(alreadyBurned(moment, creature))

  pure def savedDamage(succeeded: bool, damageRoll: int): int =
    if (succeeded) damageRoll / 2 else damageRoll

  pure def hitPointsAfter(hitPoints: int, damage: int): int =
    if (damage > hitPoints) 0 else hitPoints - damage

  // The save leaves the turn's burns unspent.
  pure def creatureAfterSave(
    creature: Creature,
    succeeded: bool,
    damageRoll: int
  ): Creature = {
    ...creature,
    hitPoints:
      hitPointsAfter(creature.hitPoints, savedDamage(succeeded, damageRoll)),
  }

  pure def creatureAfterMoment(
    wall: Wall,
    moment: WallMoment,
    place: Place,
    creature: Creature,
    damageRoll: int
  ): Creature =
    if (not(burnIsDue(wall, moment, place, creature))) creature
    else
      {
        hitPoints: hitPointsAfter(creature.hitPoints, damageRoll),
        burnedOnEntryThisTurn:
          creature.burnedOnEntryThisTurn or moment == CreatureMoves,
        burnedOnTurnEndThisTurn:
          creature.burnedOnTurnEndThisTurn or moment == CreatureEndsTurn,
      }

  pure def creatureOnNextTurn(creature: Creature): Creature =
    {
      ...creature,
      burnedOnEntryThisTurn: false,
      burnedOnTurnEndThisTurn: false,
    }
}
