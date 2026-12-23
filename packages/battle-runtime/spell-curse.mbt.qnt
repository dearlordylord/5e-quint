// -*- mode: Bluespec; -*-
module spellCurseMbt {
  import savingThrowModifierCollectorCore.* from "../shared-algebras/proofs/rule-core/saving-throw-modifier-collector-core"
  import spellCurseCore.* from "../shared-algebras/proofs/rule-core/spell-curse-core"

  // Castings of Bestow Curse on one creature that failed its save, then what
  // they do to it. Its save at the start of its turn, if it is asked for,
  // fails.
  var qIndex: int
  var qWisdomDisadvantage: bool
  var qIntelligenceDisadvantage: bool
  var qAttackCasterDisadvantage: bool
  var qAttackBystanderDisadvantage: bool
  var qForcedToDodge: bool
  var qCasterConcentrates: bool
  var qDurationTicks: int

  pure val caster = 1
  pure val bystander = 2
  pure val ticksPerMinute = 10
  // Stands for a curse that no passing time ends.
  pure val noDurationTicks = -1

  pure def bestowed(curse: SpellCurse): CurseCasting =
    { spellCombiningKey: "bestow_curse", caster: caster, curse: curse }

  pure def durationTicks(slotLevel: int): int =
    match curseDuration(slotLevel) {
      | ConcentrationMinutes(minutes) => minutes * ticksPerMinute
      | DurationHours(hours) => hours * 60 * ticksPerMinute
      | UntilDispelled => noDurationTicks
    }

  action init = all {
    qIndex' = 0,
    qWisdomDisadvantage' = false,
    qIntelligenceDisadvantage' = false,
    qAttackCasterDisadvantage' = false,
    qAttackBystanderDisadvantage' = false,
    qForcedToDodge' = false,
    qCasterConcentrates' = false,
    qDurationTicks' = 0,
  }

  // The last casting used a slot of this level.
  action observeCurses(index: int, castings: List[CurseCasting], slotLevel: int): bool = all {
    qIndex == 0,
    qIndex' = index,
    qWisdomDisadvantage' = cursedRollsWithAbility(castings, WisdomSave),
    qIntelligenceDisadvantage' = cursedRollsWithAbility(castings, IntelligenceSave),
    qAttackCasterDisadvantage' = cursedAttacksAgainst(castings, caster),
    qAttackBystanderDisadvantage' = cursedAttacksAgainst(castings, bystander),
    qForcedToDodge' = forcedToDodge(castings, true, false),
    qCasterConcentrates' = curseNeedsConcentration(slotLevel),
    qDurationTicks' = durationTicks(slotLevel),
  }

  action doAbilityCurse = observeCurses(1, [bestowed(AbilityCurse(WisdomSave))], 3)
  action doAttackCurse = observeCurses(2, [bestowed(AttacksAgainstCasterCurse)], 4)
  action doDodgeCurse = observeCurses(3, [bestowed(TurnStartDodgeCurse)], 5)
  action doDayLongCurse = observeCurses(4, [bestowed(AbilityCurse(IntelligenceSave))], 8)
  action doLaterCurse = observeCurses(5, [bestowed(AbilityCurse(WisdomSave)), bestowed(AttacksAgainstCasterCurse)], 9)

  action replayAbilityCurse = any { doAbilityCurse }
  action replayAttackCurse = any { doAttackCurse }
  action replayDodgeCurse = any { doDodgeCurse }
  action replayDayLongCurse = any { doDayLongCurse }
  action replayLaterCurse = any { doLaterCurse }

  action step = any {
    doAbilityCurse,
    doAttackCurse,
    doDodgeCurse,
    doDayLongCurse,
    doLaterCurse,
  }
}
