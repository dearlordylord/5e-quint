// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.MIST_CLOUD_FORM BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS

module battleRuntimeMistCloudFormMbt {
  import ownedPotionRecipientCore.* from "../shared-algebras/proofs/rule-core/owned-potion-recipient-core"
  import speedCollectorCore.* from "../shared-algebras/proofs/rule-core/speed-collector-core"
  import spellMistCloudForm.* from "../shared-algebras/proofs/rule-core/spell-mist-cloud-form"

  // RAW anchors: .references/srd-5.2.1/spells.md, Gaseous Form and Dispel Magic,
  // and .references/srd-5.2.1/magic-items.md, Potion of Gaseous Form.
  //
  // A caster turns creatures to mist, itself among them. On its turn each
  // creature can end its own form or end its turn, the caster can cast again or
  // end its Concentration, and the dispeller can cast Dispel Magic.
  // The caster also holds one Potion of Gaseous Form, to drink or administer with
  // a Bonus Action. Its form is nobody's casting: only its creature ends it, with
  // a Bonus Action, and Dispel Magic leaves it (ASSUMPTIONS A123). Before all
  // that, the dispeller may have cast Moonbeam on a creature, which can't take
  // the form while the dispeller concentrates. Any creature can drop to 0 Hit
  // Points, and is healed at once. Once the potion is used, the caster can leave
  // the battle: its casting ends with its Concentration, and the form that the
  // potion gave another creature goes on (ASSUMPTIONS A123). The runtime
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
    qBonusActionSpent: bool,
    qHoldsPotion: bool,
    qCasterLeft: bool,
    qHeldInTrueForm: Set[str],
    // The creatures that are misty from the potion.
    qPotionMisty: Set[str],
    qCasting: Casting,
    qSlotLevel: int,
    qRefused: bool,
    qOffersCast: bool,
    qOffersDispel: bool,
    qOffersOwnEnd: bool,
    qOffersPotion: bool,
    qOffersPotionEnd: bool,
    qSpeeds: List[int],
  }

  var qState: MistWitnessState

  pure def actor(state: MistWitnessState): str = INITIATIVE[state.qTurnOf]

  pure def present(state: MistWitnessState): Set[str] =
    if (state.qCasterLeft) CREATURES.exclude(Set(CASTER)) else CREATURES

  // The creature after this one in Initiative that is still in the battle.
  pure def nextTurnOf(state: MistWitnessState): int = {
    val following = (state.qTurnOf + 1) % 3
    if (present(state).contains(INITIATIVE[following])) following else (following + 1) % 3
  }

  pure def isMisty(state: MistWitnessState, creature: str): bool =
    or {
      state.qCasting.misty.contains(creature),
      state.qPotionMisty.contains(creature),
    }

  pure def speedOf(state: MistWitnessState, creature: str): int =
    // A creature that isn't in the battle has none here.
    if (not(present(state).contains(creature))) 0
    else creatureSpeed(
      if (isMisty(state, creature)) mistSpeedCircumstances(WALKING, []) else WALKING)

  // Whether the creature whose turn it is can still use its action for this.
  pure def canAct(state: MistWitnessState, activity: Activity): bool =
    not(state.qActed) and canDo(isMisty(state, actor(state)), activity)

  pure def observed(state: MistWitnessState): MistWitnessState = {
    ...state,
    qOffersCast: actor(state) == CASTER and canAct(state, CastSpell),
    qOffersDispel: actor(state) == DISPELLER and canAct(state, CastSpell),
    // The Magic action ends only a casting's form.
    qOffersOwnEnd: state.qCasting.misty.contains(actor(state)) and canAct(state, EndOwnForm),
    qOffersPotion: and {
      actor(state) == CASTER,
      canDo(isMisty(state, CASTER), HandleObject),
      state.qHoldsPotion,
      not(state.qBonusActionSpent),
    },
    qOffersPotionEnd:
      canEndPotionForm(not(state.qBonusActionSpent), state.qPotionMisty.contains(actor(state))),
    qSpeeds: [speedOf(state, CASTER), speedOf(state, DISPELLER), speedOf(state, ALLY)],
  }

  action init = {
    nondet beamOn = CREATURES.union(Set("nobody")).oneOf()
    qState' = observed(opening(CREATURES.intersect(Set(beamOn))))
  }

  pure def opening(heldInTrueForm: Set[str]): MistWitnessState = {
    qTurnOf: 0,
    qActed: false,
    qBonusActionSpent: false,
    qHoldsPotion: true,
    qCasterLeft: false,
    qHeldInTrueForm: heldInTrueForm,
    qPotionMisty: Set(),
    qCasting: castingOn(Set()),
    qSlotLevel: 3,
    qRefused: false,
    qOffersCast: false,
    qOffersDispel: false,
    qOffersOwnEnd: false,
    qOffersPotion: false,
    qOffersPotionEnd: false,
    qSpeeds: [],
  }

  // Casting it again ends the caster's Concentration on its earlier casting.
  action doCast = all {
    qState.qOffersCast,
    nondet slotLevel = Set(3, 4, 5).oneOf()
    nondet targets = CREATURES.powerset().exclude(Set(Set())).oneOf()
    nondet willing = Set(CREATURES, Set(CASTER, ALLY)).oneOf()
    val casts = canCastOn(targets, slotLevel, willing, qState.qHeldInTrueForm)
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

  action doUsePotion = all {
    qState.qOffersPotion,
    nondet recipient = CREATURES.oneOf()
    // Drinking it asks for no distance.
    nondet distanceFeet = (if (recipient == CASTER) Set(0) else Set(5, 10)).oneOf()
    val works = and {
      potionReaches(recipient == CASTER, distanceFeet),
      potionIsForCreature(true, qState.qHeldInTrueForm.contains(recipient)),
    }
    qState' = observed({
      ...qState,
      qRefused: not(works),
      qBonusActionSpent: works,
      qHoldsPotion: not(works),
      qPotionMisty: if (works) Set(recipient) else qState.qPotionMisty,
    }),
  }

  action doEndPotionForm = all {
    qState.qOffersPotionEnd,
    qState' = observed({
      ...qState,
      qRefused: false,
      qBonusActionSpent: true,
      qPotionMisty: qState.qPotionMisty.exclude(Set(actor(qState))),
    }),
  }

  action doDispel = all {
    qState.qOffersDispel,
    nondet creature = present(qState).oneOf()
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

  // It drops to 0 Hit Points and gets its Hit Points back. Every form on it ends,
  // and its Concentration does.
  action doDropToZeroHitPoints = {
    nondet dropped = present(qState).oneOf()
    val casting = afterFormEnd(qState.qCasting, DropsToZeroHitPoints(dropped))
    qState' = observed({
      ...qState,
      qRefused: false,
      qCasting: if (dropped == CASTER) afterFormEnd(casting, SpellEnds) else casting,
      qPotionMisty: qState.qPotionMisty.exclude(Set(dropped)),
      qHeldInTrueForm: if (dropped == DISPELLER) Set() else qState.qHeldInTrueForm,
    })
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

  // On its own turn the next creature's turn begins. Nothing about a potion's text
  // ties what it gives to whoever administered it: "for 1 hour".
  action doCasterLeaves = all {
    not(qState.qHoldsPotion),
    not(qState.qCasterLeft),
    val left = { ...qState, qCasterLeft: true }
    val ownTurn = actor(qState) == CASTER
    qState' = observed({
      ...left,
      qTurnOf: if (ownTurn) nextTurnOf(left) else qState.qTurnOf,
      qActed: not(ownTurn) and qState.qActed,
      qBonusActionSpent: not(ownTurn) and qState.qBonusActionSpent,
      qRefused: false,
      qCasting: afterFormEnd(qState.qCasting, SpellEnds),
      qPotionMisty: qState.qPotionMisty.exclude(Set(CASTER)),
    }),
  }

  action doEndTurn =
    qState' = observed({
      ...qState,
      qTurnOf: nextTurnOf(qState),
      qActed: false,
      qBonusActionSpent: false,
      qRefused: false,
    })

  action step = any {
    doCast,
    doEndOwnForm,
    doUsePotion,
    doEndPotionForm,
    doDispel,
    doDropToZeroHitPoints,
    doEndConcentration,
    doCasterLeaves,
    doEndTurn,
  }
}
