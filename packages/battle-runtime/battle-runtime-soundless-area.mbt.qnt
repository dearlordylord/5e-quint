// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SOUNDLESS_AREA

// Replays the soundless area core against a battle of two creatures who take
// turns, both with Silence, Shatter, Command and Hypnotic Pattern. The
// Sorcerer also knows Subtle Spell. One step is one act or one report of the table.
//
// Left out: an Antimagic Field, which neither creature can cast, and the end after
// 100 rounds, which is too long for a random trace. Both have a runtime test.

module battleRuntimeSoundlessAreaMbt {
  import spellSoundlessAreaCore.* from "../shared-algebras/proofs/rule-core/spell-soundless-area-core"

  pure val CREATURES: Set[str] = Set("sorcerer", "wizard")
  pure val HIT_POINTS: int = 100
  pure val LEVEL_TWO_SLOTS: int = 4
  // Three dice of Shatter that each show 3, on a failed save.
  pure val SHATTER_DAMAGE: int = 9

  var qAreas: Set[Area]
  var qActing: str
  var qActionAvailable: bool
  var qLevelTwoSlots: str -> int
  var qHitPoints: str -> int
  var qDeafened: Set[str]
  // What the battle offers the acting creature to cast.
  var qOffered: Set[str]

  pure def other(creature: str): str = if (creature == "sorcerer") "wizard" else "sorcerer"

  // spells.md: Command has a Verbal component, and Hypnotic Pattern has none.
  pure def offeredCasts(areas: Set[Area], acting: str, actionAvailable: bool): Set[str] =
    if (not(actionAvailable))
      Set()
    else
      Set("hypnotic pattern").union(
        if (canCast(withoutAntimagic(areas), acting, { hasVerbalComponent: true, subtle: false }))
          Set("command")
        else if (acting == "sorcerer" and
          canCast(withoutAntimagic(areas), acting, { hasVerbalComponent: true, subtle: true }))
          Set("subtle command")
        else
          Set())

  action become(areas: Set[Area], acting: str, actionAvailable: bool): bool = all {
    qAreas' = areas,
    qActing' = acting,
    qActionAvailable' = actionAvailable,
    qDeafened' = CREATURES.filter(creature => deafenedByArea(withoutAntimagic(areas), creature)),
    qOffered' = offeredCasts(areas, acting, actionAvailable),
  }

  action init = all {
    become(Set(), "sorcerer", true),
    qLevelTwoSlots' = CREATURES.mapBy(_ => LEVEL_TWO_SLOTS),
    qHitPoints' = CREATURES.mapBy(_ => HIT_POINTS),
  }

  // Silence and Shatter: an action, a level 2 slot and a Verbal component.
  action castWithSlot(areas: Set[Area]): bool = all {
    qActionAvailable,
    qLevelTwoSlots.get(qActing) > 0,
    canCast(withoutAntimagic(qAreas), qActing, { hasVerbalComponent: true, subtle: false }),
    become(areas, qActing, false),
    qLevelTwoSlots' = qLevelTwoSlots.setBy(qActing, slots => slots - 1),
  }

  action doCastSilence = {
    nondet inside = CREATURES.powerset().oneOf()
    all {
      castWithSlot(areasAfterCast(qAreas, qActing, inside)),
      qHitPoints' = qHitPoints,
    }
  }

  // The other creature fails its save. A creature that takes damage saves to keep
  // its Concentration (rules-glossary.md, Concentration).
  action doCastShatter = {
    nondet keepsConcentration = Set(true, false).oneOf()
    val target = other(qActing)
    val taken = damageTaken(withoutAntimagic(qAreas), target, "thunder", SHATTER_DAMAGE)
    all {
      qHitPoints.get(target) > SHATTER_DAMAGE,
      castWithSlot(
        if (taken == 0 or keepsConcentration) qAreas
        else areasWithoutConcentration(qAreas, target)
      ),
      qHitPoints' = qHitPoints.setBy(target, hitPoints => hitPoints - taken),
    }
  }

  action doReport = {
    nondet areaCaster = qAreas.map(area => area.caster).oneOf()
    nondet inside = CREATURES.powerset().oneOf()
    all {
      become(areasAfterReport(qAreas, areaCaster, inside), qActing, qActionAvailable),
      qLevelTwoSlots' = qLevelTwoSlots,
      qHitPoints' = qHitPoints,
    }
  }

  // The battle offers it on the creature's own turn only (issue #1540).
  action doEndConcentration = all {
    qAreas.exists(area => area.caster == qActing),
    become(areasWithoutConcentration(qAreas, qActing), qActing, qActionAvailable),
    qLevelTwoSlots' = qLevelTwoSlots,
    qHitPoints' = qHitPoints,
  }

  // The Sorcerer is first in Initiative order, so its turn begins a round.
  action doEndTurn = all {
    become(
      if (other(qActing) == "sorcerer") areasAfterRound(qAreas) else qAreas,
      other(qActing),
      true,
    ),
    qLevelTwoSlots' = qLevelTwoSlots,
    qHitPoints' = qHitPoints,
  }

  action step = any {
    doCastSilence,
    doCastShatter,
    doReport,
    doEndConcentration,
    doEndTurn,
  }
}
