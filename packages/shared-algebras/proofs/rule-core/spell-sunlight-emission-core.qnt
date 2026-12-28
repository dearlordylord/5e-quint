// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.SUNLIGHT_EMISSION_LIFECYCLE
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-sunlight-emission

module spellSunlightEmissionCore {
  // SRD 5.2.1 spells.md, Daylight: "sunlight spreads from a point within range
  // and fills a 60-foot-radius Sphere. The sunlight's area is Bright Light and
  // sheds Dim Light for an additional 60 feet." The spell can be cast on an
  // object instead, and "Covering that object with something opaque ... blocks
  // the sunlight."
  type SunlightOrigin = | FromPoint | FromObject

  type Illumination = | BrightLight | DimLight | NoLight

  pure val brightRadiusFeet = 60
  pure val dimAdditionalFeet = 60
  pure val durationRounds = 600

  pure def sunlightShines(origin: SunlightOrigin, opaqueCover: bool): bool =
    not(origin == FromObject and opaqueCover)

  pure def illuminationAt(origin: SunlightOrigin, distanceFeet: int, opaqueCover: bool): Illumination =
    if (not(sunlightShines(origin, opaqueCover))) NoLight
    else if (distanceFeet <= brightRadiusFeet) BrightLight
    else if (distanceFeet <= brightRadiusFeet + dimAdditionalFeet) DimLight
    else NoLight

  // "If any of this spell's area overlaps with an area of Darkness created by a
  // spell of level 3 or lower, that other spell is dispelled."
  pure val dispelledDarknessMaxLevel = 3

  // How a spell's Darkness lasts. A glyph releases a spell "until the end of its
  // full duration" without its caster's Concentration.
  type DarknessDuration = | OnConcentration | FullDuration

  type Darkness = { level: int, duration: DarknessDuration }

  type Battle = {
    sunlit: bool,
    darkness: List[Darkness],
    // Whether the Darkness's caster concentrates, on it or on another spell.
    casterConcentrates: bool,
  }

  // The table reports the overlap, however the two areas came to share space.
  pure def sunlightDispels(darkness: Darkness, overlaps: bool): bool =
    overlaps and darkness.level <= dispelledDarknessMaxLevel

  // Darkness that is dispelled takes its own Concentration with it, and leaves
  // the Concentration on any other spell alone.
  pure def concentratesAfter(battle: Battle, darkness: Darkness): bool =
    battle.casterConcentrates and darkness.duration != OnConcentration

  pure def battleAfterOverlap(battle: Battle, index: int, overlaps: bool): Battle = {
    val darkness = battle.darkness[index]
    if (battle.sunlit and sunlightDispels(darkness, overlaps))
      {
        ...battle,
        darkness: battle.darkness.slice(0, index)
          .concat(battle.darkness.slice(index + 1, battle.darkness.length())),
        casterConcentrates: concentratesAfter(battle, darkness),
      }
    else battle
  }

  pure def battleAfterSunlight(battle: Battle, overlapsFirstDarkness: bool): Battle = {
    val lit = { ...battle, sunlit: true }
    if (battle.darkness.length() == 0) lit
    else battleAfterOverlap(lit, 0, overlapsFirstDarkness)
  }

  // Darkness cast into sunlight appears and is dispelled at once. A cast on
  // Concentration ends the Concentration before it either way.
  pure def battleAfterDarkness(battle: Battle, darkness: Darkness, overlaps: bool): Battle = {
    val appeared = {
      ...battle,
      darkness: [darkness]
        .concat(battle.darkness.select(other => darkness.duration != OnConcentration or other.duration != OnConcentration)),
      casterConcentrates: battle.casterConcentrates or darkness.duration == OnConcentration,
    }
    battleAfterOverlap(appeared, 0, overlaps)
  }

  pure def sunlitAfterRounds(rounds: int): bool = rounds < durationRounds
}
