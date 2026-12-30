// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.BONUS_ACTION_EFFECT
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.SUMMONER_HEALING_LINK

module battleRuntimeSteedBonusActionsMbt {
  import statBlockBonusActionEffects.* from "../shared-algebras/proofs/rule-core/stat-block-bonus-action-effects"
  import sharedSpellHealing.* from "../shared-algebras/proofs/rule-core/shared-spell-healing"

  // RAW anchor: .references/srd-5.2.1/spells.md, "Find Steed", Otherworldly
  // Steed: "Life Bond", "Fell Glare", "Fey Step" and "Healing Touch".
  //
  // A caster beside its steed of one of the three kinds, or on it, in a fight
  // with a foe that cures or wounds the caster, or once encloses the steed in a
  // Resilient Sphere, which also parts it from its rider. The turns go round:
  // caster, steed, foe. An effect may limit the steed's turns. The cores say what each
  // step does; this model only draws the steps.

  type SteedKind = Celestial | Fey | Fiend
  type Turn = CastersTurn | SteedsPlace | FoesTurn
  type Creature = Caster | Steed | Foe

  type Offers = { bonusAction: bool, dodge: bool, move: bool, share: bool }

  type SteedWitnessState = {
    qKind: SteedKind,
    qPair: SharingPair,
    qFoe: HitPoints,
    qSteed: Taker,
    qTurn: Turn,
    qCasterFear: Fear,
    qFoeFear: Fear,
    qFoeSlots: int,
    qSphereCast: bool,
    qFoeActed: bool,
    qOffers: Offers,
  }

  var qState: SteedWitnessState

  // A level 2 casting.
  pure val SPELL_LEVEL = 2
  // Cure Wounds: 2d8 plus the foe's spellcasting ability modifier.
  pure val CURE_MODIFIER = 3
  pure val WOUNDED_CASTER_HP = 50
  pure val WOUNDED_STEED_HP = 5

  // A ridden steed takes its turn on its rider's, any other at its own place.
  pure def steedsTurnIsOn(pair: SharingPair, turn: Turn): bool =
    if (pair.ridden) turn == CastersTurn else turn == SteedsPlace

  // The question about a share that is owed comes before any other act. `move` is
  // about a move that the steed hasn't begun.
  pure def offersOf(state: SteedWitnessState): Offers = {
    val pair = state.qPair
    val steed = state.qSteed
    val turn = state.qTurn
    val acts = steedsTurnIsOn(pair, turn) and not(shareIsOwed(pair))
    {
      bonusAction: and {
        acts,
        canTakeBonusActionEffect(steed),
        // A glare needs a creature that it can reach.
        state.qKind != Fiend or canGlareAt(5, false, true, pair.barrierBetween),
      },
      dodge: acts and turnHasLeft(steed.limit, steed.spent, ActionPart),
      move: and {
        acts,
        not(pair.barrierBetween),
        not(steed.spent.moved),
        turnHasLeft(steed.limit, steed.spent, MovePart),
      },
      share: shareIsOwed(pair),
    }
  }

  action goesOn(state: SteedWitnessState): bool =
    qState' = { ...state, qOffers: offersOf(state) }

  action init = {
    nondet kind = Set(Celestial, Fey, Fiend).oneOf()
    nondet limit = Set(
      Unlimited,
      NeitherActionNorBonusAction,
      ActionOrBonusAction,
      OneOfThree,
    ).oneOf()
    goesOn({
      qKind: kind,
      qPair: {
        summoner: { hp: WOUNDED_CASTER_HP, maximum: 100 },
        creature: { hp: WOUNDED_STEED_HP, maximum: 25 },
        ridden: false,
        barrierBetween: false,
        owed: 0,
      },
      qFoe: { hp: 40, maximum: 100 },
      qSteed: { uses: UsesLeft(1), canAct: true, limit: limit, spent: NOTHING_SPENT },
      qTurn: CastersTurn,
      qCasterFear: NotAfraid,
      qFoeFear: NotAfraid,
      qFoeSlots: 4,
      qSphereCast: false,
      qFoeActed: false,
      qOffers: { bonusAction: false, dodge: false, move: false, share: false },
    })
  }

  def nothingIsOwed: bool = not(shareIsOwed(qState.qPair))

  // Only the sphere takes the caster off its steed again.
  action doMount = all {
    qState.qTurn == CastersTurn,
    not(qState.qPair.ridden),
    not(qState.qPair.barrierBetween),
    goesOn({
      ...qState,
      qPair: { ...qState.qPair, ridden: true },
      qSteed: { ...qState.qSteed, spent: NOTHING_SPENT },
    }),
  }

  action spends(part: TurnPart): bool =
    goesOn({
      ...qState,
      qSteed: { ...qState.qSteed, spent: afterSpending(qState.qSteed.spent, part) },
    })

  action doSteedMoves = all {
    qState.qOffers.move,
    spends(MovePart),
  }

  action doSteedDodges = all { qState.qOffers.dodge, spends(ActionPart) }

