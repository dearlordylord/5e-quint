// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-spatial-manifestation-save-damage

module spellSpatialManifestationSaveDamageExamples {
  import spellSpatialManifestationSaveDamage.* from "./spell-spatial-manifestation-save-damage"

  // Creature 1 enters on its own turn and fails.
  pure val ENTERS: Occurrence = {
    creature: 1,
    isEnemy: true,
    moment: CreatureEnters,
    currentActor: 1,
    succeeded: false,
    hasEvasion: false,
    defense: OrdinaryDefense,
    curseDamage: 0,
  }

  pure def damageOf(result: SaveResult): int =
    match result {
      | NoSave => 0
      | Saved(saved) => saved.damageTaken
    }

  pure def after(manifestation: Manifestation, occurrence: Occurrence): Manifestation =
    match saveAgainst(manifestation, occurrence) {
      | NoSave => manifestation
      | Saved(saved) => saved.manifestation
    }

  pure def dealtBy(manifestation: Manifestation): int =
    match manifestation {
      | Vanished => -1
      | Present(guardian) => guardian.damageDealt
    }

  pure def hasDealt(damage: int): Manifestation =
    Present({ damageDealt: damage, savedThisTurn: Set() })

  run test_spatial_manifestation_saves_at_two_moments_only =
    all {
      assert(damageOf(saveAgainst(appeared, ENTERS)) == 20),
      assert(damageOf(saveAgainst(appeared, { ...ENTERS, moment: CreatureStartsTurn })) == 20),
      assert(saveAgainst(appeared, { ...ENTERS, moment: ManifestationAppears }) == NoSave),
      assert(saveAgainst(appeared, { ...ENTERS, moment: CreatureEndsTurn }) == NoSave),
      assert(saveAgainst(Vanished, ENTERS) == NoSave),
    }

  run test_spatial_manifestation_entry_counts_on_any_turn = {
    val onAnothersTurn = { ...ENTERS, currentActor: 2 }
    all {
      assert(damageOf(saveAgainst(appeared, onAnothersTurn)) == 20),
      assert(saveAgainst(appeared, { ...onAnothersTurn, moment: CreatureStartsTurn }) == NoSave),
    }
  }

  run test_spatial_manifestation_affects_enemies_alone =
    assert(saveAgainst(appeared, { ...ENTERS, isEnemy: false }) == NoSave)

  run test_spatial_manifestation_one_save_a_turn_whichever_trigger = {
    val started = after(appeared, { ...ENTERS, moment: CreatureStartsTurn })
    val entered = after(appeared, ENTERS)
    all {
      assert(saveAgainst(started, ENTERS) == NoSave),
      assert(saveAgainst(entered, ENTERS) == NoSave),
      assert(damageOf(saveAgainst(started, { ...ENTERS, creature: 2 })) == 20),
      assert(damageOf(saveAgainst(onNextTurn(started), ENTERS)) == 20),
      assert(dealtBy(onNextTurn(started)) == 20),
    }
  }

  // The total once rose by what the creature took: 10 for a Resistant one and
  // nothing for an Immune one.
  run test_spatial_manifestation_counts_the_damage_dealt_not_the_damage_taken = {
    val succeeds = { ...ENTERS, succeeded: true }
    val resistant = { ...ENTERS, defense: ResistantToDamage }
    val vulnerable = { ...ENTERS, defense: VulnerableToDamage }
    val immune = { ...ENTERS, defense: ImmuneToDamage }
    all {
      assert(damageOf(saveAgainst(appeared, ENTERS)) == 20),
      assert(dealtBy(after(appeared, ENTERS)) == 20),
      assert(damageOf(saveAgainst(appeared, succeeds)) == 10),
      assert(dealtBy(after(appeared, succeeds)) == 10),
      assert(damageOf(saveAgainst(appeared, resistant)) == 10),
      assert(dealtBy(after(appeared, resistant)) == 20),
      assert(damageOf(saveAgainst(appeared, { ...resistant, succeeded: true })) == 5),
      assert(dealtBy(after(appeared, { ...resistant, succeeded: true })) == 10),
      assert(damageOf(saveAgainst(appeared, vulnerable)) == 40),
      assert(dealtBy(after(appeared, vulnerable)) == 20),
      assert(damageOf(saveAgainst(appeared, immune)) == 0),
      assert(dealtBy(after(appeared, immune)) == 20),
    }
  }

  run test_spatial_manifestation_evasion_changes_the_damage_dealt = {
    val evades = { ...ENTERS, hasEvasion: true }
    all {
      assert(damageOf(saveAgainst(appeared, evades)) == 10),
      assert(dealtBy(after(appeared, evades)) == 10),
      assert(damageOf(saveAgainst(appeared, { ...evades, succeeded: true })) == 0),
      assert(dealtBy(after(appeared, { ...evades, succeeded: true })) == 0),
    }
  }

  run test_spatial_manifestation_vanishes_at_its_total = {
    all {
      assert(after(hasDealt(40), ENTERS) == Vanished),
      assert(dealtBy(after(hasDealt(40), { ...ENTERS, succeeded: true })) == 50),
      // The damage that takes it past its total is dealt in full.
      assert(damageOf(saveAgainst(hasDealt(55), ENTERS)) == 20),
      assert(after(hasDealt(55), ENTERS) == Vanished),
      // An Immune creature wears it down too.
      assert(after(hasDealt(40), { ...ENTERS, defense: ImmuneToDamage }) == Vanished),
    }
  }

  run test_spatial_manifestation_curse_damage_does_not_count = {
    val cursed = { ...ENTERS, succeeded: true, curseDamage: 8 }
    all {
      assert(damageOf(saveAgainst(appeared, cursed)) == 18),
      assert(dealtBy(after(appeared, cursed)) == 10),
      assert(dealtBy(after(hasDealt(45), cursed)) == 55),
    }
  }
}
