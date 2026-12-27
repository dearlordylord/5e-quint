// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.SUGGESTED_ACTIVITY BATTLE.SPELL.DISPEL_MAGIC_ONGOING_SPELL_ENDING
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-suggested-activity spell.invocation-ongoing-spell-ending

module spellSuggestedActivity {
  // SRD 5.2.1 spells.md, Suggestion: "The target must succeed on a Wisdom
  // saving throw or have the Charmed condition for the duration or until you
  // or your allies deal damage to the target." `Free` is a creature the spell
  // isn't on.
  type Suggestion =
    | Free
    | Pursuing({ minutesLeft: int })

  // "Concentration, up to 8 hours", with any slot.
  pure val SUGGESTION_MINUTES = 480

  // "One creature you can see within range that can hear and understand you."
  // A Deafened creature can't hear.
  type Addressee = {
    seenByCaster: bool,
    deafened: bool,
    hearsAndUnderstands: bool
  }

  pure def canBeAddressed(creature: Addressee): bool = and {
    creature.seenByCaster,
    not(creature.deafened),
    creature.hearsAndUnderstands
  }

  pure def cast(saveSucceeds: bool, immuneToCharmed: bool): Suggestion =
    if (saveSucceeds or immuneToCharmed) Free
    else Pursuing({ minutesLeft: SUGGESTION_MINUTES })

  pure def isCharmed(suggestion: Suggestion): bool =
    match suggestion {
      | Free => false
      | Pursuing(_) => true
    }

  // The spell has one target, so the caster concentrates while it is Charmed.
  pure def casterConcentrates(suggestion: Suggestion): bool = isCharmed(suggestion)

  type DamageSource = Caster | AllyOfCaster | AnyoneElse

  pure def afterDamage(suggestion: Suggestion, source: DamageSource, damage: int): Suggestion =
    if (damage > 0 and source != AnyoneElse) Free else suggestion

  // "If the suggested activity can be completed in a shorter time, the spell
  // ends for the target upon completing it." The table says when.
  pure def afterActivity(suggestion: Suggestion, completed: bool): Suggestion =
    if (completed) Free else suggestion

  // SRD 5.2.1 spells.md, Dispel Magic: "Any ongoing spell of level 3 or lower on
  // the target ends. For each ongoing spell of level 4 or higher on the target,
  // make an ability check using your spellcasting ability (DC 10 plus that
  // spell's level)." With a higher slot, a spell up to the slot's level ends.
  pure def dispelAsksForCheck(spellLevel: int, slotLevel: int): bool = spellLevel > slotLevel

  pure def dispelCheckDc(spellLevel: int): int = 10 + spellLevel

  pure def afterDispel(
    suggestion: Suggestion,
    spellLevel: int,
    slotLevel: int,
    checkTotal: int
  ): Suggestion =
    if (dispelAsksForCheck(spellLevel, slotLevel) and checkTotal < dispelCheckDc(spellLevel)) suggestion
    else Free

  pure def afterMinutes(suggestion: Suggestion, minutes: int): Suggestion =
    match suggestion {
      | Free => Free
      | Pursuing(state) =>
          if (state.minutesLeft > minutes) Pursuing({ minutesLeft: state.minutesLeft - minutes })
          else Free
    }
}
