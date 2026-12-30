// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.MOVEMENT.MOUNTED_COMBAT

module battleRuntimeMountedCombatMbt {
  import mountedCombat.* from "../shared-algebras/proofs/rule-core/mounted-combat"

  // RAW anchor: .references/srd-5.2.1/playing-the-game.md, "Mounted Combat",
  // and spells.md, "Find Steed": the steed "functions as a controlled mount
  // while you ride it".
  //
  // A Small caster under Blink beside its Large steed. On each of its turns a second
  // spellcaster shoves one of them, pushes both with a spell, commands the steed
  // to halt, turns the rider or its steed into a misty cloud, encloses one of
  // them in a sphere, turns the steed into a Beast, or teleports away with one
  // of them. The caster can ready a
  // movement and release it on any turn before its next, and may vanish at the
  // end of its turn. The turns go round: caster, steed, foe.
  // The core says what each step does; this model only draws the steps.

  type Turn = RidersTurn | MountsPlace | FoesTurn

  // Whether the caster has an action left to ready its movement with.
  type Readiness = NoAction | CanReady | Readied

  // The acts about the mount that the battle offers.
  type Offers = {
    mount: bool,
    dismount: bool,
    moveMount: bool,
    standMount: bool,
    directMount: bool,
    save: bool,
    mountActsForItself: bool,
    // 0 when it can't release a Readied movement now.
    readiedMovementFeet: int,
  }

  type MountedCombatWitnessState = {
    qPair: Pair,
    qTurn: Turn,
    qFoeActed: bool,
    qReadiness: Readiness,
    qOffers: Offers,
  }

  var qState: MountedCombatWitnessState

  pure val SMALL = 1
  pure val MEDIUM = 2
  pure val LARGE = 3
  pure val STEED_SPEED_FEET = 60
  // A Hyena: larger than the Small rider, so that its size alone would carry it.
  pure val BEAST_SIZE = MEDIUM
  pure val BEAST_SPEED_FEET = 50
  pure val BESIDE_FEET = 5

  // No other act is offered before a save that is owed.
  pure def offersOf(pair: Pair, turn: Turn, readiness: Readiness): Offers = {
    val directs = turn == RidersTurn and not(fallOffSaveIsDue(pair))
    {
      mount: directs and canMount(pair, BESIDE_FEET),
      dismount: directs and canDismount(pair),
      moveMount: directs and canMoveMount(pair, 1),
      standMount: directs and canStandMount(pair),
      directMount: directs and canDirectMount(pair),
      save: fallOffSaveIsDue(pair),
      mountActsForItself: turn == MountsPlace and mountActsForItself(pair),
      readiedMovementFeet:
        if (canRelease(pair, readiness)) readiedMovementFeet(pair) else 0,
    }
  }

  // By a Reaction, on anybody's turn. A misty cloud moves by its own Speed.
  pure def canRelease(pair: Pair, readiness: Readiness): bool = and {
    readiness == Readied,
    not(fallOffSaveIsDue(pair)),
    not(pair.rider.incapacitated),
    not(pair.rider.mistyCloud),
    not(pair.rider.vanished),
  }

