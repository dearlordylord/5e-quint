// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner SHEET.ITEM.WEAPON_DAWN_USE

module characterSheetWeaponDawnUseMbt {
  import thrownWeaponBoltCore.* from "../shared-algebras/proofs/rule-core/thrown-weapon-bolt-core"

  // RAW anchor: .references/srd-5.2.1/magic-items.md, Javelin of Lightning: "This
  // property can't be used again until the next dawn."
  //
  // A character owns one to three javelins. Battles spend their bolts, and the
  // table names the dawns that pass, now and then one that has already counted.
  // The sheet refuses such a dawn, and so keeps what the model keeps.

  pure val DAWNS = 1.to(3)

  type DawnUseWitnessState = { qOwned: OwnedBolts, qReady: int, qRefused: bool }

  var qState: DawnUseWitnessState

  pure def observed(owned: OwnedBolts, refused: bool): DawnUseWitnessState = {
    qOwned: owned,
    qReady: 1.to(owned.copies).filter(copy => copyIsReady(owned, copy)).size(),
    qRefused: refused,
  }

  action init = {
    nondet copies = 1.to(3).oneOf()
    qState' = observed({ copies: copies, spent: 0, dawns: Set() }, false)
  }

  action doBattle = {
    nondet spentInAll = 1.to(3).oneOf()
    all {
      spentInAll > qState.qOwned.spent,
      spentInAll <= qState.qOwned.copies,
      qState' = observed(afterBattle(qState.qOwned, spentInAll), false),
    }
  }

  action doDawn = {
    nondet dawn = DAWNS.oneOf()
    qState' = observed(
      afterDawn(qState.qOwned, dawn),
      qState.qOwned.dawns.contains(dawn)
    )
  }

  action step = any {
    doBattle,
    doDawn,
  }
}
