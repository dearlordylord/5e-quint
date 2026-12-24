// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-wind-wall

module spellWindWallExamples {
  import spellWindWall.* from "./spell-wind-wall"

  pure val ARROW: Attack = {
    delivery: OrdinaryProjectile,
    targetBehindWall: true,
    naturalD20: 15,
    total: 25,
    armorClass: 15,
  }
  pure val MISSED: Attack = { ...ARROW, naturalD20: 2, total: 5 }

  run test_wind_wall_asks_for_a_save_only_as_it_appears_and_only_inside =
    all {
      assert(saveIsDue(WallStanding, WallAppears, true)),
      assert(not(saveIsDue(WallStanding, WallAppears, false))),
      assert(Set(CreatureMoves, CreatureEndsTurn).forall(moment =>
        not(saveIsDue(WallStanding, moment, true)))),
      assert(not(saveIsDue(WallGone, WallAppears, true))),
    }

  run test_wind_wall_save_halves_the_damage_rounding_down =
    all {
      assert(savedDamage(false, 17) == 17),
      assert(savedDamage(true, 17) == 8),
    }

  run test_wind_wall_damage_does_not_grow_with_the_slot =
    assert(3.to(9).forall(slotLevel => windDamageDice(slotLevel) == 4))

  run test_wind_wall_deflects_an_ordinary_projectile_whatever_the_roll =
    all {
      assert(attackHits(WallGone, ARROW)),
      assert(1.to(20).forall(naturalD20 =>
        not(attackHits(WallStanding, { ...ARROW, naturalD20: naturalD20 })))),
    }

  run test_wind_wall_leaves_other_attacks_alone =
    all {
      assert(Set(MeleeAttack, OtherProjectile).forall(delivery =>
        attackHits(WallStanding, { ...ARROW, delivery: delivery }))),
      assert(attackHits(WallStanding, { ...ARROW, targetBehindWall: false })),
      assert(not(
        attackHits(WallStanding, { ...ARROW, delivery: MeleeAttack, naturalD20: 1 })
      )),
    }

  run test_wind_wall_miss_is_offered_an_added_die_that_mends_nothing =
    all {
      assert(addedDieIsOffered(WallGone, MISSED)),
      assert(not(addedDieIsOffered(WallGone, ARROW))),
      assert(Set(MISSED, ARROW).forall(attack =>
        addedDieIsOffered(WallStanding, attack))),
      assert(attackHits(WallGone, { ...MISSED, total: MISSED.total + 12 })),
      assert(1.to(12).forall(die =>
        not(attackHits(WallStanding, { ...MISSED, total: MISSED.total + die })))),
    }

  run test_wind_wall_miss_can_still_be_made_a_hit =
    all {
      assert(hitsAfterReplacement(WallStanding, ARROW, true)),
      assert(not(hitsAfterReplacement(WallStanding, ARROW, false))),
    }
}
