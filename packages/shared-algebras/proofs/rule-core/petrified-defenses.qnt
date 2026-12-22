// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.CONDITION.PETRIFIED_DEFENSES

// RAW anchors:
// - rules-glossary.md, Petrified: "Resist Damage. You have Resistance to all
//   damage. Poison Immunity. You have Immunity to the Poisoned condition."
// - rules-glossary.md, Immunity: "it doesn't affect you in any way."
// - playing-the-game.md, Resistance and Vulnerability: "Multiple instances of
//   Resistance or Vulnerability that affect the same damage type count as only
//   one instance."
// - ASSUMPTIONS.md A120: a Poisoned condition from before affects the creature
//   again once it is no longer Petrified, if it still lasts.
module petrifiedDefenses {
  type PetrifiedCreature = {
    petrified: bool,
    otherResistance: bool,
    poisonedStored: bool,
    otherPoisonedImmunity: bool,
  }

  pure def resistsDamage(creature: PetrifiedCreature): bool =
    creature.petrified or creature.otherResistance

  pure def damageAfterResistance(creature: PetrifiedCreature, damage: int): int =
    if (resistsDamage(creature)) damage / 2 else damage

  pure def immuneToPoisoned(creature: PetrifiedCreature): bool =
    creature.petrified or creature.otherPoisonedImmunity

  pure def afterPoisonedApplied(creature: PetrifiedCreature): PetrifiedCreature =
    if (immuneToPoisoned(creature)) creature else { ...creature, poisonedStored: true }

  pure def afterPetrifiedEnds(creature: PetrifiedCreature): PetrifiedCreature =
    { ...creature, petrified: false }

  pure def isPoisoned(creature: PetrifiedCreature): bool =
    creature.poisonedStored and not(immuneToPoisoned(creature))
}
