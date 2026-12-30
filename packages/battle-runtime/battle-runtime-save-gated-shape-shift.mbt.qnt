// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.SAVE_GATED_SHAPE_SHIFT

module battleRuntimeSaveGatedShapeShiftMbt {
  import spellSaveGatedShapeShift.* from "../shared-algebras/proofs/rule-core/spell-save-gated-shape-shift"

  // RAW anchor: .references/srd-5.2.1/spells.md, Polymorph.
  //
  // The caster casts Polymorph on itself, a fighter or an ogre, each with a limit
  // of its own on the Beasts it can become, and picks a Beast the limit allows
  // or doesn't. The caster and the fighter also hit with a sword while they
  // have their own form, which takes Temporary Hit Points off a Beast and can
  // break the caster's Concentration. The caster can also cast Sacred Flame,
  // whose Potent Spellcasting gives a creature Temporary Hit Points of its own
  // (classes.md, "Improved Blessed Strikes"). So the runtime plays it as a level
  // 14 cleric with Polymorph prepared. That spell isn't on the cleric's list, but
  // how the caster came by it isn't modelled. The runtime refuses the forms that
  // the model refuses, offers the acts that the model allows, and gives every
  // creature the form and the Hit Points that the model does.

  pure val CASTER = "caster"
  pure val FIGHTER = "fighter"
  pure val OGRE = "ogre"
  // Twice the caster's Wisdom modifier.
  pure val VITALITY = 6
  pure val INITIATIVE = [CASTER, FIGHTER, OGRE]
  pure val NOBODY = "nobody"

  pure val RAT = { name: "rat", challengeRating: 0, hitPoints: 1 }
  pure val DIRE_WOLF = { name: "dire_wolf", challengeRating: 8, hitPoints: 22 }
  pure val GIANT_SCORPION = { name: "giant_scorpion", challengeRating: 24, hitPoints: 52 }
  pure val MAMMOTH = { name: "mammoth", challengeRating: 48, hitPoints: 126 }
  pure val BEASTS = Set(RAT, DIRE_WOLF, GIANT_SCORPION, MAMMOTH)

  pure val RATINGS: str -> Rating = Map(
    CASTER -> Level(14),
    FIGHTER -> Level(5),
    OGRE -> ChallengeRating(16),
  )

  pure val OPENING: str -> Creature = Map(
    CASTER -> { hp: 100, tempHp: 0, form: TrueForm },
    // The fighter has Temporary Hit Points of its own: more than a rat has,
    // and fewer than the other Beasts.
    FIGHTER -> { hp: 100, tempHp: 10, form: TrueForm },
    OGRE -> { hp: 68, tempHp: 0, form: TrueForm },
  )

  type WitnessState = {
    qTurnOf: int,
    qActed: bool,
    qCreatures: str -> Creature,
    qConcentratesOn: str,
    qRefused: bool,
    qOffersCast: bool,
    qOffersSword: bool,
    qOffersStatBlockAttack: bool,
  }

  var qState: WitnessState

  pure def actor(state: WitnessState): str = INITIATIVE[state.qTurnOf]

  pure def canAct(state: WitnessState, activity: Activity): bool =
    not(state.qActed) and canDo(state.qCreatures.get(actor(state)), activity)

  // The casting is over once its creature is back in its own form.
  pure def observed(state: WitnessState): WitnessState = {
    val on = state.qConcentratesOn
    val stands = on != NOBODY and isBeast(state.qCreatures.get(on))
    {
      ...state,
      qConcentratesOn: if (stands) on else NOBODY,
      qOffersCast: actor(state) == CASTER and canAct(state, CastSpell),
      qOffersSword: actor(state) != OGRE and canAct(state, UseOwnGear),
      // The ogre's own attacks are a Stat Block's too.
      qOffersStatBlockAttack:
        canAct(state, UseBeastAttack) or (actor(state) == OGRE and not(state.qActed)),
    }
  }

  pure def withoutCasting(state: WitnessState): WitnessState =
    if (state.qConcentratesOn == NOBODY) state
    else {
      ...state,
      qCreatures: state.qCreatures.setBy(state.qConcentratesOn, c =>
        afterFormEnd(c, SpellEnds)),
      qConcentratesOn: NOBODY,
    }

