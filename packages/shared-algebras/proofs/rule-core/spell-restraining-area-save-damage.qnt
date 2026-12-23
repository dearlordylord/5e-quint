// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.RESTRAINING_AREA_SAVE_DAMAGE
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-restraining-area-save-damage

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Black Tentacles": "For the duration,
//   these tentacles turn the ground in that area into Difficult Terrain."
// - Same entry: "Each creature in that area makes a Strength saving throw. On a
//   failed save, it takes 3d6 Bludgeoning damage, and it has the Restrained
//   condition until the spell ends. A creature also makes that save if it enters
//   the area or ends it turn there. A creature makes that save only once per
//   turn."
// - Same entry: "A Restrained creature can take an action to make a Strength
//   (Athletics) check against your spell save DC, ending the condition on itself
//   on a success."
//
// Scope: one area and one creature. The table says when the creature is in the
// area, enters it or ends its turn there, and rolls the dice.
// ASSUMPTIONS.md A142: the damage comes before the hold, so damage that ends the
// caster's Concentration leaves nothing to hold the creature.

module spellRestrainingAreaSaveDamage {
  type Area =
    | AreaGone
    | AreaPresent

  type AreaMoment =
    | AreaAppears
    | CreatureEnters
    | CreatureEndsTurn
    | CreatureStartsTurn

  type Creature = {
    hitPoints: int,
    heldByArea: bool,
    immuneToRestrained: bool,
    savedThisTurn: bool,
    actionLeft: bool,
  }

  pure def isDifficultTerrain(area: Area): bool = area == AreaPresent

  // Being held already doesn't spare the creature the save.
  pure def saveIsDue(area: Area, moment: AreaMoment, creature: Creature): bool =
    area == AreaPresent and
      moment != CreatureStartsTurn and
      not(creature.savedThisTurn)

  pure def damageTaken(succeeded: bool, damageRoll: int): int =
    if (succeeded) 0 else damageRoll

  pure def hitPointsAfter(hitPoints: int, damage: int): int =
    if (damage > hitPoints) 0 else hitPoints - damage

  // The area as it stands once the damage has been dealt.
  pure def areaAfterDamage(area: Area, damageEndsConcentration: bool): Area =
    if (damageEndsConcentration) AreaGone else area

  // A success leaves an earlier hold as it was.
  pure def isHeldAfter(
    areaAfter: Area,
    creature: Creature,
    succeeded: bool
  ): bool =
    areaAfter == AreaPresent and
      (creature.heldByArea or (not(succeeded) and not(creature.immuneToRestrained)))

  pure def creatureAfterSave(
    areaAfter: Area,
    creature: Creature,
    succeeded: bool,
    damageRoll: int
  ): Creature = {
    ...creature,
    hitPoints:
      hitPointsAfter(creature.hitPoints, damageTaken(succeeded, damageRoll)),
    heldByArea: isHeldAfter(areaAfter, creature, succeeded),
    savedThisTurn: true,
  }

  // Only the held creature can try, wherever it now is.
  pure def canTryEscape(creature: Creature): bool =
    creature.heldByArea and creature.actionLeft

  pure def creatureAfterEscapeAttempt(
    creature: Creature,
    checkTotal: int,
    spellSaveDc: int
  ): Creature =
    if (not(canTryEscape(creature))) creature
    else
      {
        ...creature,
        actionLeft: false,
        heldByArea: checkTotal < spellSaveDc,
      }

  // The hold lasts "until the spell ends", in the area or out of it.
  pure def creatureAfterSpellEnds(creature: Creature): Creature =
    { ...creature, heldByArea: false }

  pure def creatureOnNextTurn(creature: Creature): Creature =
    { ...creature, savedThisTurn: false, actionLeft: true }
}
