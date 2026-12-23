// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.CURSE_EFFECTS
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-bestow-curse

module spellCurseCore {
  import combiningSpellEffectsCore.* from "./combining-spell-effects-core"
  import savingThrowModifierCollectorCore.* from "./saving-throw-modifier-collector-core"

  // SRD 5.2.1 spells.md, Bestow Curse: "Choose one ability. The target has
  // Disadvantage on ability checks and saving throws made with that ability",
  // "The target has Disadvantage on attack rolls against you" and "In combat,
  // the target must succeed on a Wisdom saving throw at the start of each of
  // its turns or be forced to take the Dodge action on that turn", and "If you
  // deal damage to the target with an attack roll or a spell, the target takes
  // an extra 1d8 Necrotic damage".
  type SpellCurse =
    | AbilityCurse(SavingThrowAbility)
    | AttacksAgainstCasterCurse
    | TurnStartDodgeCurse
    | ExtraDamageFromCasterCurse

  // One casting's curse on a creature. A creature's curses are in the order
  // they began.
  type CurseCasting = { spellCombiningKey: str, caster: int, curse: SpellCurse }

  // No curse is more potent than another, so of one spell's castings the most
  // recent applies.
  pure def curseApplies(castings: List[CurseCasting], index: int): bool =
    appliesAmongCastings(
      range(0, castings.length()).foldl([], (all_castings, position) =>
        all_castings.append({
          spellCombiningKey: castings[position].spellCombiningKey,
          potency: wholePotency(0),
        })),
      index
    )

  pure def cursedRollsWithAbility(castings: List[CurseCasting], ability: SavingThrowAbility): bool =
    castings.indices().exists(index =>
      curseApplies(castings, index) and castings[index].curse == AbilityCurse(ability))

  pure def cursedAttacksAgainst(castings: List[CurseCasting], target: int): bool =
    castings.indices().exists(index => and {
      curseApplies(castings, index),
      castings[index].curse == AttacksAgainstCasterCurse,
      castings[index].caster == target,
    })

  // The save is asked only of a creature that can take the Dodge action.
  pure def turnStartSaveAsked(castings: List[CurseCasting], canTakeAction: bool): bool =
    canTakeAction and castings.indices().exists(index =>
      curseApplies(castings, index) and castings[index].curse == TurnStartDodgeCurse)

  pure def forcedToDodge(castings: List[CurseCasting], canTakeAction: bool, saveSucceeds: bool): bool =
    turnStartSaveAsked(castings, canTakeAction) and not(saveSucceeds)

  pure def takesExtraDamageFrom(castings: List[CurseCasting], dealer: int): bool =
    castings.indices().exists(index => and {
      curseApplies(castings, index),
      castings[index].curse == ExtraDamageFromCasterCurse,
      castings[index].caster == dealer,
    })

  // The creature takes the curse's roll on top of the damage of the attack or
  // spell, once that has been halved by a save or reduced, and only if any of
  // it is left.
  pure def damageWithCurse(castings: List[CurseCasting], dealer: int, damage: int, curseRoll: int): int =
    if (damage > 0 and takesExtraDamageFrom(castings, dealer)) damage + curseRoll else damage

  // SRD 5.2.1 spells.md, Bestow Curse, Using a Higher-Level Spell Slot.
  type CurseDuration =
    | ConcentrationMinutes(int)
    | DurationHours(int)
    | UntilDispelled

  pure def curseDuration(slotLevel: int): CurseDuration =
    if (slotLevel >= 9) UntilDispelled
    else if (slotLevel >= 7) DurationHours(24)
    else if (slotLevel >= 5) DurationHours(8)
    else if (slotLevel >= 4) ConcentrationMinutes(10)
    else ConcentrationMinutes(1)

  pure def curseNeedsConcentration(slotLevel: int): bool =
    match curseDuration(slotLevel) {
      | ConcentrationMinutes(_) => true
      | DurationHours(_) => false
      | UntilDispelled => false
    }
}
