// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL_EFFECTS.COMBINING

// RAW trace:
// - .references/srd-5.2.1/spells.md#Combining Spell Effects: "The effects of
//   different spells add together while their durations overlap. In contrast,
//   the effects of the same spell cast multiple times don't combine. Instead,
//   the most potent effect—such as the highest bonus—from those castings
//   applies while their durations overlap. The most recent effect applies if
//   the castings are equally potent and their durations overlap."
//
// Scope: which of a creature's effects of one kind apply, given the spell each
// came from and how potent each is. How potent an effect of a kind is, and what
// an applying effect then adds, is owned by the slice that reads that kind.

module combiningSpellEffectsCore {
  // How potent a casting's effect is, as a fraction with a positive
  // denominator: a larger fraction is more potent.
  type Potency = { numerator: int, denominator: int }

  // One casting's effect: the spell it came from and how potent it is.
  type SpellCasting = { spellCombiningKey: str, potency: Potency }

  // A whole-number potency.
  pure def wholePotency(amount: int): Potency = { numerator: amount, denominator: 1 }

  pure def morePotent(potency: Potency, other: Potency): bool =
    potency.numerator * other.denominator > other.numerator * potency.denominator

  pure def equallyPotent(potency: Potency, other: Potency): bool =
    potency.numerator * other.denominator == other.numerator * potency.denominator

  // Whether the casting at one position applies over another casting of the
  // same spell: it is more potent, or as potent and more recent. A creature's
  // effects are in the order they began, so a later position is more recent.
  pure def outranksSameSpellCasting(
    castings: List[SpellCasting],
    index: int,
    otherIndex: int,
  ): bool =
    val potency = castings[index].potency
    val otherPotency = castings[otherIndex].potency
    morePotent(potency, otherPotency) or
      (equallyPotent(potency, otherPotency) and index > otherIndex)

  // Whether the casting at this position applies: no other casting of its
  // spell outranks it. Castings of different spells all apply, and the
  // castings stay on the creature, so the one that applies changes when
  // another ends.
  pure def appliesAmongCastings(castings: List[SpellCasting], index: int): bool =
    range(0, castings.length()).foldl(true, (applies, otherIndex) =>
      applies and (
        otherIndex == index or
        castings[otherIndex].spellCombiningKey != castings[index].spellCombiningKey or
        outranksSameSpellCasting(castings, index, otherIndex)
      ))

  // The sum of the applying castings' amounts, for a kind whose amounts add
  // up, such as an Armor Class bonus, a Speed change or a hit point maximum
  // increase. Each amount is at the same position as its casting.
  pure def appliedAmountTotal(castings: List[SpellCasting], amounts: List[int]): int =
    range(0, castings.length()).foldl(0, (total, index) =>
      if (appliesAmongCastings(castings, index)) total + amounts[index] else total)
}