  pure def healed(state: SteedWitnessState, target: Creature, amount: int): SteedWitnessState =
    match target {
      | Caster => { ...state, qPair: afterSummonerHealed(state.qPair, NoSpell, amount) }
      | Steed => {
          ...state,
          qPair: { ...state.qPair, creature: afterRegaining(state.qPair.creature, amount) },
        }
      | Foe => { ...state, qFoe: afterRegaining(state.qFoe, amount) }
    }

  def afterTheBonusAction: SteedWitnessState =
    { ...qState, qSteed: afterTakingBonusActionEffect(qState.qSteed) }

  action doHealingTouch = all {
    qState.qOffers.bonusAction,
    qState.qKind == Celestial,
    nondet target = Set(Caster, Steed, Foe).oneOf()
    nondet first = Set(1, 8).oneOf()
    nondet second = Set(1, 5).oneOf()
    all {
      canHeal(5, target == Steed, qState.qPair.barrierBetween),
      goesOn(healed(afterTheBonusAction, target, first + second + SPELL_LEVEL)),
    },
  }

  action doFellGlare = all {
    qState.qOffers.bonusAction,
    qState.qKind == Fiend,
    nondet atCaster = oneOf(Bool)
    nondet succeeded = oneOf(Bool)
    val onSummonersTurn = qState.qTurn == CastersTurn
    goesOn(if (atCaster) {
      ...afterTheBonusAction,
      qCasterFear: fearAfterSave(qState.qCasterFear, succeeded, onSummonersTurn),
    } else {
      ...afterTheBonusAction,
      qFoeFear: fearAfterSave(qState.qFoeFear, succeeded, onSummonersTurn),
    }),
  }

  // The ride goes on, and the teleport uses no movement. It takes the steed out
  // of a sphere, which then holds nobody.
  action doFeyStep = all {
    qState.qOffers.bonusAction,
    qState.qKind == Fey,
    nondet feet = Set(5, 60).oneOf()
    all {
      canTeleportTo(feet, true),
      goesOn({
        ...afterTheBonusAction,
        qPair: { ...qState.qPair, barrierBetween: false },
      }),
    },
  }

  action doFoeCures = all {
    qState.qTurn == FoesTurn,
    not(qState.qFoeActed),
    qState.qFoeSlots > 0,
    nothingIsOwed,
    nondet first = Set(1, 8).oneOf()
    nondet second = Set(1, 5).oneOf()
    goesOn({
      ...qState,
      qPair: afterSummonerHealed(qState.qPair, LeveledSpell, first + second + CURE_MODIFIER),
      qFoeSlots: qState.qFoeSlots - 1,
      qFoeActed: true,
    }),
  }

  // The foe's Slow and its sphere both need its Concentration, so the first ends.
  action doFoeEnclosesSteed = all {
    qState.qTurn == FoesTurn,
    not(qState.qFoeActed),
    not(qState.qSphereCast),
    nothingIsOwed,
    goesOn({
      ...qState,
      qPair: { ...qState.qPair, ridden: false, barrierBetween: true },
      qSteed: {
        ...qState.qSteed,
        limit: if (qState.qSteed.limit == ActionOrBonusAction) Unlimited else qState.qSteed.limit,
      },
      qSphereCast: true,
      qFoeActed: true,
    }),
  }

  // Something outside this model leaves the caster at these Hit Points.
  action doCasterIsWounded = all {
    qState.qTurn == FoesTurn,
    nothingIsOwed,
    nondet hp = Set(WOUNDED_CASTER_HP, 98).oneOf()
    all {
      hp < qState.qPair.summoner.hp,
      goesOn({
        ...qState,
        qPair: { ...qState.qPair, summoner: { ...qState.qPair.summoner, hp: hp } },
      }),
    },
  }

  action doShare = all {
    qState.qOffers.share,
    nondet feet = Set(5, 6).oneOf()
    goesOn({ ...qState, qPair: afterDistanceReported(qState.qPair, feet) }),
  }

  pure def withFreshSteed(state: SteedWitnessState): SteedWitnessState =
    { ...state, qSteed: { ...state.qSteed, spent: NOTHING_SPENT } }

  action doEndTurn = all {
    nothingIsOwed,
    goesOn(match qState.qTurn {
      | CastersTurn => {
          val ended = {
            ...qState,
            qTurn: SteedsPlace,
            qCasterFear: afterSummonersTurnEnds(qState.qCasterFear),
            qFoeFear: afterSummonersTurnEnds(qState.qFoeFear),
          }
          if (qState.qPair.ridden) ended else withFreshSteed(ended)
        }
      | SteedsPlace => { ...qState, qTurn: FoesTurn, qFoeActed: false }
      | FoesTurn => {
          val ended = { ...qState, qTurn: CastersTurn }
          if (qState.qPair.ridden) withFreshSteed(ended) else ended
        }
    }),
  }

  action step = any {
    doMount,
    doSteedMoves,
    doSteedDodges,
    doHealingTouch,
    doFellGlare,
    doFeyStep,
    doFoeCures,
    doFoeEnclosesSteed,
    doCasterIsWounded,
    doShare,
    doEndTurn,
  }
}
