// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-sunlight-emission

module spellSunlightEmissionCoreExamples {
  import spellSunlightEmissionCore.* from "./spell-sunlight-emission-core"

  pure val castDarkness = { level: 2, duration: OnConcentration }
  pure val glyphDarkness = { level: 2, duration: FullDuration }
  pure val strongDarkness = { level: 4, duration: OnConcentration }

  pure val inDarkness = { sunlit: false, darkness: [castDarkness], casterConcentrates: true }
  pure val inSunlight = { sunlit: true, darkness: [], casterConcentrates: false }

  run test_sunlight_is_bright_for_60_feet_and_dim_for_60_more = all {
    assert(illuminationAt(FromPoint, 60, false) == BrightLight),
    assert(illuminationAt(FromPoint, 61, false) == DimLight),
    assert(illuminationAt(FromPoint, 120, false) == DimLight),
    assert(illuminationAt(FromPoint, 121, false) == NoLight),
  }

  run test_opaque_cover_blocks_sunlight_from_an_object_only = all {
    assert(0.to(130).forall(feet => illuminationAt(FromObject, feet, true) == NoLight)),
    assert(0.to(130).forall(feet =>
      illuminationAt(FromPoint, feet, true) == illuminationAt(FromPoint, feet, false))),
    assert(illuminationAt(FromObject, 60, false) == BrightLight),
  }

  run test_sunlight_dispels_darkness_up_to_level_3_that_it_overlaps = all {
    assert(2.to(9).filter(level => sunlightDispels({ level: level, duration: OnConcentration }, true)) == Set(2, 3)),
    assert(2.to(9).forall(level => not(sunlightDispels({ level: level, duration: OnConcentration }, false)))),
  }

  run test_sunlight_over_darkness_ends_it_and_its_concentration = all {
    assert(battleAfterSunlight(inDarkness, true) == inSunlight),
    assert(battleAfterSunlight(inDarkness, false) == { ...inDarkness, sunlit: true }),
  }

  run test_darkness_from_a_glyph_ends_without_its_casters_other_concentration = {
    val concentratingElsewhere = { ...inDarkness, darkness: [glyphDarkness] }
    assert(battleAfterSunlight(concentratingElsewhere, true) == { ...inSunlight, casterConcentrates: true })
  }

  run test_darkness_cast_into_sunlight_is_dispelled_at_once = all {
    assert(battleAfterDarkness(inSunlight, castDarkness, true) == inSunlight),
    // It took the caster's Concentration from the spell that held it.
    assert(battleAfterDarkness({ ...inSunlight, casterConcentrates: true }, castDarkness, true) == inSunlight),
    assert(battleAfterDarkness({ ...inSunlight, casterConcentrates: true }, glyphDarkness, true)
      == { ...inSunlight, casterConcentrates: true }),
  }

  run test_level_4_darkness_and_sunlight_coexist = all {
    assert(battleAfterDarkness(inSunlight, strongDarkness, true)
      == { sunlit: true, darkness: [strongDarkness], casterConcentrates: true }),
    assert(battleAfterSunlight({ ...inDarkness, darkness: [strongDarkness] }, true)
      == { sunlit: true, darkness: [strongDarkness], casterConcentrates: true }),
  }

  run test_an_overlap_that_comes_later_ends_the_darkness_too = {
    val apart = battleAfterSunlight(inDarkness, false)
    assert(battleAfterOverlap(apart, 0, true) == inSunlight)
  }

  run test_sunlight_lasts_an_hour = all {
    assert(sunlitAfterRounds(599)),
    assert(not(sunlitAfterRounds(600))),
  }
}
