// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.CURSE_REMOVAL
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-curse-removal

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Remove Curse": "At your touch, all
//   curses affecting one creature or object end."
// - .references/srd-5.2.1/rules-glossary.md, "Concentration": the effect ends
//   with its caster's Concentration, and a caster keeps up one at most.
//
// Scope: which spells on a creature a touch ends, and whose Concentration ends
// with them (ASSUMPTIONS.md A220). What a curse does while it lasts is
// spell-curse-core.qnt's.

module spellCurseRemoval {
  // One casting that is on a creature. Its spell's text says if it is a curse:
  // Hex and Bestow Curse are, and Hunter's Mark isn't.
  type LaidSpell = {
    caster: str,
    target: str,
    isCurse: bool,
    concentration: bool,
  }

  pure def concentrates(laid: Set[LaidSpell], creature: str): bool =
    laid.exists(spell => spell.concentration and spell.caster == creature)

  // A new spell that needs Concentration ends the one its caster kept up.
  pure def withLaid(laid: Set[LaidSpell], spell: LaidSpell): Set[LaidSpell] =
    laid
      .filter(other => not(and {
        spell.concentration,
        other.concentration,
        other.caster == spell.caster,
      }))
      .union(Set(spell))

  pure def withoutCursesOn(laid: Set[LaidSpell], creature: str): Set[LaidSpell] =
    laid.filter(spell => not(spell.isCurse and spell.target == creature))
}