  action goesOnWith(pair: Pair, turn: Turn, foeActed: bool, readiness: Readiness): bool =
    qState' = {
      qPair: pair,
      qTurn: turn,
      qFoeActed: foeActed,
      qReadiness: readiness,
      qOffers: offersOf(pair, turn, readiness),
    }

  action goesOn(pair: Pair, turn: Turn, foeActed: bool): bool =
    goesOnWith(pair, turn, foeActed, qState.qReadiness)

  def nothingIsOwed: bool = not(fallOffSaveIsDue(qState.qPair))

  action onRidersTurn(allowed: bool, after: Pair): bool = all {
    qState.qTurn == RidersTurn,
    nothingIsOwed,
    allowed,
    goesOn(after, RidersTurn, qState.qFoeActed),
  }

  // The caster has spent its action on Blink.
  action init = goesOnWith({
    rider: { size: SMALL, speedFeet: 30, movementLeftFeet: 30, prone: false, incapacitated: false, mistyCloud: false, enclosed: false, vanished: false },
    mount: {
      size: LARGE,
      speedFeet: STEED_SPEED_FEET,
      movementLeftFeet: STEED_SPEED_FEET,
      prone: false,
      dodging: false,
      disengaged: false,
      compelled: false,
      mistyCloud: false,
      enclosed: false,
      beast: false,
      ridersTurn: NotDirected,
    },
    seat: OnFoot,
  }, RidersTurn, false, NoAction)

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

  // A misty cloud is immune to the Prone condition (spells.md, "Gaseous Form").
  pure def canDropProne(prone: bool, mistyCloud: bool): bool =
    not(prone) and not(mistyCloud)

  action doRiderDropsProne =
    onRidersTurn(canDropProne(qState.qPair.rider.prone, qState.qPair.rider.mistyCloud), afterRiderDropsProne(qState.qPair))

  action doRiderStands =
    onRidersTurn(canStandRider(qState.qPair), afterRiderStands(qState.qPair))

  // Whether the rider is Incapacitated changes between the turns' steps, by
  // something outside this model.
  action doChangeIncapacitated = onRidersTurn(qState.qReadiness != Readied, {
    ...qState.qPair,
    rider: { ...qState.qPair.rider, incapacitated: not(qState.qPair.rider.incapacitated) },
  })

  action doReadyMovement = all {
    qState.qTurn == RidersTurn,
    nothingIsOwed,
    qState.qReadiness == CanReady,
    not(qState.qPair.rider.incapacitated),
    not(qState.qPair.rider.mistyCloud),
    // The battle offers this to a creature that can still move in its turn.
    not(qState.qPair.rider.enclosed),
    qState.qPair.rider.movementLeftFeet > 0,
    goesOnWith(qState.qPair, RidersTurn, qState.qFoeActed, Readied),
  }

  action doReleaseMovement = {
    nondet feet = Set(5, 15, 30).oneOf()
    all {
      movementCostFeet(feet, qState.qPair.rider.prone)
        <= qState.qOffers.readiedMovementFeet,
      goesOnWith(
        afterRiderMovedAlone(qState.qPair),
        qState.qTurn,
        qState.qFoeActed,
        NoAction,
      ),
    }
  }

  pure def afterShove(pair: Pair, shovesRider: bool, prone: bool): Pair =
    if (prone) {
      if (shovesRider) afterRiderKnockedProne(pair) else afterMountKnockedProne(pair)
    } else {
      if (shovesRider) afterRiderMovedAlone(pair) else afterMountMovedAgainstItsWill(pair)
    }

  action onFoesTurn(allowed: bool, after: Pair): bool = all {
    qState.qTurn == FoesTurn,
    not(qState.qFoeActed),
    nothingIsOwed,
    allowed,
    goesOn(after, FoesTurn, true),
  }

  action doShove = {
    nondet shovesRider = oneOf(Bool)
    nondet prone = oneOf(Bool)
    val pair = qState.qPair
    val misty = if (shovesRider) pair.rider.mistyCloud else pair.mount.mistyCloud
    val enclosed = if (shovesRider) pair.rider.enclosed else pair.mount.enclosed
    onFoesTurn(
      and {
        not(shovesRider and pair.rider.vanished),
        not(enclosed),
        not(prone and misty),
      },
      afterShove(pair, shovesRider, prone),
    )
  }

  // Nothing of the foe's gets through a barrier (spells.md, "Resilient Sphere").
  // The damage could take the Beast's last Temporary Hit Point, which is another
  // model's to say.
  action doPushBoth =
    onFoesTurn(
      and {
        not(qState.qPair.rider.vanished),
        not(qState.qPair.rider.enclosed),
        not(qState.qPair.mount.enclosed),
        not(qState.qPair.mount.beast),
      },
      afterRiderAndMountMoved(qState.qPair),
    )

  action doCompelMount =
    onFoesTurn(not(qState.qPair.mount.enclosed), afterMountCompelled(qState.qPair))

  // Only while it rides, so that the foe never gives up its Concentration on
  // the misty form for this.
  action doEnclose = {
    nondet enclosesRider = oneOf(Bool)
    onFoesTurn(
      isMounted(qState.qPair),
      if (enclosesRider) afterRiderEnclosed(qState.qPair)
      else afterMountEnclosed(qState.qPair),
    )
  }

  // Only while it rides, for the same reason.
  action doMountBecomesBeast =
    onFoesTurn(
      isMounted(qState.qPair),
      afterMountBecomesBeast(qState.qPair, BEAST_SIZE, BEAST_SPEED_FEET),
    )

  // Only while it rides, and only a creature that isn't Prone, whose condition
  // the form would suppress.
  action doBecomeMistyCloud = {
    nondet riderDoes = oneOf(Bool)
    val prone = if (riderDoes) qState.qPair.rider.prone else qState.qPair.mount.prone
    onFoesTurn(
      isMounted(qState.qPair) and not(prone),
      if (riderDoes) afterRiderBecomesMistyCloud(qState.qPair)
      else afterMountBecomesMistyCloud(qState.qPair),
    )
  }

  // Only while it rides, so that the foe has a spell slot for it.
  action doTeleportAlong = {
    nondet takesRider = oneOf(Bool)
    onFoesTurn(
      isMounted(qState.qPair),
      if (takesRider) afterRiderMovedAlone(qState.qPair)
      else afterMountGoesAlong(qState.qPair),
    )
  }

  action doEndEnclosure = all {
    qState.qTurn == FoesTurn,
    nothingIsOwed,
    qState.qPair.rider.enclosed or qState.qPair.mount.enclosed,
    goesOn(afterBarrierEnds(qState.qPair), FoesTurn, qState.qFoeActed),
  }

  action doMountTurnsBack = all {
    qState.qTurn == FoesTurn,
    nothingIsOwed,
    qState.qPair.mount.beast,
    goesOn(
      afterMountTurnsBack(qState.qPair, LARGE, STEED_SPEED_FEET),
      FoesTurn,
      qState.qFoeActed,
    ),
  }

  action doMountDropsProne = all {
    qState.qOffers.mountActsForItself,
    canDropProne(qState.qPair.mount.prone, qState.qPair.mount.mistyCloud),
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

  // Only the caster's turn asks whether it vanishes.
  action doEndTurn = all {
    nothingIsOwed,
    nondet vanishes = oneOf(Bool)
    match qState.qTurn {
      | RidersTurn => goesOn(
          afterMountsPlaceStarts(
            if (vanishes) afterRiderVanishes(qState.qPair) else qState.qPair
          ),
          MountsPlace,
          false,
        )
      | MountsPlace => goesOn(afterMountsPlaceEnds(qState.qPair), FoesTurn, false)
      | FoesTurn => goesOnWith(afterRidersTurnStarts(qState.qPair), RidersTurn, false, CanReady)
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
    doPushBoth,
    doCompelMount,
    doBecomeMistyCloud,
    doEnclose,
    doEndEnclosure,
    doMountBecomesBeast,
    doMountTurnsBack,
    doTeleportAlong,
    doReadyMovement,
    doReleaseMovement,
    doMountDropsProne,
    doSave,
    doEndTurn,
  }
}
