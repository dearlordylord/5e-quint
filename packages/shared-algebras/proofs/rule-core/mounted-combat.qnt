// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.MOVEMENT.MOUNTED_COMBAT

// RAW trace:
// - .references/srd-5.2.1/playing-the-game.md, "Mounted Combat": "A willing
//   creature that is at least one size larger than a rider and that has an
//   appropriate anatomy can serve as a mount"; "During your move, you can mount
//   a creature that is within 5 feet of you or dismount. Doing so costs an
//   amount of movement equal to half your Speed (round down)."
// - "Controlling a Mount": "It moves on your turn as you direct it, and it has
//   only three action options during that turn: Dash, Disengage, and Dodge. A
//   controlled mount can move and act even on the turn that you mount it."
// - "Falling Off": "If an effect is about to move your mount against its will
//   while you're on it, you must succeed on a DC 10 Dexterity saving throw or
//   fall off, landing with the Prone condition ... While mounted, you must make
//   the same save if you're knocked Prone or the mount is."
// - .references/srd-5.2.1/spells.md, "Find Steed": "If you have the
//   Incapacitated condition, the steed takes its turn immediately after yours
//   and acts independently".
// - .references/srd-5.2.1/spells.md, "Command": a creature that fails its save
//   must "follow the command on its next turn".
// - .references/srd-5.2.1/spells.md, "Gaseous Form": the target "shape-shifts
//   ... into a misty cloud", and "the target's only method of movement is a Fly
//   Speed of 10 feet".
// - .references/srd-5.2.1/spells.md, "Resilient Sphere": a sphere "encloses a
//   Large or smaller creature", and "Nothing ... can pass through the barrier,
//   in or out".
// - .references/srd-5.2.1/spells.md, "Polymorph": the target can "shape-shift
//   into a Beast form", and its "game statistics are replaced by the stat block
//   of the chosen Beast".
// - .references/srd-5.2.1/spells.md, "Blink": the caster rolls "at the end of
//   each of your turns", and may "vanish" until "the start of your next turn".
//
// Scope: one rider and one mount that shares its Initiative count and has its
// own place directly after it. How a mount that has moved or acted on its
// rider's turn has had its turn, and what is settled by a save, are readings
// (ASSUMPTIONS.md A213), and so is that a misty cloud neither carries a rider
// nor rides, that a barrier around one of the two parts them, and that a rider
// that vanishes leaves its mount behind. So is that a mount in a Beast's form
// carries nobody (ASSUMPTIONS.md A221). Whether the mount is willing, has the
// anatomy otherwise and is within 5 feet, and where a rider lands, are the
// table's facts.

module mountedCombat {
  pure val FALL_OFF_DC = 10
  pure val MOUNTING_REACH_FEET = 5

  type MountAction = Dash | Disengage | Dodge

  // What the mount did on its rider's turn, until its own place in the order
  // has passed.
  type RidersTurnUse =
    | NotDirected
    | Directed({ used: bool, actionTaken: bool })

  type Rider = {
    size: int,
    speedFeet: int,
    movementLeftFeet: int,
    prone: bool,
    incapacitated: bool,
    mistyCloud: bool,
    // A spell's barrier encloses it, and nobody else.
    enclosed: bool,
    // A spell has it on another plane until its next turn.
    vanished: bool,
  }

  type Mount = {
    size: int,
    speedFeet: int,
    movementLeftFeet: int,
    prone: bool,
    dodging: bool,
    disengaged: bool,
    // A spell decides what it does on its next turn.
    compelled: bool,
    mistyCloud: bool,
    // A spell's barrier encloses it, and nobody else.
    enclosed: bool,
    // A spell made it a Beast, whose anatomy nobody has vouched for.
    beast: bool,
    ridersTurn: RidersTurnUse,
  }

  // While mounted: which Prone condition no longer asks for a save, and
  // whether something has moved the mount against its will.
  type Seat =
    | OnFoot
    | Mounted({ riderProneSettled: bool, mountProneSettled: bool, mountMoved: bool })

  type Pair = { rider: Rider, mount: Mount, seat: Seat }

  pure def isMounted(pair: Pair): bool =
    match pair.seat {
      | OnFoot => false
      | Mounted(_) => true
    }

  // Half the Speed. A Speed too low for any has nothing to pay with.
  pure def halfSpeedCostFeet(speedFeet: int): int = speedFeet / 2

