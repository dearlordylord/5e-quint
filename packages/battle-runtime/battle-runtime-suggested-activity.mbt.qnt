// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.SUGGESTED_ACTIVITY

module battleRuntimeSuggestedActivityMbt {
  import spellSuggestedActivity.* from "../shared-algebras/proofs/rule-core/spell-suggested-activity"

  // RAW anchor: .references/srd-5.2.1/spells.md, Suggestion.
  //
  // A caster suggests an activity to one creature, and a third creature may or
  // may not be the caster's ally. Each step is something that the creature whose
  // turn it is does, or what the table reports: a casting on a creature that the
  // caster sees or not and that understands or not, an attack on the creature,
  // the completed activity, the end of the caster's Concentration, or of the turn.
  // The runtime refuses the casting that the model doesn't allow, and offers the
  // report exactly while the creature is Charmed.

  pure val CASTER = 0
  pure val TARGET = 1
  pure val OTHER = 2
  pure val DAMAGE = 3

  type SuggestedActivityWitnessState = {
    qTurnOf: int,
    qActed: bool,
    qSuggestion: Suggestion,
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

  action init = qState' = {
    qTurnOf: CASTER,
    qActed: false,
    qSuggestion: Free,
    qDamageTaken: 0,
    qRefused: false,
    qCharmed: false,
    qConcentrates: false,
  }

  // Casting it again ends the caster's Concentration on its earlier suggestion.
  action doCast = all {
    qState.qTurnOf == CASTER,
    not(qState.qActed),
    nondet seen = Set(true, false).oneOf()
    nondet understands = Set(true, false).oneOf()
    nondet saveSucceeds = Set(true, false).oneOf()
    val addressed = canBeAddressed({
      seenByCaster: seen,
      deafened: false,
      hearsAndUnderstands: understands,
    })
    qState' = observed({
      ...qState,
      qActed: addressed,
      qRefused: not(addressed),
      qSuggestion: if (addressed) cast(saveSucceeds, false) else qState.qSuggestion,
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
      qSuggestion: afterDamage(qState.qSuggestion, source, damage),
      qDamageTaken: qState.qDamageTaken + damage,
    }),
  }

  action doReportActivity = all {
    qState.qCharmed,
    qState' = observed({
      ...qState,
      qRefused: false,
      qSuggestion: afterActivity(qState.qSuggestion, true),
    }),
  }

  action doEndConcentration = all {
    qState.qTurnOf == CASTER,
    qState.qConcentrates,
    qState' = observed({ ...qState, qRefused: false, qSuggestion: Free }),
  }

  action doEndTurn =
    qState' = observed({
      ...qState,
      qTurnOf: (qState.qTurnOf + 1) % 3,
      qActed: false,
      qRefused: false,
    })

  action step = any {
    doCast,
    doStrike,
    doReportActivity,
    doEndConcentration,
    doEndTurn,
  }
}
