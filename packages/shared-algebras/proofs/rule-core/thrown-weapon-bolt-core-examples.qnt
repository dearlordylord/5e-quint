// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.thrown-weapon-bolt
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.thrown-weapon-bolt
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.THROWN_WEAPON_BOLT SHEET.ITEM.WEAPON_DAWN_USE
module thrownWeaponBoltCoreExamples {
  import thrownWeaponBoltCore.* from "./thrown-weapon-bolt-core"

  pure val lightning: BoltPrint = {
    targetRangeFeet: 120,
    saveDc: 13,
    dice: 4,
    dieSize: 6,
  }

  pure val javelin: BoltWeapon = { place: Held, boltReady: true }

  pure val fighter: BoltThrower = {
    attacksLeft: 2,
    formWieldsWeapon: true,
    canAttack: true,
    insideAntimagic: false,
  }

  pure val creature: LineCreature = {
    hitPoints: 20,
    insideAntimagic: false,
    behindBarrier: false,
  }

  pure def throwing(thrower: BoltThrower, weapon: BoltWeapon): BoltResult =
    throwBolt(
      thrower,
      weapon,
      lightning,
      { targetDistanceFeet: 120, creaturesInLine: 1, rolled: 14 },
    )

  pure val thrownOnce: BoltResult =
    ResolvedBolt({
      thrower: { ...fighter, attacksLeft: 1 },
      weapon: { place: Held, boltReady: false },
    })

  run test_a_bolt_costs_one_attack_and_the_weapon_is_back_in_hand = all {
    assert(throwing(fighter, javelin) == thrownOnce),
    assert(throwing(fighter, { ...javelin, place: Carried(true) }) == thrownOnce),
  }

  run test_a_weapon_out_of_reach_is_not_thrown = all {
    assert(throwing(fighter, { ...javelin, place: Carried(false) }) == RejectedBolt),
    assert(throwing(fighter, { ...javelin, place: OnGround }) == RejectedBolt),
  }

  run test_a_bolt_needs_its_use_an_attack_and_working_magic = all {
    assert(throwing(fighter, { ...javelin, boltReady: false }) == RejectedBolt),
    assert(throwing({ ...fighter, attacksLeft: 0 }, javelin) == RejectedBolt),
    assert(throwing({ ...fighter, formWieldsWeapon: false }, javelin) == RejectedBolt),
    assert(throwing({ ...fighter, canAttack: false }, javelin) == RejectedBolt),
    assert(throwing({ ...fighter, insideAntimagic: true }, javelin) == RejectedBolt),
  }

  run test_a_bolt_has_a_target_in_range_and_rolls_its_own_dice = {
    pure def thrown(distance: int, creatures: int, rolled: int): BoltResult =
      throwBolt(
        fighter,
        javelin,
        lightning,
        { targetDistanceFeet: distance, creaturesInLine: creatures, rolled: rolled },
      )
    all {
      assert(thrown(125, 1, 14) == RejectedBolt),
      assert(thrown(120, 1, 3) == RejectedBolt),
      assert(thrown(120, 1, 25) == RejectedBolt),
      assert(thrown(30, 4, 24) == thrownOnce),
    }
  }

  run test_a_bolt_that_no_creature_is_in_rolls_nothing_and_costs_the_same = {
    pure def thrownAtPlace(distance: int, rolled: int): BoltResult =
      throwBolt(
        fighter,
        javelin,
        lightning,
        { targetDistanceFeet: distance, creaturesInLine: 0, rolled: rolled },
      )
    all {
      assert(thrownAtPlace(120, 0) == thrownOnce),
      assert(thrownAtPlace(125, 0) == RejectedBolt),
      assert(thrownAtPlace(120, 14) == RejectedBolt),
    }
  }

  run test_a_save_halves_the_one_roll_rounded_down = all {
    assert(afterBolt(lightning, 11, creature, 12) == { ...creature, hitPoints: 9 }),
    assert(afterBolt(lightning, 11, creature, 13) == { ...creature, hitPoints: 15 }),
    assert(afterBolt(lightning, 24, creature, 1) == { ...creature, hitPoints: 0 }),
  }

  run test_antimagic_and_a_barrier_keep_the_bolt_out = {
    val shielded = { ...creature, insideAntimagic: true }
    val enclosed = { ...creature, behindBarrier: true }
    all {
      assert(afterBolt(lightning, 24, shielded, 1) == shielded),
      assert(afterBolt(lightning, 24, enclosed, 1) == enclosed),
    }
  }

  run test_a_hit_can_deal_lightning_instead_of_piercing = all {
    assert(hitDamageTypes(Set("piercing"), "piercing", "lightning", true) == Set("piercing", "lightning")),
    assert(
      hitDamageTypes(Set("piercing", "radiant"), "piercing", "lightning", true)
        == Set("piercing", "radiant", "lightning")
    ),
    assert(hitDamageTypes(Set("radiant"), "piercing", "lightning", true) == Set("radiant")),
    assert(hitDamageTypes(Set("piercing"), "piercing", "lightning", false) == Set("piercing")),
  }

  run test_each_copy_has_one_use_until_dawn = {
    val fresh = { copies: 3, spent: 0, dawns: Set() }
    val evening = afterBattle(fresh, 2)
    all {
      assert(1.to(3).forall(copy => copyIsReady(fresh, copy))),
      assert(evening.spent == 2),
      assert(1.to(3).filter(copy => copyIsReady(evening, copy)) == Set(1)),
      assert(afterBattle(evening, 1) == evening),
      assert(afterBattle(evening, 4) == evening),
      assert(afterDawn(evening, 1) == { copies: 3, spent: 0, dawns: Set(1) }),
    }
  }

  run test_a_dawn_gives_the_use_back_once = {
    val morning = afterDawn({ copies: 1, spent: 0, dawns: Set() }, 1)
    val spentAfter = afterBattle(morning, 1)
    all {
      assert(afterDawn(spentAfter, 1) == spentAfter),
      assert(afterDawn(spentAfter, 2).spent == 0),
    }
  }
}
