// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.HELD_ITEM_RESISTANCE

module characterBattleHeldItemResistanceMbt {
  import heldItemSpellcastingCore.* from "../shared-algebras/proofs/rule-core/held-item-spellcasting-core"

  // RAW anchor: .references/srd-5.2.1/magic-items.md, Staff of Fire: "You have
  // Resistance to Fire damage while you hold this staff."
  //
  // A character holds the staff, attuned to it or not. On its own turns it casts
  // from the staff, a Fireball over itself included, and rolls for the last
  // charge. On the other turns an enemy's spells deal it Fire or Lightning damage.

  pure val BURNING_HANDS =
    { minimumLevel: 1, maximumLevel: 1, chargesAtMinimum: 1, chargesPerHigherLevel: 0 }
  pure val FIREBALL =
    { minimumLevel: 3, maximumLevel: 3, chargesAtMinimum: 3, chargesPerHigherLevel: 0 }
  pure val HIT_POINTS = 16
  // An enemy of level 5 has this many level 3 slots.
  pure val ENEMY_SLOTS = 2

  type Fight = {
    staff: HeldCastingItem,
    hp: int,
    holdersTurn: bool,
    actionLeft: bool,
    enemySlots: int,
  }

  type HeldResistanceWitnessState = {
    qHp: int,
    qCharges: int,
    qRollOwed: bool,
    qDestroyed: bool,
    qResistsFire: bool,
  }

  var fight: Fight
  var qState: HeldResistanceWitnessState

  pure def holderOf(now: Fight): ItemHolder = {
    unconscious: now.hp == 0,
    insideAntimagic: false,
  }

  pure def burned(now: Fight, isFire: bool, amount: int): int = {
    val left = now.hp - damageToHolder(now.staff, holderOf(now), isFire, false, amount)
    if (left < 0) 0 else left
  }

  pure def observed(now: Fight): HeldResistanceWitnessState = {
    qHp: now.hp,
    qCharges: chargesRemaining(now.staff),
    qRollOwed: lastChargeRollOwed(now.staff),
    qDestroyed: now.staff.charges == ItemDestroyed,
    qResistsFire: protectsHolder(now.staff, holderOf(now)),
  }

  action becomes(after: Fight): bool = all {
    fight' = after,
    qState' = observed(after),
  }

  action init = {
    nondet charges = 1.to(4).oneOf()
    nondet attuned = Bool.oneOf()
    becomes({
      staff: {
        charges: ChargesLeft(charges),
        held: true,
        attunementMet: attuned,
        rollsForLastCharge: true,
      },
      hp: HIT_POINTS,
      holdersTurn: true,
      actionLeft: true,
      enemySlots: ENEMY_SLOTS,
    })
  }

  // A holder with 0 Hit Points has dropped the staff, and the fight stops there.
  action doStaffBurningHands = all {
    fight.hp > 0,
    fight.holdersTurn,
    fight.actionLeft,
    canCastFromItem(fight.staff, BURNING_HANDS, 1),
    becomes({
      ...fight,
      staff: afterItemCasting(fight.staff, BURNING_HANDS, 1),
      actionLeft: false,
    }),
  }

  // The dice come to 7 ones and this face.
  action doStaffFireball = {
    nondet face = 1.to(6).oneOf()
    all {
      fight.hp > 0,
      fight.holdersTurn,
      fight.actionLeft,
      canCastFromItem(fight.staff, FIREBALL, 3),
      becomes({
        ...fight,
        staff: afterItemCasting(fight.staff, FIREBALL, 3),
        hp: burned(fight, true, 7 + face),
        actionLeft: false,
      }),
    }
  }

  action doLastChargeRoll = {
    nondet die = Set(1, 2, 20).oneOf()
    all {
      fight.hp > 0,
      lastChargeRollOwed(fight.staff),
      becomes({ ...fight, staff: afterLastChargeRoll(fight.staff, die) }),
    }
  }

  action doEndTurn = all {
    fight.hp > 0,
    turnCanEnd(fight.staff),
    becomes({ ...fight, holdersTurn: not(fight.holdersTurn), actionLeft: true }),
  }

  pure def struck(now: Fight, isFire: bool, amount: int): Fight = {
    ...now,
    hp: burned(now, isFire, amount),
    actionLeft: false,
    enemySlots: now.enemySlots - 1,
  }

  action enemyCasts(isFire: bool, face: int): bool = all {
    fight.hp > 0,
    not(fight.holdersTurn),
    fight.actionLeft,
    fight.enemySlots > 0,
    becomes(struck(fight, isFire, 7 + face)),
  }

  action doEnemyFireball = {
    nondet face = 1.to(6).oneOf()
    enemyCasts(true, face)
  }

  action doEnemyLightningBolt = {
    nondet face = 1.to(6).oneOf()
    enemyCasts(false, face)
  }

  action step = any {
    doStaffBurningHands,
    doStaffFireball,
    doLastChargeRoll,
    doEndTurn,
    doEnemyFireball,
    doEnemyLightningBolt,
  }
}
