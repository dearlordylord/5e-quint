// -*- mode: Bluespec; -*-

module mountedCombatExamples {
  import mountedCombat.* from "./mounted-combat"

  // A Medium rider with Speed 30 and a Large mount with Speed 60, on foot at
  // the start of the rider's turn.
  pure val ON_FOOT: Pair = {
    rider: { size: 3, speedFeet: 30, movementLeftFeet: 30, prone: false, incapacitated: false, mistyCloud: false, enclosed: false, vanished: false },
    mount: {
      size: 4,
      speedFeet: 60,
      movementLeftFeet: 5,
      prone: false,
      dodging: true,
      disengaged: false,
      compelled: false,
      mistyCloud: false,
      enclosed: false,
      beast: false,
      ridersTurn: NotDirected,
    },
    seat: OnFoot,
  }
  pure val RIDING: Pair = afterMounting(ON_FOOT)

  pure def withRider(pair: Pair, rider: Rider): Pair = { ...pair, rider: rider }
  pure def withMount(pair: Pair, mount: Mount): Pair = { ...pair, mount: mount }

  run test_mounting_needs_a_larger_mount_in_reach_and_half_the_speed =
    all {
      assert(canMount(ON_FOOT, 5)),
      assert(not(canMount(ON_FOOT, 6))),
      assert(not(canMount(RIDING, 5))),
      assert(not(canMount(ON_FOOT.withMount({ ...ON_FOOT.mount, size: 3 }), 5))),
      assert(not(canMount(ON_FOOT.withRider({ ...ON_FOOT.rider, movementLeftFeet: 14 }), 5))),
      assert(canMount(ON_FOOT.withRider({ ...ON_FOOT.rider, movementLeftFeet: 15 }), 5)),
      // A Speed of 0 lets nobody mount, and a Prone rider has to stand first.
      assert(not(canMount(ON_FOOT.withRider({ ...ON_FOOT.rider, speedFeet: 0 }), 5))),
      assert(not(canMount(ON_FOOT.withRider({ ...ON_FOOT.rider, prone: true }), 5))),
      // Half of 25 feet, rounded down.
      assert(halfSpeedCostFeet(25) == 12),
      assert(RIDING.rider.movementLeftFeet == 15),
    }

  run test_positive_speed_one_can_change_seat_without_spending_movement = {
    val slow = ON_FOOT.withRider({ ...ON_FOOT.rider, speedFeet: 1, movementLeftFeet: 1 })
    val mounted = afterMounting(slow)
    val dismounted = afterDismounting(mounted)
    val speedTwo = ON_FOOT.withRider({ ...ON_FOOT.rider, speedFeet: 2, movementLeftFeet: 2 })
    val mountedTwo = afterMounting(speedTwo)
    all {
      assert(not(canMount(ON_FOOT.withRider({ ...ON_FOOT.rider, speedFeet: 0, movementLeftFeet: 0 }), 5))),
      assert(canMount(slow, 5)),
      assert(isMounted(mounted)),
      assert(mounted.rider.movementLeftFeet == 1),
      assert(canDismount(mounted)),
      assert(not(isMounted(dismounted))),
      assert(dismounted.rider.movementLeftFeet == 1),
      assert(canMount(speedTwo, 5)),
      assert(mountedTwo.rider.movementLeftFeet == 1),
      assert(afterDismounting(mountedTwo).rider.movementLeftFeet == 0),
      assert(not(canPayHalfSpeed(1, 1))),
    }
  }

  run test_a_misty_cloud_neither_carries_a_rider_nor_rides = {
    val mistyMount = afterMountBecomesMistyCloud(RIDING)
    val mistyRider = afterRiderBecomesMistyCloud(RIDING)
    all {
      assert(not(isMounted(mistyMount))),
      assert(not(isMounted(mistyRider))),
      // The ride ends without a saving throw, and nobody falls.
      assert(not(fallOffSaveIsDue(mistyMount))),
      assert(not(mistyRider.rider.prone)),
      assert(not(canMount(ON_FOOT.withMount({ ...ON_FOOT.mount, mistyCloud: true }), 5))),
      assert(not(canMount(ON_FOOT.withRider({ ...ON_FOOT.rider, mistyCloud: true }), 5))),
    }
  }

