// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SOUNDLESS_AREA

// Replays the soundless area core against a battle of two creatures who take
// turns, both with Silence, Shatter, Command and Hypnotic Pattern. The
// Sorcerer also knows Subtle Spell, and the Wizard can cast Antimagic Field once.
// One step is one act or one report of the table.
//
// Left out: the end after 100 rounds, which is too long for a random trace. It has
// a runtime test.

module battleRuntimeSoundlessAreaMbt {
  import spellSoundlessAreaCore.* from "../shared-algebras/proofs/rule-core/spell-soundless-area-core"

  pure val CREATURES: Set[str] = Set("sorcerer", "wizard")
  pure val HIT_POINTS: int = 100
  pure val LEVEL_TWO_SLOTS: int = 4
  // Three dice of Shatter that each show 3, on a failed save.
  pure val SHATTER_DAMAGE: int = 9

  var qAreas: Set[Area]
  // The creatures in the aura of the Wizard's Antimagic Field, as the table named
  // them when it was cast.
  var qInAntimagic: Set[str]
  var qAntimagicFieldCast: bool
  var qActing: str
  var qActionAvailable: bool
  var qLevelTwoSlots: str -> int
  var qHitPoints: str -> int
  var qDeafened: Set[str]
  // What the battle offers the acting creature to cast.
  var qOffered: Set[str]

  pure def other(creature: str): str = if (creature == "sorcerer") "wizard" else "sorcerer"

  // spells.md: Command has a Verbal component, and Hypnotic Pattern has none.
  // Antimagic Field: "No one can cast spells [...] inside the aura, and those
  // things can't target or otherwise affect anything inside it."
  pure def castsInPlace(place: Place, creature: str, cast: Cast): bool =
    not(place.inAntimagic.contains(creature)) and canCast(place, creature, cast)

  pure def offeredCasts(place: Place, acting: str, actionAvailable: bool): Set[str] =
    if (not(actionAvailable))
      Set()
    else
      Set(
        { name: "hypnotic pattern", cast: { hasVerbalComponent: false, subtle: false } },
        { name: "command", cast: { hasVerbalComponent: true, subtle: false } },
      ).filter(option => castsInPlace(place, acting, option.cast))
        .map(option => option.name)
        .union(
          if (acting == "sorcerer" and
            silenced(place, acting) and
            castsInPlace(place, acting, { hasVerbalComponent: true, subtle: true }))
            Set("subtle command")
          else
            Set())

  action become(place: Place, acting: str, actionAvailable: bool): bool = all {
    qAreas' = place.areas,
    qInAntimagic' = place.inAntimagic,
    qActing' = acting,
    qActionAvailable' = actionAvailable,
    qDeafened' = CREATURES.filter(creature => deafenedByArea(place, creature)),
    qOffered' = offeredCasts(place, acting, actionAvailable),
  }

  def place: Place = { areas: qAreas, inAntimagic: qInAntimagic }

  // Both spells last by Concentration, and a creature keeps up one at most.
  def withoutConcentrationOf(creature: str): Place = {
    areas: areasWithoutConcentration(qAreas, creature),
    inAntimagic: if (creature == "wizard") Set() else qInAntimagic,
  }

  action init = all {
    become(withoutAntimagic(Set()), "sorcerer", true),
    qAntimagicFieldCast' = false,
    qLevelTwoSlots' = CREATURES.mapBy(_ => LEVEL_TWO_SLOTS),
    qHitPoints' = CREATURES.mapBy(_ => HIT_POINTS),
  }

  // An action, and a Verbal component without Subtle Spell.
  action castAloud(after: Place): bool = all {
    qActionAvailable,
    castsInPlace(place, qActing, { hasVerbalComponent: true, subtle: false }),
    become(after, qActing, false),
  }

  // Silence and Shatter take a level 2 slot.
  action castWithSlot(after: Place): bool = all {
    qLevelTwoSlots.get(qActing) > 0,
    castAloud(after),
    qLevelTwoSlots' = qLevelTwoSlots.setBy(qActing, slots => slots - 1),
    qAntimagicFieldCast' = qAntimagicFieldCast,
  }

  action doCastSilence = {
    nondet inside = CREATURES.powerset().oneOf()
    all {
      castWithSlot({ ...place, areas: areasAfterCast(qAreas, qActing, inside) }),
      qHitPoints' = qHitPoints,
    }
  }

  // The other creature fails its save. A creature that takes damage saves to keep
  // its Concentration (rules-glossary.md, Concentration).
  action doCastShatter = {
    nondet keepsConcentration = Set(true, false).oneOf()
    val target = other(qActing)
    val taken = damageTaken(place, target, "thunder", SHATTER_DAMAGE)
    all {
      qHitPoints.get(target) > SHATTER_DAMAGE,
      not(qInAntimagic.contains(target)),
      castWithSlot(
        if (taken == 0 or keepsConcentration) place
        else withoutConcentrationOf(target)
      ),
      qHitPoints' = qHitPoints.setBy(target, hitPoints => hitPoints - taken),
    }
  }

  // The Wizard is in the aura around it, and the table says if the Sorcerer is.
  action doCastAntimagicField = {
    nondet around = Set("sorcerer").powerset().oneOf()
    all {
      qActing == "wizard",
      not(qAntimagicFieldCast),
      castAloud({
        ...withoutConcentrationOf("wizard"),
        inAntimagic: around.union(Set("wizard")),
      }),
      qAntimagicFieldCast' = true,
      qLevelTwoSlots' = qLevelTwoSlots,
      qHitPoints' = qHitPoints,
    }
  }

  // Nothing is cast, so the slots and the Hit Points stay.
  action goOn(after: Place, acting: str, actionAvailable: bool): bool = all {
    become(after, acting, actionAvailable),
    qAntimagicFieldCast' = qAntimagicFieldCast,
    qLevelTwoSlots' = qLevelTwoSlots,
    qHitPoints' = qHitPoints,
  }

  action doReport = {
    nondet areaCaster = qAreas.map(area => area.caster).oneOf()
    nondet inside = CREATURES.powerset().oneOf()
    goOn(
      { ...place, areas: areasAfterReport(qAreas, areaCaster, inside) },
      qActing,
      qActionAvailable
    )
  }

  // The battle offers it on the creature's own turn only (issue #1540).
  action doEndConcentration = all {
    withoutConcentrationOf(qActing) != place,
    goOn(withoutConcentrationOf(qActing), qActing, qActionAvailable),
  }

  // The Sorcerer is first in Initiative order, so its turn begins a round.
  action doEndTurn = goOn(
    if (other(qActing) == "sorcerer") { ...place, areas: areasAfterRound(qAreas) } else place,
    other(qActing),
    true
  )

  action step = any {
    doCastSilence,
    doCastShatter,
    doCastAntimagicField,
    doReport,
    doEndConcentration,
    doEndTurn,
  }
}
