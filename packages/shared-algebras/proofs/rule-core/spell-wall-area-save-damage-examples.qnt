// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-wall-area-save-damage

module spellWallAreaSaveDamageExamples {
  import spellWallAreaSaveDamage.* from "./spell-wall-area-save-damage"

  pure val CREATURE: Creature = {
    hitPoints: 60,
    burnedOnEntryThisTurn: false,
    burnedOnTurnEndThisTurn: false,
  }
  pure val BURNED: Creature =
    creatureAfterMoment(WallStanding, CreatureMoves, InsideWall, CREATURE, 21)

  pure val PLACES: Set[Place] =
    Set(InsideWall, NearBurningSide, NearOtherSide, AwayFromWall)

  run test_wall_asks_for_a_save_only_as_it_appears_and_only_inside =
    all {
      assert(PLACES.forall(place =>
        saveIsDue(WallStanding, WallAppears, place) == (place == InsideWall))),
      assert(Set(CreatureMoves, CreatureEndsTurn, CreatureStartsTurn).forall(moment =>
        PLACES.forall(place => not(saveIsDue(WallStanding, moment, place))))),
      assert(not(saveIsDue(WallGone, WallAppears, InsideWall))),
    }

  run test_wall_save_halves_the_damage_rounding_down =
    all {
      assert(creatureAfterSave(CREATURE, false, 21).hitPoints == 39),
      assert(creatureAfterSave(CREATURE, true, 21).hitPoints == 50),
      assert(creatureAfterSave(CREATURE, false, 61).hitPoints == 0),
    }

  run test_wall_burns_on_entry_and_at_the_end_of_a_turn =
    all {
      assert(PLACES.forall(place =>
        burnIsDue(WallStanding, CreatureMoves, place, CREATURE) ==
          (place == InsideWall))),
      assert(PLACES.forall(place =>
        burnIsDue(WallStanding, CreatureEndsTurn, place, CREATURE) ==
          (place == InsideWall or place == NearBurningSide))),
      assert(PLACES.forall(place =>
        not(burnIsDue(WallStanding, CreatureStartsTurn, place, CREATURE)))),
      assert(BURNED.hitPoints == 39),
    }

  run test_wall_other_side_deals_no_damage =
    assert(Set(WallAppears, CreatureMoves, CreatureEndsTurn, CreatureStartsTurn)
      .forall(moment =>
        creatureAfterMoment(WallStanding, moment, NearOtherSide, CREATURE, 21)
          == CREATURE))

  run test_wall_burns_once_on_entry_and_once_more_as_the_turn_ends = {
    val ended =
      creatureAfterMoment(WallStanding, CreatureEndsTurn, NearBurningSide, BURNED, 21)
    all {
      assert(PLACES.forall(place =>
        creatureAfterMoment(WallStanding, CreatureMoves, place, BURNED, 21)
          == BURNED)),
      assert(ended.hitPoints == 18),
      assert(
        creatureAfterMoment(WallStanding, CreatureEndsTurn, InsideWall, BURNED, 21)
          == ended
      ),
      assert(PLACES.forall(place =>
        Set(CreatureMoves, CreatureEndsTurn).forall(moment =>
          creatureAfterMoment(WallStanding, moment, place, ended, 21) == ended))),
      assert(
        creatureAfterMoment(
          WallStanding,
          CreatureMoves,
          InsideWall,
          creatureOnNextTurn(BURNED),
          21
        ).hitPoints == 18
      ),
    }
  }

  run test_wall_save_does_not_use_up_the_turns_burns = {
    val saved = creatureAfterSave(CREATURE, true, 21)
    all {
      assert(burnIsDue(WallStanding, CreatureEndsTurn, InsideWall, saved)),
      assert(
        creatureAfterMoment(WallStanding, CreatureEndsTurn, InsideWall, saved, 21)
          .hitPoints == 29
      ),
    }
  }

  run test_wall_that_is_gone_burns_nobody =
    assert(Set(CreatureMoves, CreatureEndsTurn).forall(moment =>
      PLACES.forall(place =>
        creatureAfterMoment(WallGone, moment, place, CREATURE, 21) == CREATURE)))

  run test_wall_damage_grows_with_the_slot =
    all {
      assert(wallDamageDice(4) == 5),
      assert(wallDamageDice(5) == 6),
      assert(wallDamageDice(9) == 10),
    }
}
