// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.PROTOCOL.ZERO_HIT_POINT_MID_RESOLUTION
module battleRuntimeZeroHitPointMidResolutionTests {
  import battleRuntimeZeroHitPointMidResolution.* from "./battle-runtime-zero-hit-point-mid-resolution"
  import zeroHitPointLifecycle.* from "../shared-algebras/proofs/rule-core/zero-hit-point-lifecycle"
  import attackRollDamageDiceCore.* from "../shared-algebras/proofs/rule-core/attack-roll-damage-dice-core"

  pure val shielded: BeamSequenceState = {
    source: standingBeamCreature(4, 12),
    ally: standingBeamCreature(12, 12),
    shieldUp: true,
  }

  // A total of 11 against the ally's own Armor Class of 10.
  pure def elevenAgainstAlly(state: BeamSequenceState): AttackRollOutcome =
    beamAttackOutcome(state, ShieldedAlly, 10, 6, 11)

  run test_the_drop_of_the_source_opens_the_ally_to_the_next_beam = {
    val dropped = resolveBeamDamage(shielded, ShieldSource, 6, false, true)
    all {
      assert(elevenAgainstAlly(shielded) == Miss),
      assert(dropped.source.vitals.hitPoints == 0),
      assert(dropped.source.vitals.unconscious),
      assert(not(dropped.shieldUp)),
      assert(elevenAgainstAlly(dropped) == NormalHit),
    }
  }

  run test_a_source_that_stands_keeps_the_shield_by_its_save = {
    val held = resolveBeamDamage(shielded, ShieldSource, 3, false, true)
    val lost = resolveBeamDamage(shielded, ShieldSource, 3, false, false)
    all {
      assert(held.source.vitals.hitPoints == 1),
      assert(elevenAgainstAlly(held) == Miss),
      assert(elevenAgainstAlly(lost) == NormalHit),
    }
  }

  run test_damage_to_the_ally_asks_for_no_save_and_leaves_the_shield = {
    val struck = resolveBeamDamage(shielded, ShieldedAlly, 5, false, false)
    all {
      assert(beamNeedsConcentrationSave(shielded, ShieldSource)),
      assert(not(beamNeedsConcentrationSave(shielded, ShieldedAlly))),
      assert(struck.ally.vitals.hitPoints == 7),
      assert(struck.shieldUp),
    }
  }

  run test_later_beams_at_a_dropped_source_are_death_saving_throw_failures = {
    val dropped = resolveBeamDamage(shielded, ShieldSource, 6, true, true)
    val struck = resolveBeamDamage(dropped, ShieldSource, 6, false, true)
    val dead = resolveBeamDamage(struck, ShieldSource, 6, true, true)
    all {
      assert(deathSavingThrowFailures(dropped.source.deathSavingThrows) == 0),
      assert(not(beamNeedsConcentrationSave(dropped, ShieldSource))),
      assert(deathSavingThrowFailures(struck.source.deathSavingThrows) == 1),
      assert(dead.source.vitals.dead),
    }
  }

  run test_a_drop_with_the_maximum_left_over_kills = {
    val dead = resolveBeamDamage(shielded, ShieldSource, 16, false, true)
    all {
      assert(dead.source.vitals.dead),
      assert(not(dead.shieldUp)),
    }
  }
}
