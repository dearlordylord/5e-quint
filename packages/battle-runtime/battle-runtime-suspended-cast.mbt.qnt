module battleRuntimeSuspendedCastMbt {
  import spellSlotExpenditure.* from "../shared-algebras/proofs/rule-core/spell-slot-expenditure"
  // A's declaration has claimed this turn's slotted spell, even before payment.
  pure def mayShield(target: str): bool = canExpendSpellSlot(
    { slotLedger: { slotLevel: 1, slotsRemaining: 2 }, slotSpellCastThisTurn: target == "A" },
    SpellSlotExpenditureRequired({ slotLevel: 1 }))
  // SRD: Ready, Grease, Chromatic Orb, Shield, and One Spell with a Spell Slot
  // per Turn. B paid for Ready on the previous turn. A still owes Grease's slot.
  type State = { phase: str, target: str, hpA: int, hpC: int,
    slotsA: int, slotsB: int, slotsC: int,
    reactionA: bool, reactionB: bool, reactionC: bool, frontier: str }
  var qState: State
  pure def initial(target: str): State = { phase: "ready", target: target,
    hpA: 40, hpC: 40, slotsA: 0, slotsB: 1, slotsC: 0,
    reactionA: true, reactionB: true, reactionC: true, frontier: "resolved" }
  action initSelf = qState' = initial("A")
  action initOther = qState' = initial("C")
  action doCastGrease = all { qState.phase == "ready",
    qState' = qState.with("phase", "save").with("frontier", "savingThrowOutcome") }
  action doFailSave = all { qState.phase == "save",
    qState' = qState.with("phase", "release").with("frontier", "saveFailed") }
  action doReleaseOrb = all { qState.phase == "release",
    qState' = qState.with("phase", "type").with("reactionB", false).with("frontier", "damageTypeChoice") }
  action doChooseType = all { qState.phase == "type",
    qState' = qState.with("phase", "target").with("frontier", "targetChoice") }
  action doChooseTarget = all { qState.phase == "target",
    qState' = qState.with("phase", "attack").with("frontier", "attackRoll") }
  action doHit = all { qState.phase == "attack",
    qState' = qState.with("phase", if (mayShield(qState.target)) "shield" else "damage")
      .with("frontier", if (mayShield(qState.target)) "attackHit" else "rolledDice") }
  action doShield = all { qState.phase == "shield", qState.target == "C",
    qState' = qState.with("phase", "damage").with("slotsC", 1)
      .with("reactionC", false).with("frontier", "rolledDice") }
  action doDamage = all { qState.phase == "damage",
    qState' = qState.with("phase", "settled").with("slotsA", 1)
      .with("hpA", if (qState.target == "A") 19 else 40)
      .with("hpC", if (qState.target == "C") 19 else 40).with("frontier", "resolved") }
  action doEndTurn = all { qState.phase == "settled",
    qState' = qState.with("phase", "ended").with("reactionB", true) }
  action step = any { doCastGrease, doFailSave, doReleaseOrb, doChooseType,
    doChooseTarget, doHit, doShield, doDamage, doEndTurn }
}
