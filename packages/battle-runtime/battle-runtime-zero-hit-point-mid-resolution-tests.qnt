// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.PROTOCOL.ZERO_HIT_POINT_MID_RESOLUTION
module battleRuntimeZeroHitPointMidResolutionTests {
  import battleRuntimeZeroHitPointMidResolution.* from "./battle-runtime-zero-hit-point-mid-resolution"
  import zeroHitPointLifecycle.* from "../shared-algebras/proofs/rule-core/zero-hit-point-lifecycle"
  import attackRollDamageDiceCore.* from "../shared-algebras/proofs/rule-core/attack-roll-damage-dice-core"
  import d20TestCircumstanceCore.* from "../shared-algebras/proofs/rule-core/d20-test-circumstance-core"
  import d20TestRollMode.* from "../shared-algebras/proofs/rule-core/d20-test-roll-mode"
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeHitPoints.* from "./battle-runtime-hit-points"
  import battleRuntimeArmorClass.* from "./battle-runtime-armor-class"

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
      assert(beamNeedsConcentrationSave(shielded, ShieldSource, 1)),
      assert(not(beamNeedsConcentrationSave(shielded, ShieldedAlly, 1))),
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
      assert(not(beamNeedsConcentrationSave(dropped, ShieldSource, 6))),
      assert(deathSavingThrowFailures(struck.source.deathSavingThrows) == 1),
      assert(dead.source.vitals.dead),
    }
  }

  run test_unconscious_and_prone_cancel_at_range_and_only_prone_outlasts_the_drop = {
    val dropped = resolveBeamDamage(shielded, ShieldSource, 6, false, true)
    val awake = {
      ...dropped,
      source: { ...dropped.source, vitals: { ...dropped.source.vitals, unconscious: false } },
    }
    pure def modeIs(state: BeamSequenceState, mode: D20TestRollMode): bool =
      attackRollModeMatches(beamAttackRollMode(state, ShieldSource, 30), mode)
    all {
      assert(modeIs(shielded, NormalD20TestRoll)),
      assert(modeIs(dropped, NormalD20TestRoll)),
      assert(modeIs(awake, DisadvantageD20TestRoll)),
    }
  }

  run test_the_drop_leaves_the_weapon_on_the_ground_when_the_source_wakes = {
    val dropped = resolveBeamDamage(shielded, ShieldSource, 6, false, true)
    val standing = resolveBeamDamage(shielded, ShieldSource, 3, false, true)
    val awake = {
      ...dropped.source,
      vitals: { ...dropped.source.vitals, hitPoints: 1, unconscious: false },
    }
    all {
      assert(shielded.source.weaponInHand),
      assert(standing.source.weaponInHand),
      assert(not(dropped.source.weaponInHand)),
      assert(dropped.ally.weaponInHand),
      assert(not(beamCreatureAfterDamage(awake, 0, false).weaponInHand)),
    }
  }

  // The battle model owns these two rules too: battleRuntimeHitPoints ends
  // Concentration, and battleRuntimeArmorClass adds the shield's bonus.
  run test_the_battle_model_agrees_on_concentration_and_the_shield = {
    val concentrating = { ...initialState.fighter, hp: 4, concentrating: true }
    all {
      assert(Set(1, 3, 4, 6, 20).forall(damage => Set(true, false).forall(succeeded =>
        resolveBeamDamage(shielded, ShieldSource, damage, false, succeeded).shieldUp ==
          applyDamage(concentrating, damage, 1, succeeded).concentrating
      ))),
      assert(Set(true, false).forall(up =>
        beamTargetArmorClass({ ...shielded, shieldUp: up }, ShieldedAlly, 10) ==
          activeEffectArmorClass(10, 0, if (up) Set(ShieldOfFaithArmorClassBonus) else Set())
      )),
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
