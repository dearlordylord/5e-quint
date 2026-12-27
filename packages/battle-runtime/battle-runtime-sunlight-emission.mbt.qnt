// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SUNLIGHT_EMISSION_LIFECYCLE

// Replays the sunlight core against a battle of two creatures who take turns,
// both with Daylight, Darkness and Fog Cloud. One step is one act or one report
// of the table. One Daylight shines at a time, and a battle can start in its last
// rounds.
//
// Left out: Darkness that a glyph releases without Concentration, and the weaker
// light that Darkness dispels. Both have runtime tests.

module battleRuntimeSunlightEmissionMbt {
  import spellSunlightEmissionCore.* from "../shared-algebras/proofs/rule-core/spell-sunlight-emission-core"

  pure val CREATURES: Set[str] = Set("caster", "rival")
  pure val DARKNESS_LEVELS: Set[int] = Set(2, 3, 4)
  pure val LEVEL_THREE_SLOTS: int = 4
  // Both edges of the Bright Light and of the Dim Light.
  pure val DISTANCES: Set[int] = Set(60, 61, 120, 121)

  type Sunlight = { origin: SunlightOrigin, rounds: int }
  type Lit = { distanceFeet: int, opaqueCover: bool, light: str }

  // Each creature's own Darkness and Concentration, under the one sunlight.
  var qBattles: str -> Battle
  // Says something only while the battles are sunlit.
  var qSunlight: Sunlight
  var qActing: str
  var qActionAvailable: bool
  var qLevelThreeSlots: str -> int

  // What the battle shows and asks.
  var qRoundsLeft: int
  var qDarkness: Set[{ caster: str, level: int }]
  var qConcentrating: Set[str]
  // Whose Darkness the acting creature's table can report in the sunlight.
  var qDispersible: Set[str]
  // Whose Darkness the question about a new Daylight lists.
  var qListedForSunlight: Set[str]
  // At which levels the question about new Darkness lists the sunlight.
  var qLevelsListingSunlight: Set[int]
  var qLight: Set[Lit]

  pure def other(creature: str): str = if (creature == "caster") "rival" else "caster"

  pure def onConcentration(level: int): Darkness = { level: level, duration: OnConcentration }

  pure def darknessOf(battles: str -> Battle): Set[{ caster: str, level: int }] =
    CREATURES.filter(creature => battles.get(creature).darkness.length() > 0)
      .map(creature => { caster: creature, level: battles.get(creature).darkness[0].level })

  pure def dispelledIfReached(battles: str -> Battle): Set[str] =
    darknessOf(battles).filter(area => sunlightDispels(onConcentration(area.level), true))
      .map(area => area.caster)

  pure def lightName(illumination: Illumination): str = match illumination {
    | BrightLight => "brightLight"
    | DimLight => "dimLight"
    | NoLight => "darkness"
  }

  pure def lightOf(sunlit: bool, origin: SunlightOrigin): Set[Lit] =
    tuples(DISTANCES, Set(true, false)).map(((distance, covered)) => {
      distanceFeet: distance,
      opaqueCover: covered,
      light: if (sunlit) lightName(illuminationAt(origin, distance, covered)) else "darkness",
    })

  action become(
    battles: str -> Battle,
    sunlight: Sunlight,
    acting: str,
    actionAvailable: bool,
    levelThreeSlots: str -> int
  ): bool = {
    val sunlit = battles.get(acting).sunlit
    all {
      qBattles' = battles,
      qSunlight' = sunlight,
      qActing' = acting,
      qActionAvailable' = actionAvailable,
      qLevelThreeSlots' = levelThreeSlots,
      qRoundsLeft' = if (sunlit) durationRounds - sunlight.rounds else 0,
      qDarkness' = darknessOf(battles),
      qConcentrating' = CREATURES.filter(creature => battles.get(creature).casterConcentrates),
      qDispersible' = if (sunlit) dispelledIfReached(battles) else Set(),
      qListedForSunlight' = if (actionAvailable) dispelledIfReached(battles) else Set(),
      qLevelsListingSunlight' =
        if (sunlit and actionAvailable)
          DARKNESS_LEVELS.filter(level =>
            sunlightDispels(onConcentration(level), true) and (level == 3 implies levelThreeSlots.get(acting) > 0))
        else Set(),
      qLight' = lightOf(sunlit, sunlight.origin),
    }
  }

