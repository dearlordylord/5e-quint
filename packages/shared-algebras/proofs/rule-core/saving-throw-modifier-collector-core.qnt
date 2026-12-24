// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.SAVING_THROW.MODIFIER_COLLECTOR

// RAW trace:
// - .references/srd-5.2.1/rules-glossary.md#Dodge [Action]: "you make
//   Dexterity saving throws with Advantage. You lose these benefits if you have
//   the Incapacitated condition or if your Speed is 0."
// - .references/srd-5.2.1/rules-glossary.md#Restrained: "You have Disadvantage
//   on Dexterity saving throws."
// - .references/srd-5.2.1/rules-glossary.md#Paralyzed, #Petrified, #Stunned,
//   #Unconscious: "You automatically fail Strength and Dexterity saving
//   throws."
// - .references/srd-5.2.1/classes.md#Careful Spell: "A chosen creature
//   automatically succeeds on its saving throw against the spell". With
//   playing-the-game.md "Exceptions Supersede General Rules", that success
//   wins over a condition's automatic failure (ASSUMPTIONS.md A75).
// - .references/srd-5.2.1/spells.md#Blight: "A Plant creature automatically
//   fails the save." The spell names the creature type whose save fails; Careful
//   Spell's success still wins over it, as over a condition's (A75).
// - .references/srd-5.2.1/rules-glossary.md#Advantage and #Disadvantage, with
//   playing-the-game.md "D20 Tests": one source of each cancels, however many
//   there are. d20TestRollMode owns that combination.
// - .references/srd-5.2.1/rules-glossary.md#Unarmed Strike: Grapple and
//   Shove: "The target must succeed on a Strength or Dexterity saving throw
//   (it chooses which)".
// - .references/srd-5.2.1/monsters-A-Z.md#Archmage, Magic Resistance: "The
//   archmage has Advantage on saving throws against spells and other magical
//   effects." rules-glossary.md#Magical Effect says which effects are magical
//   (ASSUMPTIONS.md A136).
// - .references/srd-5.2.1/monsters-A-Z.md#Berserker, Bloodied Frenzy: "While
//   Bloodied, the berserker has Advantage on attack rolls and saving throws."
// - .references/srd-5.2.1/monsters-A-Z.md#Shadow, Sunlight Weakness: "While in
//   sunlight, the shadow has Disadvantage on D20 Tests." The table reports the
//   sunlight (ASSUMPTIONS.md A148).
// - .references/srd-5.2.1/monsters-A-Z.md#Hobgoblin Captain, Aura of
//   Authority: "the hobgoblin and its allies have Advantage on attack rolls
//   and saving throws". The Emanation aura core adds it as one more source.
// - Feature, spell and procedure sources (Rage's "Advantage on ... Strength
//   saving throws", Haste's "Advantage on Dexterity saving throws", Heightened
//   Spell's Disadvantage, Slow's "-2 penalty to ... Dexterity saving throws",
//   Warding Bond's "+1 bonus ... to saving throws", cover's "+2" and "+5 bonus
//   to ... Dexterity saving throws") reach the save as counted Advantage,
//   Disadvantage and bonuses.
//
// Scope: how the sources that reach one target's saving throw combine. Which
// feature, effect or procedure gives a source is owned by its own core; this
// core takes each as a flag or number.

module savingThrowModifierCollectorCore {
  import d20TestRollMode.* from "./d20-test-roll-mode"

  type SavingThrowAbility =
    | StrengthSave
    | DexteritySave
    | ConstitutionSave
    | IntelligenceSave
    | WisdomSave
    | CharismaSave

  type SavingThrowCircumstances = {
    ability: SavingThrowAbility,
    dodgeBenefit: bool,
    restrained: bool,
    // Paralyzed, Petrified, Stunned or Unconscious.
    failsStrengthAndDexteritySaves: bool,
    // The save's own procedure makes this target succeed: Careful Spell.
    succeedsAutomatically: bool,
    otherAdvantageSources: int,
    otherDisadvantageSources: int,
    bonuses: List[int],
  }

