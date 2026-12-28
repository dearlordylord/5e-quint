// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.MOVEMENT.MOUNTED_COMBAT

module battleRuntimeMountedCombatMbt {
  import mountedCombat.* from "../shared-algebras/proofs/rule-core/mounted-combat"

  // RAW anchor: .references/srd-5.2.1/playing-the-game.md, "Mounted Combat",
  // and spells.md, "Find Steed": the steed "functions as a controlled mount
  // while you ride it".
  //
  // A Medium caster beside its Large steed, in a fight with a foe that shoves
  // one of them, or commands the steed to halt, on each of its turns. The turns go round: caster, steed, foe.
  // The core says what each step does; this model only draws the steps.

  type Turn = RidersTurn | MountsPlace | FoesTurn

  // The acts about the mount that the battle offers.
  type Offers = {
    mount: bool,
    dismount: bool,
    moveMount: bool,
    standMount: bool,
    directMount: bool,
    save: bool,
    mountActsForItself: bool,
  }

  type MountedCombatWitnessState = {
    qPair: Pair,
    qTurn: Turn,
    qFoeActed: bool,
    qOffers: Offers,
  }

  var qState: MountedCombatWitnessState

  pure val MEDIUM = 2
  pure val LARGE = 3
  pure val BESIDE_FEET = 5

  // No other act is offered before a save that is owed.
  pure def offersOf(pair: Pair, turn: Turn): Offers = {
    val directs = turn == RidersTurn and not(fallOffSaveIsDue(pair))
    {
      mount: directs and canMount(pair, BESIDE_FEET),
      dismount: directs and canDismount(pair),
      moveMount: directs and canMoveMount(pair, 1),
      standMount: directs and canStandMount(pair),
      directMount: directs and canDirectMount(pair),
      save: fallOffSaveIsDue(pair),
      mountActsForItself: turn == MountsPlace and mountActsForItself(pair),
    }
  }

  action goesOn(pair: Pair, turn: Turn, foeActed: bool): bool =
    qState' = { qPair: pair, qTurn: turn, qFoeActed: foeActed, qOffers: offersOf(pair, turn) }

  def nothingIsOwed: bool = not(fallOffSaveIsDue(qState.qPair))

  action onRidersTurn(allowed: bool, after: Pair): bool = all {
    qState.qTurn == RidersTurn,
    nothingIsOwed,
    allowed,
    goesOn(after, RidersTurn, qState.qFoeActed),
  }

  action init = goesOn({
    rider: { size: MEDIUM, speedFeet: 30, movementLeftFeet: 30, prone: false, incapacitated: false, mistyCloud: false },
    mount: {
      size: LARGE,
      speedFeet: 60,
      movementLeftFeet: 60,
      prone: false,
      dodging: false,
      disengaged: false,
      compelled: false,
      mistyCloud: false,
      ridersTurn: NotDirected,
    },
    seat: OnFoot,
  }, RidersTurn, false)

  action doMount =
    onRidersTurn(canMount(qState.qPair, BESIDE_FEET), afterMounting(qState.qPair))

  action doDismount =
    onRidersTurn(canDismount(qState.qPair), afterDismounting(qState.qPair))

  action doMoveMount = {
    nondet feet = Set(5, 20, 30, 60).oneOf()
    onRidersTurn(canMoveMount(qState.qPair, feet), afterMovingMount(qState.qPair, feet))
  }

  action doStandMount =
    onRidersTurn(canStandMount(qState.qPair), afterStandingMount(qState.qPair))

  action doDirectMount = {
    nondet choice = Set(Dash, Disengage, Dodge).oneOf()
    onRidersTurn(canDirectMount(qState.qPair), afterDirectingMount(qState.qPair, choice))
  }

  action doRiderDropsProne =
    onRidersTurn(not(qState.qPair.rider.prone), afterRiderDropsProne(qState.qPair))

  action doRiderStands =
    onRidersTurn(canStandRider(qState.qPair), afterRiderStands(qState.qPair))

  // Whether the rider is Incapacitated changes between the turns' steps, by
  // something outside this model.
  action doChangeIncapacitated = onRidersTurn(true, {
    ...qState.qPair,
    rider: { ...qState.qPair.rider, incapacitated: not(qState.qPair.rider.incapacitated) },
  })

  pure def afterShove(pair: Pair, shovesRider: bool, prone: bool): Pair =
    if (prone) {
      if (shovesRider) afterRiderKnockedProne(pair) else afterMountKnockedProne(pair)
    } else {
      if (shovesRider) afterRiderMovedAlone(pair) else afterMountMovedAgainstItsWill(pair)
    }

  action doShove = all {
    qState.qTurn == FoesTurn,
    not(qState.qFoeActed),
    nothingIsOwed,
    nondet shovesRider = oneOf(Bool)
    nondet prone = oneOf(Bool)
    goesOn(afterShove(qState.qPair, shovesRider, prone), FoesTurn, true),
  }

  action doCompelMount = all {
    qState.qTurn == FoesTurn,
    not(qState.qFoeActed),
    nothingIsOwed,
    goesOn(afterMountCompelled(qState.qPair), FoesTurn, true),
  }

  action doMountDropsProne = all {
    qState.qOffers.mountActsForItself,
    not(qState.qPair.mount.prone),
    nothingIsOwed,
    goesOn(afterMountDropsProne(qState.qPair), MountsPlace, false),
  }

  action doSave = all {
    fallOffSaveIsDue(qState.qPair),
    nondet total = Set(9, 10).oneOf()
    goesOn(
      afterFallOffSave(qState.qPair, saveKeepsRiderMounted(total)),
      qState.qTurn,
      qState.qFoeActed,
    ),
  }

  action doEndTurn = all {
    nothingIsOwed,
    match qState.qTurn {
      | RidersTurn => goesOn(afterMountsPlaceStarts(qState.qPair), MountsPlace, false)
      | MountsPlace => goesOn(afterMountsPlaceEnds(qState.qPair), FoesTurn, false)
      | FoesTurn => goesOn(afterRidersTurnStarts(qState.qPair), RidersTurn, false)
    },
  }

  action step = any {
    doMount,
    doDismount,
    doMoveMount,
    doStandMount,
    doDirectMount,
    doRiderDropsProne,
    doRiderStands,
    doChangeIncapacitated,
    doShove,
    doCompelMount,
    doMountDropsProne,
    doSave,
    doEndTurn,
  }
}