  action init = qState' = observed({
    qTurnOf: 0,
    qActed: false,
    qCreatures: OPENING,
    qConcentratesOn: NOBODY,
    qRefused: false,
    qOffersCast: false,
    qOffersSword: false,
    qOffersStatBlockAttack: false,
  })

  // Casting it again ends the caster's Concentration on its earlier casting,
  // whether or not the new target saves (.references/srd-5.2.1/rules-glossary.md,
  // "Concentration": "the moment you start casting a spell that requires
  // Concentration").
  action doCast = all {
    qState.qOffersCast,
    nondet target = Set(CASTER, FIGHTER, OGRE).oneOf()
    nondet saved = Set(true, false).oneOf()
    nondet beast = BEASTS.oneOf()
    val fits = canBecome(RATINGS.get(target), beast)
    val free = withoutCasting(qState)
    qState' = observed(
      if (saved) { ...free, qActed: true, qRefused: false }
      else {
        ...free,
        qActed: true,
        qRefused: not(fits),
        // The save stands when a form is refused: the caster picks another, and
        // a rat fits every creature.
        qCreatures: free.qCreatures.setBy(target, c =>
          inBeastForm(c, if (fits) beast else RAT)),
        qConcentratesOn: target,
      }
    ),
  }

  // A sword's hit, for the number on its die. The caster can lose its
  // Concentration to one.
  action doSwordHit = all {
    qState.qOffersSword,
    nondet target = Set(CASTER, FIGHTER, OGRE).oneOf()
    // A rat has 1 Temporary Hit Point: one of these takes it and no more.
    nondet damage = Set(1, 8).oneOf()
    nondet keepsConcentration = Set(true, false).oneOf()
    val hit = {
      ...qState,
      qActed: true,
      qRefused: false,
      qCreatures: qState.qCreatures.setBy(target, c => afterDamage(c, damage)),
    }
    all {
      target != actor(qState),
      // While there is a Beast, a blow is for it or for whoever keeps it one.
      qState.qConcentratesOn == NOBODY or target == qState.qConcentratesOn or target == CASTER,
      qState' = observed(
        if (target == CASTER and not(keepsConcentration)) withoutCasting(hit) else hit
      ),
    },
  }

  // A creature that has Temporary Hit Points already keeps them or takes these.
  pure def afterVitality(creature: Creature, takes: bool): Creature =
    if (takes or creature.tempHp == 0) withTemporaryHitPoints(creature, VITALITY)
    else creature

  action doSacredFlame = all {
    qState.qOffersCast,
    nondet target = Set(FIGHTER, OGRE).oneOf()
    nondet damage = Set(6, 8).oneOf()
    nondet recipient = Set(CASTER, FIGHTER, OGRE).oneOf()
    nondet takes = Set(true, false).oneOf()
    all {
      // While there is a Beast, both the blow and the vitality are for it.
      qState.qConcentratesOn == NOBODY or and {
        target == qState.qConcentratesOn,
        recipient == qState.qConcentratesOn,
      },
      qState' = observed({
        ...qState,
        qActed: true,
        qRefused: false,
        qCreatures: qState.qCreatures
          .setBy(target, c => afterDamage(c, damage))
          .setBy(recipient, c => afterVitality(c, takes)),
      }),
    },
  }

  action doEndConcentration = all {
    actor(qState) == CASTER,
    qState.qConcentratesOn != NOBODY,
    qState' = observed({ ...withoutCasting(qState), qRefused: false }),
  }

  // Whoever can cast or use a sword does so before its turn ends, so that a
  // trace isn't mostly idle turns.
  action doEndTurn = all {
    qState.qActed or not(qState.qOffersCast or qState.qOffersSword),
    qState' = observed({
      ...qState,
      qTurnOf: (qState.qTurnOf + 1) % 3,
      qActed: false,
      qRefused: false,
    }),
  }

  action step = any {
    doCast,
    doSwordHit,
    doSacredFlame,
    doEndConcentration,
    doEndTurn,
  }
}
