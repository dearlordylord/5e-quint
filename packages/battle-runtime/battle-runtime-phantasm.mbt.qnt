// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.PHANTASM

module battleRuntimePhantasmMbt {
  import spellPhantasm.* from "../shared-algebras/proofs/rule-core/spell-phantasm"

  // RAW anchor: .references/srd-5.2.1/spells.md, Phantasmal Force and Combining
  // Spell Effects.
  //
  // Two casters cast Phantasmal Force on one creature, whose turn comes between
  // theirs. Each step is something that the creature whose turn it is does:
  // cast, let its phantasm deal damage, study the phantasm, or end its turn.
  // The runtime offers the damage and the Study action exactly when the model
  // allows them, and refuses the damage of a phantasm that can't deal it.

  pure val FIRST_CASTER = 0
  pure val TARGET = 1
  pure val SECOND_CASTER = 2
  pure val SAVE_DC = 13
  pure val DAMAGE = 2

  type PhantasmWitnessState = {
    qTurnOf: int,
    qActed: bool,
    qPhantasms: List[Phantasm],
    qDamageTaken: int,
    qRefused: bool,
    qOffersDamage: bool,
    qOffersStudy: bool,
  }

  var qState: PhantasmWitnessState

  pure val DANGEROUS_AND_NEAR: PhantasmPlace = { dangerous: true, distanceFeet: 0 }

  // The phantasms that the creature whose turn it is can have deal damage.
  pure def damaging(state: PhantasmWitnessState, place: PhantasmPlace): Set[int] =
    state.qPhantasms.indices().filter(index =>
      canDealDamage(state.qPhantasms, index, false, state.qTurnOf, place))

  pure def perceived(state: PhantasmWitnessState): Set[int] =
    state.qPhantasms.indices().filter(index => perceives(state.qPhantasms, index, false))

  pure def observed(state: PhantasmWitnessState): PhantasmWitnessState = {
    ...state,
    qOffersDamage: damaging(state, DANGEROUS_AND_NEAR).size() > 0,
    qOffersStudy: state.qTurnOf == TARGET and not(state.qActed) and perceived(state).size() > 0,
  }

  action init = qState' = {
    qTurnOf: FIRST_CASTER,
    qActed: false,
    qPhantasms: [],
    qDamageTaken: 0,
    qRefused: false,
    qOffersDamage: false,
    qOffersStudy: false,
  }

  // Casting it again ends the caster's Concentration on its earlier phantasm.
  action doCast = all {
    qState.qTurnOf != TARGET,
    not(qState.qActed),
    nondet saveSucceeds = Set(true, false).oneOf()
    val cast: Phantasm =
      { spellCombiningKey: "phantasmal_force", caster: qState.qTurnOf, dealtDamage: false }
    qState' = observed({
      ...qState,
      qActed: true,
      qRefused: false,
      qPhantasms: afterCasting(
        qState.qPhantasms.select(phantasm => phantasm.caster != qState.qTurnOf),
        cast,
        saveSucceeds
      ),
    }),
  }

  action doDealDamage = all {
    qState.qOffersDamage,
    nondet dangerous = Set(true, false).oneOf()
    nondet distanceFeet = Set(0, 5, 6).oneOf()
    nondet index = damaging(qState, DANGEROUS_AND_NEAR).oneOf()
    val place: PhantasmPlace = { dangerous: dangerous, distanceFeet: distanceFeet }
    val deals = canDealDamage(qState.qPhantasms, index, false, qState.qTurnOf, place)
    qState' = observed({
      ...qState,
      qRefused: not(deals),
      qPhantasms: if (deals) afterDamage(qState.qPhantasms, index) else qState.qPhantasms,
      qDamageTaken: if (deals) qState.qDamageTaken + DAMAGE else qState.qDamageTaken,
    }),
  }

  action doStudy = all {
    qState.qOffersStudy,
    nondet checkTotal = Set(SAVE_DC - 1, SAVE_DC).oneOf()
    nondet index = perceived(qState).oneOf()
    qState' = observed({
      ...qState,
      qActed: true,
      qRefused: false,
      qPhantasms: afterStudy(qState.qPhantasms, index, checkTotal, SAVE_DC),
    }),
  }

  action doEndTurn = {
    val upNext = (qState.qTurnOf + 1) % 3
    qState' = observed({
      ...qState,
      qTurnOf: upNext,
      qActed: false,
      qRefused: false,
      qPhantasms: afterTurnStartOf(qState.qPhantasms, upNext),
    })
  }

  action step = any {
    doCast,
    doDealDamage,
    doStudy,
    doEndTurn,
  }
}
