// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-melee-hit-retaliatory-damage

module spellMeleeHitRetaliatoryDamageExamples {
  import spellMeleeHitRetaliatoryDamage.* from "./spell-melee-hit-retaliatory-damage"

  pure val OWNER: ShieldCreatureId = 1
  pure val ATTACKER: ShieldCreatureId = 2
  pure val OTHER: ShieldCreatureId = 3
  pure val FIRE: ShieldDamageType = 10
  pure val COLD: ShieldDamageType = 11

  pure val WARM: ShieldMode = { dealtDamageType: FIRE, resistedDamageType: COLD }
  pure val CHILL: ShieldMode = { dealtDamageType: COLD, resistedDamageType: FIRE }
  pure val WARM_SHIELD: RetaliatingShield = castShield(OWNER, WARM, 5)

  pure def meleeHitAt(distance: AttackerDistance): AttackHit =
    {
      attackRollId: 1,
      attackerId: ATTACKER,
      hitCreatureId: OWNER,
      meleeAttackRoll: true,
      distance: distance,
    }

  run test_shield_mode_resists_the_other_modes_damage =
    all {
      assert(shieldResists(Set(WARM_SHIELD), OWNER, COLD)),
      assert(not(shieldResists(Set(WARM_SHIELD), OWNER, FIRE))),
      assert(not(shieldResists(Set(WARM_SHIELD), OTHER, COLD))),
      assert(shieldResists(Set(castShield(OWNER, CHILL, 5)), OWNER, FIRE)),
    }

  run test_shield_second_casting_replaces_the_first = {
    val otherShield = castShield(OTHER, WARM, 5)
    val chill = castShield(OWNER, CHILL, 5)
    val shields = Set(WARM_SHIELD, otherShield).withShield(chill)
    assert(shields == Set(chill, otherShield))
  }

  run test_shield_erupts_for_a_melee_hit_on_its_owner_within_the_distance =
    all {
      assert(eruption(WARM_SHIELD, meleeHitAt(DistanceStated(5))) == EruptionDue),
      assert(eruption(WARM_SHIELD, meleeHitAt(DistanceStated(6))) == NoEruption),
      assert(
        eruption(
          WARM_SHIELD,
          { ...meleeHitAt(DistanceStated(5)), meleeAttackRoll: false },
        ) == NoEruption
      ),
      assert(
        eruption(
          WARM_SHIELD,
          { ...meleeHitAt(DistanceStated(5)), hitCreatureId: OTHER },
        ) == NoEruption
      ),
    }

  run test_shield_asks_the_distance_the_hit_leaves_open =
    all {
      assert(
        eruption(WARM_SHIELD, meleeHitAt(DistanceWithinReach(5))) == EruptionDue
      ),
      assert(
        eruption(WARM_SHIELD, meleeHitAt(DistanceWithinReach(10)))
          == EruptionTurnsOnDistance
      ),
      assert(
        eruption(WARM_SHIELD, meleeHitAt(DistanceNotGiven))
          == EruptionTurnsOnDistance
      ),
    }

  run test_shield_deals_damage_by_the_distance_answered = {
    val asked = pendingEruption(WARM_SHIELD, meleeHitAt(DistanceNotGiven), true)
    all {
      assert(eruptionDealsDamage(asked, WARM_SHIELD, 5)),
      assert(not(eruptionDealsDamage(asked, WARM_SHIELD, 10))),
    }
  }

  run test_shield_erupts_once_per_attack_roll = {
    val hit = meleeHitAt(DistanceStated(5))
    val once = [].afterHit(WARM_SHIELD, hit)
    all {
      assert(once == [pendingEruption(WARM_SHIELD, hit, false)]),
      assert(once[0].damageType == FIRE),
      assert(once.afterHit(WARM_SHIELD, hit) == once),
      assert(
        once.afterHit(WARM_SHIELD, { ...hit, attackRollId: 2 }).length() == 2
      ),
    }
  }

  run test_shield_eruptions_wait_for_the_attack_in_hit_order = {
    val hit = meleeHitAt(DistanceStated(5))
    val pending =
      []
        .afterHit(WARM_SHIELD, hit)
        .afterHit(WARM_SHIELD, { ...hit, attackRollId: 2 })
    all {
      assert(dueEruptions(pending, true, Set()) == []),
      assert(dueEruptions(pending, false, Set()) == pending),
      // The owner having dropped changes nothing.
      assert(dueEruptions(pending, false, Set(OWNER)) == pending),
      assert(dueEruptions(pending, false, Set(ATTACKER)) == []),
    }
  }
}