  pure def canPayHalfSpeed(speedFeet: int, movementLeftFeet: int): bool = and {
    halfSpeedCostFeet(speedFeet) > 0,
    movementLeftFeet >= halfSpeedCostFeet(speedFeet),
  }

  // Changing seat needs positive Speed, even when its rounded half costs 0.
  // Standing retains its separate nonzero-price admission above.
  pure def canPaySeatChange(speedFeet: int, movementLeftFeet: int): bool = and {
    speedFeet > 0,
    movementLeftFeet >= halfSpeedCostFeet(speedFeet),
  }

  // A Prone creature's only movement options are to crawl and to stand.
  pure def riderCanChangeSeat(rider: Rider): bool = and {
    not(rider.prone),
    canPaySeatChange(rider.speedFeet, rider.movementLeftFeet),
  }

  pure def mountCanCarryRider(pair: Pair): bool = and {
    pair.mount.size > pair.rider.size,
    not(pair.mount.mistyCloud),
    not(pair.rider.mistyCloud),
    not(pair.mount.enclosed),
    not(pair.rider.enclosed),
    not(pair.mount.beast),
    not(pair.rider.vanished),
  }

  pure def canMount(pair: Pair, distanceFeet: int): bool = and {
    not(isMounted(pair)),
    mountCanCarryRider(pair),
    distanceFeet <= MOUNTING_REACH_FEET,
    riderCanChangeSeat(pair.rider),
  }

  pure def canDismount(pair: Pair): bool =
    isMounted(pair) and riderCanChangeSeat(pair.rider)

  pure def riderAfterSeatChange(rider: Rider): Rider =
    { ...rider, movementLeftFeet: rider.movementLeftFeet - halfSpeedCostFeet(rider.speedFeet) }

  // The mount's turn begins afresh on its rider's.
  pure def mountToDirect(mount: Mount): Mount = {
    ...mount,
    movementLeftFeet: mount.speedFeet,
    dodging: false,
    disengaged: false,
    ridersTurn: Directed({ used: false, actionTaken: false }),
  }

  pure def afterMounting(pair: Pair): Pair = {
    rider: riderAfterSeatChange(pair.rider),
    mount: match pair.mount.ridersTurn {
      | NotDirected => mountToDirect(pair.mount)
      // Mounted a second time in the turn: it has what it had left.
      | Directed(_) => pair.mount
    },
    seat: Mounted({
      riderProneSettled: false,
      mountProneSettled: pair.mount.prone,
      mountMoved: false,
    }),
  }

  pure def afterDismounting(pair: Pair): Pair =
    { ...pair, rider: riderAfterSeatChange(pair.rider), seat: OnFoot }

  // A mount follows a spell's command before its rider's, on a turn of its own.
  pure def riderControlsMount(pair: Pair): bool = and {
    isMounted(pair),
    not(pair.rider.incapacitated),
    not(pair.mount.compelled),
  }

  pure def afterRidersTurnStarts(pair: Pair): Pair = {
    ...pair,
    rider: { ...pair.rider, movementLeftFeet: pair.rider.speedFeet, vanished: false },
    mount: if (riderControlsMount(pair)) mountToDirect(pair.mount) else pair.mount,
  }

  // Whether the mount still takes a turn of its own, once its rider's is over.
  pure def mountTakesOwnTurn(pair: Pair): bool =
    match pair.mount.ridersTurn {
      | NotDirected => true
      | Directed(turn) => not(turn.used) and not(riderControlsMount(pair))
    }

  // Whether the mount chooses what it does at its own place in the order.
  pure def mountActsForItself(pair: Pair): bool =
    mountTakesOwnTurn(pair) and not(pair.mount.compelled)

  pure def afterMountsPlaceStarts(pair: Pair): Pair = {
    ...pair,
    mount: if (mountTakesOwnTurn(pair)) {
      ...pair.mount,
      movementLeftFeet: pair.mount.speedFeet,
      dodging: false,
      disengaged: false,
      ridersTurn: NotDirected,
    } else {
      ...pair.mount,
      movementLeftFeet: 0,
      disengaged: false,
      ridersTurn: Directed({ used: true, actionTaken: true }),
    },
  }

  pure def afterMountsPlaceEnds(pair: Pair): Pair =
    { ...pair, mount: { ...pair.mount, compelled: false, ridersTurn: NotDirected } }

