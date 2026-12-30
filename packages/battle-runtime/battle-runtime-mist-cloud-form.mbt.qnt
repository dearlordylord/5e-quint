// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.MIST_CLOUD_FORM BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS

module battleRuntimeMistCloudFormMbt {
  import actionTurnProcedures.* from "../shared-algebras/proofs/rule-core/action-turn-procedures"
  import ownedPotionEffectsCore.* from "../shared-algebras/proofs/rule-core/owned-potion-effects-core"
  import ownedPotionUseCore.* from "../shared-algebras/proofs/rule-core/owned-potion-use-core"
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
  // a Bonus Action, and Dispel Magic leaves it (ASSUMPTIONS A123). The runtime
  // refuses the targets that the model refuses, offers the acts that the model
  // allows, and moves each creature as fast as the model says.

  pure val CASTER = "caster"
  pure val DISPELLER = "dispeller"
  pure val ALLY = "ally"
  pure val INITIATIVE = [CASTER, DISPELLER, ALLY]
  pure val CREATURES = Set(CASTER, DISPELLER, ALLY)
  pure val DISPEL_SLOT_LEVEL = 3
  pure val VIAL = "potion of gaseous form"
  pure val POTION: LastingPotion =
    { temporaryHitPoints: 0, effects: [MistForm], rounds: 600 }
  pure val WITHOUT_POTION: PotionRecipient = { temporaryHitPoints: 0, effects: [] }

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
    // The Bonus Action is all this model reads of the turn.
    qPotion: OwnedPotionState[str],
    qPotionRecipients: str -> PotionRecipient,
    qCasting: Casting,
    qSlotLevel: int,
    qRefused: bool,
    qOffersCast: bool,
    qOffersDispel: bool,
    qOffersOwnEnd: bool,
    qOffersPotion: bool,
    qOffersPotionEnd: bool,
    qPotionMisty: Set[str],
    qBonusActionSpent: bool,
    qSpeeds: List[int],
  }

  var qState: MistWitnessState

  pure def actor(state: MistWitnessState): str = INITIATIVE[state.qTurnOf]

  pure def isMisty(state: MistWitnessState, creature: str): bool =
    or {
      state.qCasting.misty.contains(creature),
      hasLastingEffect(state.qPotionRecipients.get(creature), MistForm),
    }

  pure def speedOf(state: MistWitnessState, creature: str): int =
    creatureSpeed(if (isMisty(state, creature)) mistSpeedCircumstances(WALKING, []) else WALKING)

  // Whether the creature whose turn it is can still use its action for this.
  pure def canAct(state: MistWitnessState, activity: Activity): bool =
    not(state.qActed) and canDo(isMisty(state, actor(state)), activity)

  // The holder uses the potion on this creature, and says how far away it is.
  pure def potionUse(recipient: str, distanceFeet: int): PotionUseFacts[str, str] = {
    offer: { occurrence: 0, vial: VIAL, recipient: recipient },
    administrator: CASTER,
    vialAccessible: true,
    recipientDistanceFeet: distanceFeet,
    recipientSwallowsPotion: true,
    recipientDead: false,
  }

  pure def potionFormEnd(state: MistWitnessState): OwnFormEnd =
    endOwnMistForm(state.qPotion.turn, state.qPotionRecipients.get(actor(state)))

  pure def observed(state: MistWitnessState): MistWitnessState = {
    ...state,
    qOffersCast: actor(state) == CASTER and canAct(state, CastSpell),
    qOffersDispel: actor(state) == DISPELLER and canAct(state, CastSpell),
    // The Magic action ends only a casting's form.
    qOffersOwnEnd: state.qCasting.misty.contains(actor(state)) and canAct(state, EndOwnForm),
    qOffersPotion: and {
      actor(state) == CASTER,
      canDo(isMisty(state, CASTER), HandleObject),
      canUseOwnedPotion(state.qPotion, potionUse(CASTER, 0)),
    },
    qOffersPotionEnd: potionFormEnd(state) != NoOwnFormEnd,
    qPotionMisty: CREATURES.filter(creature =>
      hasLastingEffect(state.qPotionRecipients.get(creature), MistForm)),
    qBonusActionSpent: not(state.qPotion.turn.bonusActionAvailable),
    qSpeeds: [speedOf(state, CASTER), speedOf(state, DISPELLER), speedOf(state, ALLY)],
  }

  action init = qState' = observed({
    qTurnOf: 0,
    qActed: false,
    qPotion: { turn: initialTurnProcedureState, ownedVials: Set(VIAL) },
    qPotionRecipients: CREATURES.mapBy(_ => WITHOUT_POTION),
    qCasting: castingOn(Set()),
    qSlotLevel: 3,
    qRefused: false,
    qOffersCast: false,
    qOffersDispel: false,
    qOffersOwnEnd: false,
    qOffersPotion: false,
    qOffersPotionEnd: false,
    qPotionMisty: Set(),
    qBonusActionSpent: false,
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

  action doUsePotion = all {
    qState.qOffersPotion,
    nondet recipient = CREATURES.oneOf()
    // Drinking it asks for no distance.
    nondet distanceFeet = (if (recipient == CASTER) Set(0) else Set(5, 10)).oneOf()
    val works = canUseOwnedPotion(qState.qPotion, potionUse(recipient, distanceFeet))
    qState' = observed({
      ...qState,
      qRefused: not(works),
      qPotion: if (works) afterOwnedPotionUse(qState.qPotion, VIAL) else qState.qPotion,
      qPotionRecipients:
        if (works) qState.qPotionRecipients.setBy(recipient, old => afterSwallowing(old, POTION))
        else qState.qPotionRecipients,
    }),
  }

  action doEndPotionForm = match potionFormEnd(qState) {
    | NoOwnFormEnd => all { false, qState' = qState }
    | EndedOwnForm(ended) => qState' = observed({
        ...qState,
        qRefused: false,
        qPotion: { ...qState.qPotion, turn: ended.turn },
        qPotionRecipients: qState.qPotionRecipients.set(actor(qState), ended.recipient),
      })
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
      qPotion: { ...qState.qPotion, turn: initialTurnProcedureState },
      qRefused: false,
    })

  action step = any {
    doCast,
    doEndOwnForm,
    doUsePotion,
    doEndPotionForm,
    doDispel,
    doEndConcentration,
    doEndTurn,
  }
}