  type SavingThrowRequirement =
    | AutomaticallySucceededSave
    | AutomaticallyFailedSave
    | RolledSave({ mode: D20TestRollMode, bonus: int })

  pure def isStrengthOrDexterity(ability: SavingThrowAbility): bool =
    ability == StrengthSave or ability == DexteritySave

  pure def savingThrowRollModeSources(
    c: SavingThrowCircumstances,
  ): D20TestRollModeSources = {
    advantage:
      (c.ability == DexteritySave and c.dodgeBenefit)
        or c.otherAdvantageSources > 0,
    disadvantage:
      (c.ability == DexteritySave and c.restrained)
        or c.otherDisadvantageSources > 0,
  }

  pure def savingThrowBonus(c: SavingThrowCircumstances): int =
    c.bonuses.foldl(0, (total, bonus) => total + bonus)

  // What the table rolls for this target, or that it succeeds or fails
  // without a roll.
  pure def savingThrowRequirement(
    c: SavingThrowCircumstances,
  ): SavingThrowRequirement =
    if (c.succeedsAutomatically)
      AutomaticallySucceededSave
    else if (c.failsStrengthAndDexteritySaves and isStrengthOrDexterity(c.ability))
      AutomaticallyFailedSave
    else
      RolledSave({
        mode: d20TestRollModeFromSources(savingThrowRollModeSources(c)),
        bonus: savingThrowBonus(c),
      })

  // The requirement for a target with a trait that is one more source of
  // Advantage, on any ability, when it applies.
  pure def traitSavingThrowRequirement(
    c: SavingThrowCircumstances,
    applies: bool,
  ): SavingThrowRequirement =
    if (applies)
      savingThrowRequirement({
        ...c,
        otherAdvantageSources: c.otherAdvantageSources + 1,
      })
    else
      savingThrowRequirement(c)

  // The requirement for a target whose Stat Block, or whose form's, has Magic
  // Resistance: the save is against a spell or another magical effect.
  pure def magicResistantSavingThrowRequirement(
    c: SavingThrowCircumstances,
    againstMagicalEffect: bool,
  ): SavingThrowRequirement =
    traitSavingThrowRequirement(c, againstMagicalEffect)

  // The requirement for a target whose Stat Block gives Advantage on saving
  // throws while it is Bloodied, against anything.
  pure def bloodiedAdvantageSavingThrowRequirement(
    c: SavingThrowCircumstances,
    bloodied: bool,
  ): SavingThrowRequirement =
    traitSavingThrowRequirement(c, bloodied)

  // The requirement for a target whose Stat Block gives Disadvantage on every
  // D20 Test while it is in sunlight.
  pure def sunlightWeakSavingThrowRequirement(
    c: SavingThrowCircumstances,
    inSunlight: bool,
  ): SavingThrowRequirement =
    savingThrowRequirement(
      if (inSunlight) { ...c, otherDisadvantageSources: c.otherDisadvantageSources + 1 } else c
    )

  // The requirement when the spell itself makes this target fail its save
  // (Blight against a Plant): an automatic failure, unless the save's own
  // procedure makes the target succeed.
  pure def spellSavingThrowRequirement(
    c: SavingThrowCircumstances,
    spellFailsTargetSave: bool,
  ): SavingThrowRequirement =
    if (spellFailsTargetSave and not(c.succeedsAutomatically))
      AutomaticallyFailedSave
    else
      savingThrowRequirement(c)

  // A Grapple or Shove target chooses between these two saves, each with what
  // reaches it.
  pure def strengthOrDexterityChoices(
    c: SavingThrowCircumstances,
  ): List[SavingThrowRequirement] = [
    savingThrowRequirement({ ...c, ability: StrengthSave }),
    savingThrowRequirement({ ...c, ability: DexteritySave }),
  ]

  // The target can succeed only if one of its choices is rolled.
  pure def strengthOrDexteritySaveCanSucceed(c: SavingThrowCircumstances): bool =
    foldl(
      strengthOrDexterityChoices(c),
      false,
      (rolledChoiceFound, requirement) =>
        rolledChoiceFound or requirement != AutomaticallyFailedSave,
    )
}