  pure def afterMountCompelled(pair: Pair): Pair =
    { ...pair, mount: { ...pair.mount, compelled: true } }

  // Crawling costs 1 extra foot for each foot.
  pure def movementCostFeet(feet: int, prone: bool): int = if (prone) 2 * feet else feet

  pure def isDirected(mount: Mount): bool =
    match mount.ridersTurn {
      | NotDirected => false
      | Directed(_) => true
    }

  pure def mountUsed(mount: Mount, acts: bool): Mount =
    match mount.ridersTurn {
      | NotDirected => mount
      | Directed(turn) => {
          ...mount,
          ridersTurn: Directed({ used: true, actionTaken: turn.actionTaken or acts }),
        }
    }

  pure def canMoveMount(pair: Pair, feet: int): bool = and {
    riderControlsMount(pair),
    isDirected(pair.mount),
    feet > 0,
    movementCostFeet(feet, pair.mount.prone) <= pair.mount.movementLeftFeet,
  }

  pure def afterMovingMount(pair: Pair, feet: int): Pair = {
    ...pair,
    mount: {
      ...mountUsed(pair.mount, false),
      movementLeftFeet:
        pair.mount.movementLeftFeet - movementCostFeet(feet, pair.mount.prone),
    },
  }

  pure def canStandMount(pair: Pair): bool = and {
    riderControlsMount(pair),
    isDirected(pair.mount),
    pair.mount.prone,
    canPayHalfSpeed(pair.mount.speedFeet, pair.mount.movementLeftFeet),
  }

  pure def afterStandingMount(pair: Pair): Pair = {
    ...pair,
    mount: {
      ...mountUsed(pair.mount, false),
      prone: false,
      movementLeftFeet:
        pair.mount.movementLeftFeet - halfSpeedCostFeet(pair.mount.speedFeet),
    },
    seat: seatAfterMountStands(pair.seat),
  }

  pure def seatAfterMountStands(seat: Seat): Seat =
    match seat {
      | OnFoot => OnFoot
      | Mounted(state) => Mounted({ ...state, mountProneSettled: false })
    }

  pure def canDirectMount(pair: Pair): bool = and {
    riderControlsMount(pair),
    match pair.mount.ridersTurn {
      | NotDirected => false
      | Directed(turn) => not(turn.actionTaken)
    },
  }

  pure def afterDirectingMount(pair: Pair, choice: MountAction): Pair = {
    val mount = mountUsed(pair.mount, true)
    {
      ...pair,
      mount: match choice {
        | Dash => { ...mount, movementLeftFeet: mount.movementLeftFeet + mount.speedFeet }
        | Disengage => { ...mount, disengaged: true }
        | Dodge => { ...mount, dodging: true }
      },
    }
  }

  // The mount alone can provoke Opportunity Attacks when it moves: its rider
  // moves "without using [its] movement, action, Bonus Action, or Reaction".
  pure def mountsMoveProvokes(mount: Mount): bool = not(mount.disengaged)

  pure def afterRiderKnockedProne(pair: Pair): Pair =
    { ...pair, rider: { ...pair.rider, prone: true } }

  pure def afterMountKnockedProne(pair: Pair): Pair =
    { ...pair, mount: { ...pair.mount, prone: true } }

  // A rider that drops Prone by itself wasn't knocked Prone.
  pure def afterRiderDropsProne(pair: Pair): Pair = {
    ...pair,
    rider: { ...pair.rider, prone: true },
    seat: match pair.seat {
      | OnFoot => OnFoot
      | Mounted(state) => Mounted({ ...state, riderProneSettled: true })
    },
  }

  // Nor was a mount that does so on its own turn.
  pure def afterMountDropsProne(pair: Pair): Pair = {
    ...pair,
    mount: { ...pair.mount, prone: true },
    seat: match pair.seat {
      | OnFoot => OnFoot
      | Mounted(state) => Mounted({ ...state, mountProneSettled: true })
    },
  }

  pure def canStandRider(pair: Pair): bool = and {
    pair.rider.prone,
    canPayHalfSpeed(pair.rider.speedFeet, pair.rider.movementLeftFeet),
  }

  pure def afterRiderStands(pair: Pair): Pair = {
    ...pair,
    rider: { ...riderAfterSeatChange(pair.rider), prone: false },
    seat: match pair.seat {
      | OnFoot => OnFoot
      | Mounted(state) => Mounted({ ...state, riderProneSettled: false })
    },
  }

