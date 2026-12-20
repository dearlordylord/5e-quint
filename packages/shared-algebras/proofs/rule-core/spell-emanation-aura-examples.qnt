// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-aura-of-life-emanation-aura
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-holy-aura-emanation-aura
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-conjure-minor-elementals-emanation-aura

module spellEmanationAuraExamples {
  import spellEmanationAura.* from "./spell-emanation-aura"

  // Cleo casts the spell; Al is her ally and Gob an enemy; Dee is a second
  // Cleric with the same spell.
  pure val cleo = 1
  pure val al = 2
  pure val gob = 3
  pure val dee = 4
  pure val lifeSpell = 100
  pure val otherSpell = 200
  pure val holySpell = 300
  pure val necrotic = 10
  pure val radiant = 11

  pure val cast = castAura(cleo, lifeSpell, necrotic, 1)

  pure def settled(result: AuraMembersResult): SpellAura =
    match result {
      | AuraMembersRejected => cast
      | AuraMembersSettled(aura) => aura
    }

  pure def rejected(result: AuraMembersResult): bool =
    match result {
      | AuraMembersRejected => true
      | AuraMembersSettled(_) => false
    }

  pure val withAl = settled(reportMembers(cast, Set(al)))

  run test_spell_aura_caster_resists_from_casting = all {
    assert(resists(Set(cast), cleo, necrotic)),
    assert(not(resists(Set(cast), al, necrotic))),
    assert(damageTaken(Set(cast), cleo, necrotic, 9) == 4),
  }

  run test_spell_aura_reported_allies_resist_only_its_damage_type = all {
    assert(resists(Set(withAl), al, necrotic)),
    assert(not(resists(Set(withAl), al, radiant))),
    assert(not(resists(Set(withAl), gob, necrotic))),
    assert(damageTaken(Set(withAl), gob, necrotic, 9) == 9),
  }

  run test_spell_aura_table_cannot_report_the_caster = all {
    assert(rejected(reportMembers(cast, Set(cleo)))),
    assert(not(rejected(reportMembers(cast, Set(al, gob))))),
  }

  run test_spell_aura_heals_an_ally_at_zero_hit_points = all {
    assert(turnStartHitPoints(Set(withAl), al, 0) == 1),
    assert(turnStartHitPoints(Set(withAl), al, 3) == 0),
    assert(turnStartHitPoints(Set(cast), al, 0) == 0),
    assert(turnStartHitPoints(Set(withAl), cleo, 0) == 0),
  }

  run test_spell_aura_castings_of_one_spell_dont_combine = {
    val deeAura = settled(reportMembers(castAura(dee, lifeSpell, necrotic, 1), Set(al)))
    val otherAura = settled(reportMembers(castAura(dee, otherSpell, necrotic, 1), Set(al)))
    all {
      assert(turnStartHitPoints(Set(withAl, deeAura), al, 0) == 1),
      assert(turnStartHitPoints(Set(withAl, otherAura), al, 0) == 2),
      assert(damageTaken(Set(withAl, deeAura), al, necrotic, 9) == 4),
    }
  }

  pure val fiend = 20
  pure val undead = 21
  pure val humanoid = 22
  pure val holy = castChosenAura(cleo, holySpell, Set(fiend, undead))

  run test_chosen_aura_reaches_only_the_reported_creatures = {
    val withCleoAndAl = settled(reportMembers(holy, Set(cleo, al)))
    all {
      assert(not(rejected(reportMembers(holy, Set(cleo))))),
      assert(not(savingThrowAdvantage(Set(holy), cleo))),
      assert(savingThrowAdvantage(Set(withCleoAndAl), cleo)),
      assert(savingThrowAdvantage(Set(withCleoAndAl), al)),
      assert(not(savingThrowAdvantage(Set(withCleoAndAl), gob))),
      assert(not(resists(Set(withCleoAndAl), al, necrotic))),
    }
  }

  run test_chosen_aura_disadvantage_only_for_attackers_not_chosen = {
    val withAlOnly = settled(reportMembers(holy, Set(al)))
    val withGobToo = settled(reportMembers(holy, Set(al, gob)))
    all {
      assert(attackDisadvantage(Set(withAlOnly), gob, al)),
      assert(attackDisadvantage(Set(withAlOnly), cleo, al)),
      assert(not(attackDisadvantage(Set(withAlOnly), al, gob))),
      assert(not(attackDisadvantage(Set(withGobToo), gob, al))),
      assert(not(attackDisadvantage(Set(withAl), gob, al))),
    }
  }

  run test_chosen_aura_melee_hit_save_for_named_attacker_types = {
    val withAl = settled(reportMembers(holy, Set(al)))
    val deeHoly = settled(reportMembers(castChosenAura(dee, holySpell, Set(fiend, undead)), Set(al)))
    all {
      assert(meleeHitSaves(Set(withAl), fiend, al) == Set(holySpell)),
      assert(meleeHitSaves(Set(withAl), undead, al) == Set(holySpell)),
      assert(meleeHitSaves(Set(withAl), humanoid, al) == Set()),
      assert(meleeHitSaves(Set(withAl), fiend, gob) == Set()),
      assert(meleeHitSaves(Set(withAl, deeHoly), fiend, al).size() == 1),
      assert(meleeHitSaves(Set(cast), fiend, al) == Set()),
    }
  }

  pure val elementalsSpell = 400
  pure val acid = 12
  pure val cold = 13
  pure val fire = 14
  pure val lightning = 15
  pure val elementalTypes = Set(acid, cold, fire, lightning)
  pure val elementals = castOriginHitDamageAura(cleo, elementalsSpell, slotScaledDice(2, 4, 4), elementalTypes)

  run test_origin_hit_damage_only_on_reported_creatures = {
    val withGob = settled(reportMembers(elementals, Set(gob)))
    all {
      assert(originHitDamage(Set(elementals), cleo, gob, fire) == NoOriginHitDamage),
      assert(originHitDamage(Set(withGob), cleo, gob, fire) == OriginHitDamageDice(2)),
      assert(originHitDamage(Set(withGob), cleo, al, fire) == NoOriginHitDamage),
      assert(not(inAura(elementals, cleo))),
    }
  }

  run test_origin_hit_damage_only_for_the_caster_and_its_types = {
    val withGob = settled(reportMembers(elementals, Set(gob)))
    all {
      assert(originHitDamage(Set(withGob), al, gob, fire) == NoOriginHitDamage),
      assert(originHitDamage(Set(withGob), cleo, gob, radiant) == OriginHitDamageRejected),
      assert(originHitDamage(Set(withGob), cleo, gob, lightning) == OriginHitDamageDice(2)),
    }
  }

  run test_origin_hit_damage_scales_with_the_slot = {
    val upcast = settled(reportMembers(
      castOriginHitDamageAura(cleo, elementalsSpell, slotScaledDice(2, 4, 6), elementalTypes),
      Set(gob)))
    assert(originHitDamage(Set(upcast), cleo, gob, cold) == OriginHitDamageDice(4))
  }
}
