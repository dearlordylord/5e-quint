// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CURSE_REMOVAL

// Replays the curse removal core against a battle of two casters who take turns.
// Both have Hex, Hunter's Mark, Bestow Curse and Remove Curse. One step is one
// cast or the end of a turn, and a creature that is asked to save fails.
//
// Left out: a touched object, which carries no curse in a battle, a target at 0 Hit
// Points, a Hex that moves to a new creature, and a third creature. They have
// runtime tests.

module battleRuntimeCurseRemovalMbt {
  import spellCurseRemoval.* from "../shared-algebras/proofs/rule-core/spell-curse-removal"

  pure val CREATURES: Set[str] = Set("cleric", "warlock")
  pure val SLOTS_OF_EACH_LEVEL: int = 4

  var qLaid: Set[LaidSpell]
  var qActing: str
  // A creature casts with one spell slot in a turn at most.
  var qSlotSpentThisTurn: bool
  var qSpentSlots: (str, int) -> int
  var qConcentrating: Set[str]

  pure def other(creature: str): str = if (creature == "cleric") "warlock" else "cleric"

  action become(laid: Set[LaidSpell]): bool = all {
    qLaid' = laid,
    qConcentrating' = CREATURES.filter(creature => concentrates(laid, creature)),
  }

  action init = all {
    become(Set()),
    qActing' = "cleric",
    qSlotSpentThisTurn' = false,
    qSpentSlots' = tuples(CREATURES, Set(1, 3, 5)).mapBy(_ => 0),
  }

  action castWithSlot(slotLevel: int, laid: Set[LaidSpell]): bool = all {
    not(qSlotSpentThisTurn),
    qSpentSlots.get((qActing, slotLevel)) < SLOTS_OF_EACH_LEVEL,
    become(laid),
    qActing' = qActing,
    qSlotSpentThisTurn' = true,
    qSpentSlots' = qSpentSlots.setBy((qActing, slotLevel), spent => spent + 1),
  }

  // The acting creature lays it on the other one.
  action lay(slotLevel: int, isCurse: bool, concentration: bool): bool =
    castWithSlot(
      slotLevel,
      withLaid(qLaid, {
        caster: qActing,
        target: other(qActing),
        isCurse: isCurse,
        concentration: concentration,
      })
    )

  action doHex = lay(1, true, true)
  action doHuntersMark = lay(1, false, true)
  action doBestowCurse = lay(3, true, true)
  action doLongBestowCurse = lay(5, true, false)

  action doRemoveCurse = {
    nondet touched = CREATURES.oneOf()
    castWithSlot(3, withoutCursesOn(qLaid, touched))
  }

  action doEndTurn = all {
    become(qLaid),
    qActing' = other(qActing),
    qSlotSpentThisTurn' = false,
    qSpentSlots' = qSpentSlots,
  }

  action step = any {
    doHex,
    doHuntersMark,
    doBestowCurse,
    doLongBestowCurse,
    doRemoveCurse,
    doEndTurn,
  }
}