  run test_a_mount_that_is_a_beast_carries_nobody_until_it_turns_back = {
    val small = RIDING.withRider({ ...RIDING.rider, size: 2 })
    // A Medium Beast, still larger than its Small rider.
    val beast = afterMountBecomesBeast(small, 3, 50)
    val back = afterMountTurnsBack(beast, 4, 60)
    all {
      assert(beast.mount.size > beast.rider.size),
      assert(not(isMounted(beast))),
      assert(not(fallOffSaveIsDue(beast))),
      assert(not(beast.rider.prone)),
      assert(not(canMount(beast, 5))),
      assert(not(isMounted(back))),
      assert(canMount(back, 5)),
    }
  }

  run test_a_barrier_around_either_parts_rider_and_mount = {
    val enclosedMount = afterMountEnclosed(RIDING)
    val enclosedRider = afterRiderEnclosed(RIDING)
    all {
      assert(not(isMounted(enclosedMount))),
      assert(not(isMounted(enclosedRider))),
      assert(not(fallOffSaveIsDue(enclosedMount))),
      assert(not(enclosedRider.rider.prone)),
      assert(not(canMount(ON_FOOT.withMount({ ...ON_FOOT.mount, enclosed: true }), 5))),
      assert(not(canMount(ON_FOOT.withRider({ ...ON_FOOT.rider, enclosed: true }), 5))),
      assert(not(isMounted(afterBarrierEnds(enclosedMount)))),
      assert(canMount({ ...afterBarrierEnds(enclosedMount), rider: ON_FOOT.rider }, 5)),
    }
  }

  run test_a_mount_that_a_spell_takes_along_leaves_its_rider =
    all {
      assert(not(isMounted(afterMountGoesAlong(RIDING)))),
      assert(not(fallOffSaveIsDue(afterMountGoesAlong(RIDING)))),
    }

  run test_a_rider_that_vanishes_leaves_its_mount_a_turn_of_its_own = {
    val vanished = afterRiderVanishes(RIDING)
    val back = afterRidersTurnStarts(vanished)
    all {
      assert(not(isMounted(vanished))),
      assert(not(fallOffSaveIsDue(vanished))),
      assert(not(canMount(vanished, 5))),
      assert(mountActsForItself(afterMountsPlaceStarts(vanished))),
      // Not when its rider has directed it.
      assert(not(mountActsForItself(
        afterMountsPlaceStarts(afterRiderVanishes(afterDirectingMount(RIDING, Dash)))))),
      assert(not(isMounted(back))),
      assert(canMount(back, 5)),
    }
  }

  run test_a_rider_pays_to_get_off_when_it_moves_outside_its_move =
    all {
      assert(readiedMovementFeet(ON_FOOT) == 30),
      assert(readiedMovementFeet(RIDING) == 15),
      // A feature that lets it move half its Speed.
      assert(movementAfterDismounting(RIDING, 15) == 0),
      // Nothing to pay with, so it can't get off.
      assert(movementAfterDismounting(
        { ...RIDING, rider: { ...RIDING.rider, speedFeet: 0 } }, 15) == 0),
      assert(readiedMovementFeet(afterRiderKnockedProne(RIDING)) == 0),
      assert(readiedMovementFeet(afterRiderEnclosed(RIDING)) == 0),
    }

  run test_a_mount_moves_and_acts_on_the_turn_it_is_mounted =
    all {
      assert(RIDING.mount.movementLeftFeet == 60),
      assert(not(RIDING.mount.dodging)),
      assert(canMoveMount(RIDING, 60)),
      assert(not(canMoveMount(RIDING, 61))),
      assert(canDirectMount(RIDING)),
      assert(not(canMoveMount(ON_FOOT, 5))),
      assert(not(canDirectMount(ON_FOOT))),
    }

  run test_a_mount_takes_one_of_three_actions = {
    val dashed = afterDirectingMount(RIDING, Dash)
    all {
      assert(not(canDirectMount(dashed))),
      assert(canMoveMount(dashed, 120)),
      assert(not(mountsMoveProvokes(afterDirectingMount(RIDING, Disengage).mount))),
      assert(mountsMoveProvokes(dashed.mount)),
      assert(afterDirectingMount(RIDING, Dodge).mount.dodging),
    }
  }

  run test_mounting_twice_gives_no_second_movement = {
    val moved = afterMovingMount(RIDING, 60)
    val again = afterMounting(afterDismounting(moved).withRider(ON_FOOT.rider))
    all {
      assert(not(canMoveMount(again, 5))),
      assert(canDirectMount(again)),
    }
  }

