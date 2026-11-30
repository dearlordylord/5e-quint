module battleRuntimeHeldItemChargeActivationExamples {
  import battleRuntimeHeldItemChargeActivation.* from "./battle-runtime-held-item-charge-activation"

  pure val held = { remaining: 2, hp: 1, maxHp: 3, held: true, magicAvailable: true }

  run test_exact_debit_and_healing_are_committed_once_per_available_occurrence = {
    val paid = heldChargeSettlement(held, 1, 2, 1, 1)
    val laterTurn = { ...paid, magicAvailable: true }
    val exhausted = heldChargeSettlement(laterTurn, 1, 2, 2, 2)
    all {
      assert(paid == { remaining: 1, hp: 3, maxHp: 3, held: true, magicAvailable: false }),
      assert(heldChargeSettlement(paid, 1, 2, 1, 1) == paid),
      assert(heldChargeSettlement(laterTurn, 1, 2, 2, 1) == laterTurn),
      assert(exhausted == { remaining: 0, hp: 3, maxHp: 3, held: true, magicAvailable: false }),
    }
  }

  run test_unheld_or_unaffordable_copy_is_unchanged = {
    val grounded = { ...held, held: false }
    all {
      assert(heldChargeSettlement(grounded, 1, 2, 1, 1) == grounded),
      assert(heldChargeSettlement(held, 3, 2, 1, 1) == held),
      assert(heldChargeSettlement(held, 1, 0, 1, 1) ==
        { ...held, remaining: 1, magicAvailable: false }),
    }
  }

  run test_last_charge_roll_requires_a_valid_prefix_and_the_same_occurrence = {
    all {
      assert(heldChargeLastRollReady(held, 2, 7, 7)),
      assert(not(heldChargeLastRollReady(held, 1, 7, 7))),
      assert(not(heldChargeLastRollReady(held, 2, 7, 6))),
      assert(heldChargeLastRollSettlement(held, 2, 2, 7, 6, 7, 1) == held),
      assert(heldChargeLastRollSettlement(held, 2, 2, 7, 7, 6, 1) == held),
      assert(heldChargeLastRollSettlement(held, 2, 2, 7, 7, 7, 0) == held),
      assert(heldChargeLastRollSettlement(held, 2, 2, 7, 7, 7, 21) == held),
    }
  }

  run test_last_charge_survival_and_destruction_settle_once = {
    val survived = { ...held, remaining: 0, hp: 3, magicAvailable: false }
    val destroyed = { ...survived, held: false }
    all {
      assert(heldChargeLastRollSettlement(held, 2, 2, 7, 7, 7, 2) == survived),
      assert(heldChargeLastRollSettlement(held, 2, 2, 7, 7, 7, 20) == survived),
      assert(heldChargeLastRollSettlement(held, 2, 2, 7, 7, 7, 1) == destroyed),
      assert(heldChargeLastRollSettlement(destroyed, 2, 2, 7, 7, 7, 1) == destroyed),
    }
  }
}
