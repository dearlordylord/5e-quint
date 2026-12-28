// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.MIST_CLOUD_FORM

module battleRuntimeMistCloudFormMbt {
  import speedCollectorCore.* from "../shared-algebras/proofs/rule-core/speed-collector-core"
  import spellMistCloudForm.* from "../shared-algebras/proofs/rule-core/spell-mist-cloud-form"

  // RAW anchor: .references/srd-5.2.1/spells.md, Gaseous Form and Dispel Magic.
  //
  // A caster turns creatures to mist, itself among them. On its turn each
  // creature can end its own form or end its turn, the caster can cast again or
  // end its Concentration, and the dispeller can cast Dispel Magic. The runtime
  // refuses the targets that the model refuses, offers the acts that the model
  // allows, and moves each creature as fast as the model says.

  pure val CASTER = "caster"
  pure val DISPELLER = "dispeller"
  pure val ALLY = "ally"
  pure val INITIATIVE = [CASTER, DISPELLER, ALLY]
  pure val CREATURES = Set(CASTER, DISPELLER, ALLY)
  pure val DISPEL_SLOT_LEVEL = 3

  pure val WALKING: SpeedCircumstances = {
    ordinarySpeed: 30,
    deltas: [],
    modifiers: [],
    wearingArmor: false,
    strengthScore: 10,
    armorStrengthRequirement: 0,
    ratios: [],
    speedZero: false,
    exhaustionLevel: 0,
  }

  type MistWitnessState = {
    qTurnOf: int,
    qActed: bool,
    qCasting: Casting,
    qSlotLevel: int,
    qRefused: bool,
    qOffersCast: bool,
    qOffersDispel: bool,
    qOffersOwnEnd: bool,
    qSpeeds: List[int],
  }

  var qState: MistWitnessState

  pure def actor(state: MistWitnessState): str = INITIATIVE[state.qTurnOf]

  pure def isMisty(state: MistWitnessState, creature: str): bool =
    state.qCasting.misty.contains(creature)

  pure def speedOf(state: MistWitnessState, creature: str): int =
    creatureSpeed(if (isMisty(state, creature)) mistSpeedCircumstances(WALKING, []) else WALKING)

  // Whether the creature whose turn it is can still use its action for this.
  pure def canAct(state: MistWitnessState, activity: Activity): bool =
    not(state.qActed) and canDo(isMisty(state, actor(state)), activity)

  pure def observed(state: MistWitnessState): MistWitnessState = {
    ...state,
    qOffersCast: actor(state) == CASTER and canAct(state, CastSpell),
    qOffersDispel: actor(state) == DISPELLER and canAct(state, CastSpell),
    qOffersOwnEnd: canAct(state, EndOwnForm),
    qSpeeds: [speedOf(state, CASTER), speedOf(state, DISPELLER), speedOf(state, ALLY)],
  }

  action init = qState' = observed({
    qTurnOf: 0,
    qActed: false,
    qCasting: castingOn(Set()),
    qSlotLevel: 3,
    qRefused: false,
    qOffersCast: false,
    qOffersDispel: false,
    qOffersOwnEnd: false,
    qSpeeds: [],
  })

  // Casting it again ends the caster's Concentration on its earlier casting.
  action doCast = all {
    qState.qOffersCast,
    nondet slotLevel = Set(3, 4, 5).oneOf()
    nondet targets = CREATURES.powerset().exclude(Set(Set())).oneOf()
    nondet willing = Set(CREATURES, Set(CASTER, ALLY)).oneOf()
    val casts = canCastOn(targets, slotLevel, willing, Set())
    all {
      // A level 3 slot asks for one creature, not for a list.
      slotLevel > 3 or targets.size() == 1,
      qState' = observed({
        ...qState,
        qActed: casts,
        qCasting: if (casts) castingOn(targets) else qState.qCasting,
        qSlotLevel: if (casts) slotLevel else qState.qSlotLevel,
        qRefused: not(casts),
      }),
    },
  }

  action doEndOwnForm = all {
    qState.qOffersOwnEnd,
    qState' = observed({
      ...qState,
      qActed: true,
      qRefused: false,
      qCasting: afterFormEnd(qState.qCasting, EndsOwnForm(actor(qState))),
    }),
  }

  action doDispel = all {
    qState.qOffersDispel,
    nondet creature = CREATURES.oneOf()
    // The check that a casting above the slot's level asks for.
    nondet checkBeatsDc = Set(true, false).oneOf()
    val ends = qState.qSlotLevel <= DISPEL_SLOT_LEVEL or checkBeatsDc
    qState' = observed({
      ...qState,
      qActed: true,
      qRefused: false,
      qCasting: if (ends) afterFormEnd(qState.qCasting, Dispelled(creature)) else qState.qCasting,
    }),
  }

  action doEndConcentration = all {
    actor(qState) == CASTER,
    qState.qCasting.concentrating,
    qState' = observed({
      ...qState,
      qRefused: false,
      qCasting: afterFormEnd(qState.qCasting, SpellEnds),
    }),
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
    doEndOwnForm,
    doDispel,
    doEndConcentration,
    doEndTurn,
  }
}