  pure def dark: Battle = { sunlit: false, darkness: [], casterConcentrates: false }

  // The caster's Daylight has two rounds left, or none was cast yet.
  action init = {
    nondet roundsBefore = Set(0, durationRounds - 2).oneOf()
    val shines = roundsBefore > 0
    become(
      CREATURES.mapBy(_ => if (shines) battleAfterSunlight(dark, false) else dark),
      { origin: FromPoint, rounds: roundsBefore },
      "caster",
      true,
      CREATURES.mapBy(creature =>
        if (shines and creature == "caster") LEVEL_THREE_SLOTS - 1 else LEVEL_THREE_SLOTS)
    )
  }

  // An action and a slot. Slots of the other levels never run out here.
  action cast(battles: str -> Battle, sunlight: Sunlight, level: int): bool = all {
    qActionAvailable,
    level == 3 implies qLevelThreeSlots.get(qActing) > 0,
    become(
      battles,
      sunlight,
      qActing,
      false,
      qLevelThreeSlots.setBy(qActing, slots => if (level == 3) slots - 1 else slots)
    ),
  }

  action doCastSunlight = {
    nondet onObject = Set(true, false).oneOf()
    nondet reached = qListedForSunlight.powerset().oneOf()
    all {
      not(qBattles.get(qActing).sunlit),
      cast(
        CREATURES.mapBy(creature => battleAfterSunlight(qBattles.get(creature), reached.contains(creature))),
        { origin: if (onObject) FromObject else FromPoint, rounds: 0 },
        3
      ),
    }
  }

  action doCastDarkness = {
    nondet level = DARKNESS_LEVELS.oneOf()
    nondet reaches = Set(true, false).oneOf()
    all {
      reaches implies qLevelsListingSunlight.contains(level),
      cast(
        qBattles.setBy(qActing, battle => battleAfterDarkness(battle, onConcentration(level), reaches)),
        qSunlight,
        level
      ),
    }
  }

  // rules-glossary.md, Concentration: starting to concentrate on another spell
  // ends the Concentration before it, and any creature can end its own.
  pure def withoutConcentration(battle: Battle): Battle = {
    ...battle,
    darkness: battle.darkness.select(area => area.duration != OnConcentration),
    casterConcentrates: false,
  }

  action doCastFogCloud = cast(
    qBattles.setBy(qActing, battle => { ...withoutConcentration(battle), casterConcentrates: true }),
    qSunlight,
    1
  )

  // Nothing is cast.
  action goOn(battles: str -> Battle, sunlight: Sunlight, acting: str, actionAvailable: bool): bool =
    become(battles, sunlight, acting, actionAvailable, qLevelThreeSlots)

  action doEndConcentration = all {
    qBattles.get(qActing).casterConcentrates,
    goOn(qBattles.setBy(qActing, withoutConcentration), qSunlight, qActing, qActionAvailable),
  }

  // Somebody carries the lit object into Darkness, or the two come to overlap in
  // another way.
  action doReportOverlap = {
    nondet reached = qDispersible.oneOf()
    goOn(
      qBattles.setBy(reached, battle => battleAfterOverlap(battle, 0, true)),
      qSunlight,
      qActing,
      qActionAvailable
    )
  }

  // The caster is first in Initiative order, so its turn begins a round.
  action doEndTurn = {
    val rounds = qSunlight.rounds + (if (qActing == "rival") 1 else 0)
    goOn(
      CREATURES.mapBy(creature => {
        val battle = qBattles.get(creature)
        { ...battle, sunlit: battle.sunlit and sunlitAfterRounds(rounds) }
      }),
      { ...qSunlight, rounds: rounds },
      other(qActing),
      true
    )
  }

  action step = any {
    doCastSunlight,
    doCastDarkness,
    doCastFogCloud,
    doEndConcentration,
    doReportOverlap,
    doEndTurn,
  }
}