  pure def afterMountMovedAgainstItsWill(pair: Pair): Pair = {
    ...pair,
    seat: match pair.seat {
      | OnFoot => OnFoot
      | Mounted(state) => Mounted({ ...state, mountMoved: true })
    },
  }

  // An effect that moves the rider too still moves the mount "while you're on
  // it".
  pure def afterRiderAndMountMoved(pair: Pair): Pair =
    afterMountMovedAgainstItsWill(pair)

  // What moves the rider alone takes it off its mount.
  pure def afterRiderMovedAlone(pair: Pair): Pair = { ...pair, seat: OnFoot }

  // So does a spell that a willing mount goes along with, to a space of its own.
  pure def afterMountGoesAlong(pair: Pair): Pair = { ...pair, seat: OnFoot }

  // How far a rider can move by itself outside its own move, such as with a
  // Readied movement, once it has paid for getting off.
  pure def movementAfterDismounting(pair: Pair, budgetFeet: int): int = {
    val speedFeet = pair.rider.speedFeet
    if (not(isMounted(pair))) budgetFeet
    else if (pair.rider.prone or not(canPaySeatChange(speedFeet, budgetFeet))) 0
    else budgetFeet - halfSpeedCostFeet(speedFeet)
  }

  // A barrier leaves no room to move.
  pure def readiedMovementFeet(pair: Pair): int =
    if (pair.rider.enclosed) 0
    else movementAfterDismounting(pair, pair.rider.speedFeet)

  // A ride ends without a save once the mount can't carry its rider any more.
  pure def afterRideChecked(pair: Pair): Pair =
    if (mountCanCarryRider(pair)) pair else { ...pair, seat: OnFoot }

  pure def afterRiderBecomesMistyCloud(pair: Pair): Pair =
    afterRideChecked({ ...pair, rider: { ...pair.rider, mistyCloud: true } })

  pure def afterMountBecomesMistyCloud(pair: Pair): Pair =
    afterRideChecked({ ...pair, mount: { ...pair.mount, mistyCloud: true } })

  pure def afterRiderEnclosed(pair: Pair): Pair =
    afterRideChecked({ ...pair, rider: { ...pair.rider, enclosed: true } })

  pure def afterMountEnclosed(pair: Pair): Pair =
    afterRideChecked({ ...pair, mount: { ...pair.mount, enclosed: true } })

  // The Beast's size and Speed replace the mount's.
  pure def afterMountBecomesBeast(pair: Pair, sizeRank: int, speedFeet: int): Pair =
    afterRideChecked({
      ...pair,
      mount: { ...pair.mount, beast: true, size: sizeRank, speedFeet: speedFeet },
    })

  // It has its own again. Nobody mounts by that.
  pure def afterMountTurnsBack(pair: Pair, sizeRank: int, speedFeet: int): Pair =
    { ...pair, mount: { ...pair.mount, beast: false, size: sizeRank, speedFeet: speedFeet } }

  // At the end of its turn, before the mount's place in the order comes.
  pure def afterRiderVanishes(pair: Pair): Pair =
    afterRideChecked({ ...pair, rider: { ...pair.rider, vanished: true } })

  // The spell that had enclosed one of them is over. Nobody mounts by that.
  pure def afterBarrierEnds(pair: Pair): Pair = {
    ...pair,
    rider: { ...pair.rider, enclosed: false },
    mount: { ...pair.mount, enclosed: false },
  }

  pure def fallOffSaveIsDue(pair: Pair): bool =
    match pair.seat {
      | OnFoot => false
      | Mounted(state) => or {
          state.mountMoved,
          pair.rider.prone and not(state.riderProneSettled),
          pair.mount.prone and not(state.mountProneSettled),
        }
    }

  pure def saveKeepsRiderMounted(total: int): bool = total >= FALL_OFF_DC

  pure def afterFallOffSave(pair: Pair, staysOn: bool): Pair =
    if (staysOn) {
      ...pair,
      seat: Mounted({
        riderProneSettled: pair.rider.prone,
        mountProneSettled: pair.mount.prone,
        mountMoved: false,
      }),
    } else {
      ...pair,
      rider: { ...pair.rider, prone: true },
      seat: OnFoot,
    }
}
