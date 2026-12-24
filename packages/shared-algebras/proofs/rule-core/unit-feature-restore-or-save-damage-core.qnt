// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.magic-action-restore-or-save-damage
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS

module unitFeatureRestoreOrSaveDamageCore {
  // RAW anchors:
  // - .references/srd-5.2.1/classes.md:2213-2223: Channel Divinity and Divine
  //   Spark: "Each time you use this class's Channel Divinity"; "Roll 1d8 and
  //   add your Wisdom modifier. You either restore Hit Points to the creature
  //   equal to that total or force the creature to make a Constitution saving
  //   throw"; half as much damage on a success, rounded down; 2d8, 3d8 and 4d8
  //   at Cleric levels 7, 13 and 18.
  // - .references/srd-5.2.1/playing-the-game.md:1156: "it's possible to deal 0
  //   damage but not negative damage."
  // - .references/srd-5.2.1/spells.md:4499, 4632: Ray of Enfeeblement subtracts
  //   a die from the user's damage rolls; Resistance reduces "the total damage
  //   taken" by a die.
  // - UBIQUITOUS_LANGUAGE.md: Hit Points, Saving Throw, Damage.

  type RestoreOrDamageEffect = RestoreHitPoints | DealDamage({ saveSucceeded: bool })

  type SparkedCreature = { hitPoints: int, hitPointMaximum: int }

  // The dice that others put on the damage, 0 where nobody did.
  type LoweringDice = { damageRollPenalty: int, damageReduction: int }

  // Each class that has a Channel Divinity has uses of its own.
  type ChannelDivinityUses = { cleric: int, paladin: int }

  pure def atLeastZero(amount: int): int = if (amount < 0) 0 else amount

  pure def atMost(amount: int, maximum: int): int = if (amount > maximum) maximum else amount

  pure def divineSparkDice(clericLevel: int): int =
    if (clericLevel >= 18) 4
    else if (clericLevel >= 13) 3
    else if (clericLevel >= 7) 2
    else 1

  pure def divineSparkTotal(rolled: int, wisdomModifier: int): int =
    atLeastZero(rolled + wisdomModifier)

  // The penalty is on the roll, so the save halves what it leaves. The
  // reduction is on the damage taken, so it comes after the save.
  pure def divineSparkDamage(total: int, saveSucceeded: bool, lowered: LoweringDice): int = {
    val penalized = atLeastZero(total - lowered.damageRollPenalty)
    val saved = if (saveSucceeded) penalized / 2 else penalized
    atLeastZero(saved - lowered.damageReduction)
  }

  pure def creatureAfterDivineSpark(
    creature: SparkedCreature,
    effect: RestoreOrDamageEffect,
    total: int,
    lowered: LoweringDice,
  ): SparkedCreature =
    match effect {
      | RestoreHitPoints => {
          ...creature,
          hitPoints: atMost(creature.hitPoints + total, creature.hitPointMaximum),
        }
      | DealDamage(damage) => {
          ...creature,
          hitPoints: atLeastZero(
            creature.hitPoints - divineSparkDamage(total, damage.saveSucceeded, lowered)
          ),
        }
    }

  pure def divineSparkIsOffered(uses: ChannelDivinityUses): bool = uses.cleric > 0

  pure def usesAfterDivineSpark(uses: ChannelDivinityUses): ChannelDivinityUses =
    { ...uses, cleric: uses.cleric - 1 }
}
