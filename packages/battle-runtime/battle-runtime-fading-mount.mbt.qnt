// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-creature-summoning
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-creature-summoning

module battleRuntimeFadingMountMbt {
  import spellFadingMount.* from "../shared-algebras/proofs/rule-core/spell-fading-mount"

  // RAW anchor: .references/srd-5.2.1/spells.md, "Phantom Steed": "you or a
  // creature you choose can ride the steed", "the steed gradually fades, giving
  // the rider 1 minute to dismount", and "The spell ends early if the steed
  // takes any damage."
  //
  // A caster, whose casting is ready, an ally that it lets ride, and a foe that
  // strikes the steed. The steed rolls its Initiative as it appears. Each of the
  // two can mount and dismount on its turn, the caster can dispel its own spell,
  // and whole rounds can pass from one turn of the caster's to a later one.

  pure val CASTER = "caster"
  pure val ALLY = "ally"
  pure val FOE = "foe"
  pure val STEED = "steed"
  pure val NOBODY = "nobody"
  // The Riding Horse adds 1 to its Initiative roll.
  pure val STEEDS_INITIATIVE_MODIFIER = 1
  // Mounting and dismounting cost half the Speed each.
  pure val SEAT_CHANGES_IN_A_TURN = 2

  type FadingMountState = {
    qOrder: Order,
    qTurnOf: str,
    qActed: bool,
    qSeatChanges: int,
    qAppeared: bool,
    qStay: Stay,
    qSteedDead: bool,
    qRider: str,
    qMountOffered: bool,
    qMountsTurn: MountsTurn,
    qDirectOffered: bool,
    qSteedActsForItself: bool,
  }

  var qState: FadingMountState

  // To the foe too: the table says whether the caster chose it, and it didn't.
  pure def mountIsOffered(state: FadingMountState): bool = and {
    state.qTurnOf != STEED,
    state.qRider == NOBODY,
    state.qSeatChanges < SEAT_CHANGES_IN_A_TURN,
    takesNewRider(state.qStay, state.qTurnOf == CASTER, state.qTurnOf != CASTER),
  }

  pure def directIsOffered(state: FadingMountState): bool = and {
    state.qRider == state.qTurnOf,
    not(state.qSteedDead),
    canBeDirected(state.qMountsTurn),
  }

  // A steed that is gone leaves the order, and its rider is on foot.
  pure def settled(state: FadingMountState): FadingMountState = {
    val after = if (state.qAppeared and not(isInBattle(state.qStay))) {
      ...state,
      qOrder: state.qOrder.without(STEED),
      qRider: NOBODY,
    } else state
    {
      ...after,
      qMountOffered: mountIsOffered(after),
      qDirectOffered: directIsOffered(after),
      qSteedActsForItself: after.qTurnOf == STEED and hasTurnOfItsOwn(after.qMountsTurn, after.qRider != NOBODY),
    }
  }

  action goesOn(state: FadingMountState): bool = qState' = settled(state)

  action init = goesOn({
    qOrder: [{ id: CASTER, count: 20 }, { id: ALLY, count: 10 }, { id: FOE, count: 10 }],
    qTurnOf: CASTER,
    qActed: false,
    qSeatChanges: 0,
    qAppeared: false,
    qStay: Gone,
    qSteedDead: false,
    qRider: NOBODY,
    qMountOffered: false,
    qMountsTurn: NotMounted,
    qDirectOffered: false,
    qSteedActsForItself: false,
  })

  // With this many more starts of a round before the spell runs out.
  action doAppear = all {
    not(qState.qAppeared),
    qState.qTurnOf == CASTER,
    nondet d20 = Set(1, 9, 10, 20).oneOf()
    nondet roundsLeft = Set(1, 2, 600).oneOf()
    goesOn({
      ...qState,
      qAppeared: true,
      qActed: true,
      qStay: Lasting(roundsLeft),
      qOrder: orderAfterAppearing(qState.qOrder, STEED, d20 + STEEDS_INITIATIVE_MODIFIER),
    }),
  }