  run test_a_mount_that_was_ridden_has_no_turn_of_its_own = {
    val moved = afterMovingMount(RIDING, 5)
    val own = afterMountsPlaceStarts(RIDING)
    val dodging = afterMountsPlaceStarts(afterDirectingMount(RIDING, Dodge))
    all {
      assert(not(mountTakesOwnTurn(RIDING))),
      assert(own.mount.movementLeftFeet == 0),
      // It had its turn, also when its rider has got off since.
      assert(not(mountTakesOwnTurn(afterDismounting(moved)))),
      assert(mountTakesOwnTurn(afterDismounting(RIDING))),
      assert(mountTakesOwnTurn(ON_FOOT)),
      // Dodge lasts until its next turn, which is on its rider's next.
      assert(dodging.mount.dodging),
      assert(not(afterRidersTurnStarts(afterMountsPlaceEnds(dodging)).mount.dodging)),
      assert(afterRidersTurnStarts(afterMountsPlaceEnds(own)).mount.movementLeftFeet == 60),
    }
  }

  run test_an_incapacitated_rider_leaves_the_mount_its_own_turn = {
    val helpless = afterRidersTurnStarts(
      afterMountsPlaceEnds(RIDING).withRider({ ...RIDING.rider, incapacitated: true })
    )
    all {
      assert(not(canMoveMount(helpless, 5))),
      assert(not(canDirectMount(helpless))),
      assert(mountTakesOwnTurn(helpless)),
      assert(afterMountsPlaceStarts(helpless).mount.movementLeftFeet == 60),
    }
  }

  run test_a_compelled_mount_follows_the_spell_and_not_its_rider = {
    val compelled = afterRidersTurnStarts(afterMountCompelled(afterMountsPlaceEnds(RIDING)))
    val freed = afterRidersTurnStarts(afterMountsPlaceEnds(afterMountsPlaceStarts(compelled)))
    all {
      assert(isMounted(compelled)),
      assert(not(canMoveMount(compelled, 5))),
      assert(not(canDirectMount(compelled))),
      assert(mountTakesOwnTurn(compelled)),
      assert(not(mountActsForItself(compelled))),
      assert(canMoveMount(freed, 60)),
    }
  }

  run test_a_prone_mount_crawls_or_stands_for_half_its_speed = {
    val down = afterFallOffSave(afterMountKnockedProne(RIDING), true)
    val up = afterStandingMount(down)
    all {
      assert(canMoveMount(down, 30)),
      assert(not(canMoveMount(down, 31))),
      assert(canStandMount(down)),
      assert(not(canStandMount(RIDING))),
      assert(not(up.mount.prone)),
      assert(up.mount.movementLeftFeet == 30),
      // Knocked Prone once more, it asks for another save.
      assert(fallOffSaveIsDue(afterMountKnockedProne(up))),
    }
  }

  run test_a_rider_saves_for_what_happens_to_it_or_its_mount =
    all {
      assert(not(fallOffSaveIsDue(RIDING))),
      assert(fallOffSaveIsDue(afterRiderKnockedProne(RIDING))),
      assert(fallOffSaveIsDue(afterMountKnockedProne(RIDING))),
      assert(fallOffSaveIsDue(afterMountMovedAgainstItsWill(RIDING))),
      assert(not(fallOffSaveIsDue(afterMountMovedAgainstItsWill(ON_FOOT)))),
      assert(fallOffSaveIsDue(afterRiderAndMountMoved(RIDING))),
      assert(not(fallOffSaveIsDue(afterRiderDropsProne(RIDING)))),
      assert(not(fallOffSaveIsDue(afterMountDropsProne(RIDING)))),
      assert(not(isMounted(afterRiderMovedAlone(RIDING)))),
      assert(saveKeepsRiderMounted(10)),
      assert(not(saveKeepsRiderMounted(9))),
    }

  run test_a_save_keeps_the_rider_on_or_drops_it_prone = {
    val shoved = afterMountMovedAgainstItsWill(RIDING)
    val stays = afterFallOffSave(afterRiderKnockedProne(shoved), true)
    val falls = afterFallOffSave(shoved, false)
    all {
      assert(isMounted(stays)),
      assert(not(fallOffSaveIsDue(stays))),
      // What it was saved from is the fall, not the condition.
      assert(stays.rider.prone),
      assert(not(canDismount(stays))),
      assert(canStandRider(stays)),
      assert(canDismount(afterRiderStands(stays).withRider(ON_FOOT.rider))),
      assert(not(isMounted(falls))),
      assert(falls.rider.prone),
      assert(not(falls.mount.prone)),
    }
  }
}
