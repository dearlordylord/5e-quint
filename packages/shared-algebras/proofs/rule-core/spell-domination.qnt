// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.DOMINATION
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-domination

module spellDomination {
  // SRD 5.2.1 spells.md, Dominate Beast: "One Beast you can see within range
  // must succeed on a Wisdom saving throw or have the Charmed condition for
  // the duration." `Free` is a creature the spell isn't on.
  type Domination =
    | Free
    | Dominated({ minutesLeft: int })

  // "Your Concentration can last longer with a spell slot of level 5 (up to
  // 10 minutes), 6 (up to 1 hour), or 7+ (up to 8 hours)."
  pure def dominationMinutes(slotLevel: int): int =
    if (slotLevel >= 7) 480
    else if (slotLevel >= 6) 60
    else if (slotLevel >= 5) 10
    else 1

  type SaveOccasion = AgainstTheCast | AfterDamage

  // "The target has Advantage on the save if you or your allies are fighting
  // it": the save against the cast, not the ones damage brings.
  pure def saveHasAdvantage(occasion: SaveOccasion, targetIsFought: bool): bool =
    occasion == AgainstTheCast and targetIsFought

  pure def cast(slotLevel: int, saveSucceeds: bool): Domination =
    if (saveSucceeds) Free
    else Dominated({ minutesLeft: dominationMinutes(slotLevel) })

  pure def isCharmed(domination: Domination): bool =
    match domination {
      | Free => false
      | Dominated(_) => true
    }

  // "Whenever the target takes damage, it repeats the save, ending the spell
  // on itself on a success."
  pure def damageSaveAsked(domination: Domination, damage: int): bool =
    isCharmed(domination) and damage > 0

  pure def afterDamage(domination: Domination, damage: int, saveSucceeds: bool): Domination =
    if (damageSaveAsked(domination, damage) and saveSucceeds) Free else domination

  pure def afterMinutes(domination: Domination, minutes: int): Domination =
    match domination {
      | Free => Free
      | Dominated(state) =>
          if (state.minutesLeft > minutes) Dominated({ minutesLeft: state.minutesLeft - minutes })
          else Free
    }

  // The caster concentrates for as long as the spell is on its one target.
  pure def casterConcentrates(domination: Domination): bool = isCharmed(domination)

  pure def afterConcentrationEnds(_domination: Domination): Domination = Free
}