  action doMount = all {
    qState.qMountOffered,
    Set(CASTER, ALLY).contains(qState.qTurnOf),
    goesOn({
      ...qState,
      qRider: qState.qTurnOf,
      qSeatChanges: qState.qSeatChanges + 1,
      qOrder: orderAfterMounting(qState.qOrder, qState.qTurnOf, STEED),
      qMountsTurn: turnWhenMounted(qState.qMountsTurn, qState.qOrder, qState.qTurnOf, STEED),
    }),
  }

  action doDirect = all {
    qState.qDirectOffered,
    goesOn({ ...qState, qMountsTurn: turnWhenDirected(qState.qMountsTurn) }),
  }

  action doDismount = all {
    qState.qRider == qState.qTurnOf,
    qState.qSeatChanges < SEAT_CHANGES_IN_A_TURN,
    goesOn({ ...qState, qRider: NOBODY, qSeatChanges: qState.qSeatChanges + 1 }),
  }

  // A blow that kills the steed, for its 13 Hit Points, or one that it survives.
  // Either ends the spell.
  action doStrikeSteed = all {
    qState.qTurnOf == FOE,
    not(qState.qActed),
    qState.qAppeared,
    isInBattle(qState.qStay),
    not(qState.qSteedDead),
    nondet kills = oneOf(Bool)
    goesOn({
      ...qState,
      qActed: true,
      qSteedDead: kills,
      qStay: afterDamage(qState.qStay, if (kills) 13 else 1),
    }),
  }

  action doDispel = all {
    qState.qTurnOf == CASTER,
    not(qState.qActed),
    match qState.qStay {
      | Lasting(_) => true
      | Fading(_) => false
      | Gone => false
    },
    goesOn({ ...qState, qActed: true, qStay: afterSpellEnds(qState.qStay) }),
  }

  pure def afterTurn(state: FadingMountState): FadingMountState = {
    val place = placeOf(state.qOrder, state.qTurnOf)
    // Nobody but the steed can die, so the one after a dead steed is alive.
    val following = (place + 1) % state.qOrder.length()
    val skips = state.qOrder[following].id == STEED and state.qSteedDead
    val taker = if (skips) (following + 1) % state.qOrder.length() else following
    val roundStarts = taker <= place
    val stay = if (roundStarts) afterRoundStarts(state.qStay) else state.qStay
    // One that is gone as the round starts takes no turn in it.
    val goneFirst = state.qOrder[taker].id == STEED and stay == Gone
    val turnOf = state.qOrder[if (goneFirst) (taker + 1) % state.qOrder.length() else taker].id
    val after = {
      ...state,
      qStay: stay,
      qTurnOf: turnOf,
      qMountsTurn:
        if (turnOf == state.qRider) WithRider({ used: false, placePassed: false })
        else if (state.qTurnOf == STEED) NotMounted
        else state.qMountsTurn,
      qActed: false,
      qSeatChanges: 0,
    }
    settled(after)
  }

  // The caster has to complete its casting in the turn it is ready.
  action doEndTurn = all {
    qState.qAppeared,
    goesOn(afterTurn(qState)),
  }

  // From the caster's turn to one of its later ones.
  action doRoundsPass = all {
    qState.qAppeared,
    qState.qTurnOf == CASTER,
    nondet rounds = Set(1, 8, 9, 10).oneOf()
    goesOn(1.to(rounds * qState.qOrder.length()).fold(
      { state: qState, left: rounds },
      (passing, _) =>
        if (passing.left == 0) passing
        else {
          val state = afterTurn(passing.state)
          { state: state, left: if (state.qTurnOf == CASTER) passing.left - 1 else passing.left }
        }
    ).state),
  }

  action step = any {
    doAppear,
    doMount,
    doDismount,
    doDirect,
    doStrikeSteed,
    doDispel,
    doEndTurn,
    doRoundsPass,
  }
}
