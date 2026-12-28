// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.PHANTASM
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-phantasm

module spellPhantasm {
  import combiningSpellEffectsCore.* from "./combining-spell-effects-core"

  // One casting's phantasm on a creature. A creature's phantasms are in the
  // order they began. `dealtDamage` is whether it has dealt its damage on the
  // caster's current turn.
  type Phantasm = { spellCombiningKey: str, caster: int, dealtDamage: bool }

  // SRD 5.2.1 spells.md, Phantasmal Force: "The target makes an Intelligence
  // saving throw. On a failed save, you create a phantasmal object, creature,
  // or other phenomenon that is no larger than a 10-foot Cube and that is
  // perceivable only to the target for the duration."
  pure def afterCasting(phantasms: List[Phantasm], cast: Phantasm, saveSucceeds: bool): List[Phantasm] =
    if (saveSucceeds) phantasms else phantasms.append(cast)

  // No phantasm is more potent than another, so of one spell's castings the
  // most recent applies. In an area that suppresses magic the creature
  // perceives none.
  pure def perceives(phantasms: List[Phantasm], index: int, magicSuppressed: bool): bool = and {
    not(magicSuppressed),
    appliesAmongCastings(
      range(0, phantasms.length()).foldl([], (all_phantasms, position) =>
        all_phantasms.append({
          spellCombiningKey: phantasms[position].spellCombiningKey,
          potency: wholePotency(0),
        })),
      index
    ),
  }

  // "the target can take a Study action to examine the phantasm with an
  // Intelligence (Investigation) check against your spell save DC. If the check
  // succeeds, the target realizes that the phantasm is an illusion, and the
  // spell ends."
  pure def afterStudy(phantasms: List[Phantasm], index: int, checkTotal: int, saveDc: int): List[Phantasm] =
    if (checkTotal >= saveDc)
      range(0, phantasms.length()).foldl([], (left, position) =>
        if (position == index) left else left.append(phantasms[position]))
    else phantasms

  // "An affected target can even take damage from the illusion if the phantasm
  // represents a dangerous creature or hazard. On each of your turns, such a
  // phantasm can deal 2d8 Psychic damage to the target if it is in the
  // phantasm's area or within 5 feet of the phantasm."
  type PhantasmPlace = { dangerous: bool, distanceFeet: int }

  pure def canDealDamage(
    phantasms: List[Phantasm],
    index: int,
    magicSuppressed: bool,
    turnOf: int,
    place: PhantasmPlace
  ): bool = and {
    perceives(phantasms, index, magicSuppressed),
    phantasms[index].caster == turnOf,
    not(phantasms[index].dealtDamage),
    place.dangerous,
    place.distanceFeet <= 5,
  }

  pure def afterDamage(phantasms: List[Phantasm], index: int): List[Phantasm] =
    phantasms.replaceAt(index, phantasms[index].with("dealtDamage", true))

  pure def afterTurnStartOf(phantasms: List[Phantasm], creature: int): List[Phantasm] =
    range(0, phantasms.length()).foldl([], (all_phantasms, position) =>
      all_phantasms.append(
        if (phantasms[position].caster == creature) phantasms[position].with("dealtDamage", false)
        else phantasms[position]
      ))
}
