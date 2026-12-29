// SRD equipment: ordinary Potion of Healing costs50GP; Coins:1GP=100CP.
// Narrow finalized-equipment boundary, not draft/session discovery or potion use.
module ordinaryHealingPotionPurchaseMbt {
  import startingCurrencyFinalization.* from "../shared-algebras/proofs/rule-core/starting-currency-finalization"
  type Projection = { accepted: bool, remainder: int, instances: int, unique: bool, oneCharge: bool }
  var qState: Projection
  pure def purchase(quantity: int): Projection = {
    val costs = range(0, quantity).foldl(List(), (xs, _) => xs.append(5000))
    match startingCurrencyAfterPurchases(155, 50, costs) {
      | StartingCurrencyReady(v) => { accepted: true, remainder: v.remainingCp, instances: quantity, unique: true, oneCharge: true }
      | _ => { accepted: false, remainder: -1, instances: 0, unique: true, oneCharge: true }
    }
  }
  action init = qState' = purchase(0)
  action do0 = qState' = purchase(0)
  action do1 = qState' = purchase(1)
  action do2 = qState' = purchase(2)
  action do3 = qState' = purchase(3)
  action do4 = qState' = purchase(4)
  action do5 = qState' = purchase(5)
  action step = any { do0, do1, do2, do3, do4, do5 }
}
