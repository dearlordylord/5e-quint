// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-turn-end-ethereal-phase

module spellTurnEndEtherealPhaseExamples {
  import spellTurnEndEtherealPhase.* from "./spell-turn-end-ethereal-phase"

  // Blink: 1d6, 4 or higher, for one minute.
  pure val BLINK_ROLL: PhaseRoll = { dieSize: 6, phasesOnAtLeast: 4 }
  pure val PRESENT: Caster =
    { plane: OriginPlane, turnEndsLeft: 0, dead: false }
  pure val BLINKING: Caster = cast(PRESENT, 10)

  // The caster's next `count` turns, each ending with the same face.
  pure def afterRounds(caster: Caster, count: int, face: int): Caster =
    1.to(count).fold(
      caster, (current, _) => turnStarts(turnEnds(current, BLINK_ROLL, face))
    )

  run test_ethereal_phase_low_half_stays_and_high_half_vanishes =
    all {
      assert(1.to(6).forall(face => rollIsValid(BLINK_ROLL, face))),
      assert(not(rollIsValid(BLINK_ROLL, 0))),
      assert(not(rollIsValid(BLINK_ROLL, 7))),
      assert(
        1.to(3).forall(face =>
          turnEnds(BLINKING, BLINK_ROLL, face).plane == OriginPlane)
      ),
      assert(
        4.to(6).forall(face =>
          turnEnds(BLINKING, BLINK_ROLL, face).plane == EtherealPlane)
      ),
    }

  run test_ethereal_phase_ends_as_the_next_turn_starts = {
    val away = turnEnds(BLINKING, BLINK_ROLL, 6)
    all {
      assert(turnStarts(away).plane == OriginPlane),
      assert(rollsAtTurnEnd(turnStarts(away))),
    }
  }

  run test_ethereal_phase_is_rolled_ten_times = {
    val lastTurn = afterRounds(BLINKING, 9, 1)
    val away = turnEnds(lastTurn, BLINK_ROLL, 4)
    all {
      assert(rollsAtTurnEnd(BLINKING)),
      assert(rollsAtTurnEnd(lastTurn)),
      assert(away.plane == EtherealPlane),
      assert(turnStarts(away).plane == OriginPlane),
      assert(not(rollsAtTurnEnd(turnStarts(away)))),
      assert(turnEnds(turnStarts(away), BLINK_ROLL, 6).plane == OriginPlane),
    }
  }

  run test_ethereal_phase_ends_with_the_minute = {
    val lastTurn = afterRounds(BLINKING, 9, 1)
    val away = turnEnds(lastTurn, BLINK_ROLL, 4)
    val awayBefore = turnEnds(afterRounds(BLINKING, 8, 1), BLINK_ROLL, 4)
    all {
      // The last roll's trip is cut short by the end of the spell.
      assert(away.plane == EtherealPlane),
      assert(roundStarts(away).plane == OriginPlane),
      assert(not(rollsAtTurnEnd(roundStarts(away)))),
      // One turn earlier the spell goes on, and so does the trip.
      assert(roundStarts(awayBefore) == awayBefore),
      assert(awayBefore.plane == EtherealPlane),
      assert(turnStarts(roundStarts(awayBefore)) == lastTurn),
      // The start of the caster's turn is no later when it is first in the round.
      assert(roundStarts(turnStarts(away)) == roundStarts(away)),
    }
  }

  run test_ethereal_phase_second_casting_starts_the_minute_again =
    assert(cast(afterRounds(BLINKING, 4, 6), 10) == BLINKING)

  run test_ethereal_phase_dead_caster_rolls_nothing = {
    val dead = { ...BLINKING, dead: true }
    all {
      assert(not(rollsAtTurnEnd(dead))),
      assert(turnEnds(dead, BLINK_ROLL, 6) == dead),
    }
  }

  run test_ethereal_phase_is_dispelled_only_within_reach = {
    val away = turnEnds(BLINKING, BLINK_ROLL, 4)
    all {
      assert(not(rollsAtTurnEnd(dispelledFrom(BLINKING, OriginPlane)))),
      assert(dispelledFrom(away, OriginPlane) == away),
    }
  }

  run test_ethereal_phase_puts_the_caster_out_of_reach_and_sight = {
    val away = turnEnds(BLINKING, BLINK_ROLL, 5)
    all {
      assert(affects(OriginPlane, BLINKING.plane)),
      assert(not(affects(OriginPlane, away.plane))),
      assert(not(affects(away.plane, OriginPlane))),
      assert(affects(away.plane, EtherealPlane)),
      assert(isPerceived(BLINKING, OriginPlane, false)),
      assert(not(isPerceived(away, OriginPlane, false))),
      assert(isPerceived(away, OriginPlane, true)),
    }
  }
}
