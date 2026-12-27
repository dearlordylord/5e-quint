// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.SUGGESTED_ACTIVITY

module battleRuntimeSuggestedActivityMbt {
  import spellSuggestedActivity.* from "../shared-algebras/proofs/rule-core/spell-suggested-activity"

  // RAW anchor: .references/srd-5.2.1/spells.md, Suggestion and Dispel Magic.
  //
  // A caster suggests an activity to one creature, and a third creature may or
  // may not be the caster's ally. Each step is something that the creature whose
  // turn it is does, or what the table reports: a casting on a creature that can
  // be addressed or can't, an attack on the creature, Dispel Magic, the completed
  // activity, the end of the caster's Concentration, or of the turn.
  // The runtime refuses the casting that the model doesn't allow, and offers the
  // report exactly while the creature is Charmed.

  pure val CASTER = 0
  pure val TARGET = 1
  pure val OTHER = 2
  pure val DAMAGE = 3
  pure val DISPEL_SLOT_LEVEL = 3

  type SuggestedActivityWitnessState = {
    qTurnOf: int,
    qActed: bool,
    qSuggestion: Suggestion,
    // The level Suggestion was last cast at.
    qSpellLevel: int,
    // The DC of the check that Dispel Magic asked for, or 0.
    qCheckDc: int,
    qDamageTaken: int,
    qRefused: bool,
    qCharmed: bool,
    qConcentrates: bool,
  }

  var qState: SuggestedActivityWitnessState

  pure def observed(state: SuggestedActivityWitnessState): SuggestedActivityWitnessState = {
    ...state,
    qCharmed: isCharmed(state.qSuggestion),
    qConcentrates: casterConcentrates(state.qSuggestion),
  }

  // The battle starts, or a round has passed since the caster persuaded the target.
  action init = {
    nondet persuadedAtLevel = Set(0, 2, 5).oneOf()
    qState' = observed({
      qTurnOf: CASTER,
      qActed: false,
      qSuggestion: if (persuadedAtLevel == 0) Free else cast(false, false),
      qSpellLevel: persuadedAtLevel,
      qCheckDc: 0,
      qDamageTaken: 0,
      qRefused: false,
      qCharmed: false,
      qConcentrates: false,
    })
  }

  // Casting it again ends the caster's Concentration on its earlier suggestion.
  action doCast = all {
    qState.qTurnOf == CASTER,
    not(qState.qActed),
    canBeAddressed({ seenByCaster: true, deafened: false, hearsAndUnderstands: true }),
    nondet spellLevel = Set(2, 5).oneOf()
    nondet saveSucceeds = Set(true, false).oneOf()
    qState' = observed({
      ...qState,
      qActed: true,
      qRefused: false,
      qCheckDc: 0,
      qSuggestion: cast(saveSucceeds, false),
      qSpellLevel: spellLevel,
    }),
  }

  // The caster names a creature that it doesn't see, or that doesn't understand.
  action doCastInVain = all {
    qState.qTurnOf == CASTER,
    not(qState.qActed),
    nondet seen = Set(true, false).oneOf()
    all {
      not(canBeAddressed({ seenByCaster: seen, deafened: false, hearsAndUnderstands: not(seen) })),
      qState' = { ...qState, qRefused: true, qCheckDc: 0 },
    },
  }

  action doDispel = all {
    qState.qTurnOf == CASTER,
    not(qState.qActed),
    qState.qCharmed,
    nondet atCreature = Set(true, false).oneOf()
    nondet checkTotal = Set(14, 15).oneOf()
    val asksForCheck = dispelAsksForCheck(qState.qSpellLevel, DISPEL_SLOT_LEVEL)
    qState' = observed({
      ...qState,
      qActed: true,
      qRefused: false,
      qCheckDc: if (asksForCheck) dispelCheckDc(qState.qSpellLevel) else 0,
      qSuggestion:
        afterDispel(qState.qSuggestion, qState.qSpellLevel, DISPEL_SLOT_LEVEL, checkTotal),
    }),
  }

  action doStrike = all {
    qState.qTurnOf != TARGET,
    not(qState.qActed),
    nondet hits = Set(true, false).oneOf()
    nondet asAlly = Set(true, false).oneOf()
    val source = if (qState.qTurnOf == CASTER) Caster else if (asAlly) AllyOfCaster else AnyoneElse
    val damage = if (hits) DAMAGE else 0
    qState' = observed({
      ...qState,
      qActed: true,
      qRefused: false,
      qCheckDc: 0,
      qSuggestion: afterDamage(qState.qSuggestion, source, damage),
      qDamageTaken: qState.qDamageTaken + damage,
    }),
  }

  action doReportActivity = all {
    qState.qCharmed,
    qState' = observed({
      ...qState,
      qRefused: false,
      qCheckDc: 0,
      qSuggestion: afterActivity(qState.qSuggestion, true),
    }),
  }

  action doEndConcentration = all {
    qState.qTurnOf == CASTER,
    qState.qConcentrates,
    qState' = observed({ ...qState, qRefused: false, qCheckDc: 0, qSuggestion: Free }),
  }

  action doEndTurn =
    qState' = observed({
      ...qState,
      qTurnOf: (qState.qTurnOf + 1) % 3,
      qActed: false,
      qRefused: false,
      qCheckDc: 0,
    })

  action step = any {
    doCast,
    doCastInVain,
    doDispel,
    doStrike,
    doReportActivity,
    doEndConcentration,
    doEndTurn,
  }
}
