// -*- mode: Bluespec; -*-

module battleRuntimeGustOfWindTests {
  import battleRuntimeGustOfWind.* from "./battle-runtime-gust-of-wind"
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeSpellCastResources.* from "./battle-runtime-spell-cast-resources"
  import battleRuntimeTurnAdvancement.* from "./battle-runtime-turn-advancement"

  run test_gust_of_wind_line_runtime_support = {
    val cast = resolveGustOfWindLineCast(
      { battle: initialState, effect: NoGustOfWindLine },
      Fighter,
      2,
      1,
      10,
      noHeightenedSpellTarget,
      Set(Goblin),
      Set(),
      true,
    )
    val sameTurnChange = resolveGustOfWindLineDirectionChange(cast, Fighter, 20)
    val laterTurn = { ...cast, battle: endTurn(endTurn(cast.battle)) }
    val changed = resolveGustOfWindLineDirectionChange(laterTurn, Fighter, 20)
    all {
      assert(not(cast.battle.actionAvailable)),
      assert(cast.battle.fighter.concentrating),
      assert(battleActorHasCommittedSpellSlotUse(cast.battle, Fighter)),
      assert(gustOfWindLineMovementFactValid(sameTurnChange.effect, Fighter, 1, 10, false, 5, 5, 10)),
      assert(sameTurnChange.battle.bonusActionAvailable),
      assert(gustOfWindLineMovementFactValid(changed.effect, Fighter, 1, 20, false, 5, 5, 10)),
      assert(not(gustOfWindLineMovementFactValid(changed.effect, Fighter, 1, 20, false, 5, 5, 5))),
      // A Prone mover crawls: 5 feet against the wind cost 5 + 5 + 5 crawling.
      assert(gustOfWindLineMovementFactValid(changed.effect, Fighter, 1, 20, true, 5, 5, 15)),
      assert(not(gustOfWindLineMovementFactValid(changed.effect, Fighter, 1, 20, true, 5, 5, 10))),
      assert(gustOfWindLineSaveFactsValid(changed.effect, Fighter, 1, 20, true, false, 0, false)),
      assert(gustOfWindLineSaveFactsValid(changed.effect, Fighter, 1, 20, true, true, 15, false)),
      assert(not(gustOfWindLineSaveFactsValid(changed.effect, Fighter, 1, 20, true, true, 15, true))),
      assert(not(changed.battle.bonusActionAvailable)),
    }
  }

  run test_heightened_gust_of_wind_line_target_survives_direction_change = {
    val cast = resolveGustOfWindLineCast(
      { battle: initialState, effect: NoGustOfWindLine },
      Fighter,
      2,
      1,
      10,
      HeightenedSpellTarget({ target: Goblin }),
      Set(Goblin),
      Set(),
      true,
    )
    val laterTurn = { ...cast, battle: endTurn(endTurn(cast.battle)) }
    val changed = resolveGustOfWindLineDirectionChange(laterTurn, Fighter, 20)
    all {
      assert(gustOfWindLineHeightenedDisadvantageApplies(cast.effect, Goblin)),
      assert(not(gustOfWindLineHeightenedDisadvantageApplies(cast.effect, Fighter))),
      assert(gustOfWindLineHeightenedDisadvantageApplies(changed.effect, Goblin)),
      assert(gustOfWindLineSaveFactsValid(changed.effect, Fighter, 1, 20, true, true, 15, false)),
      assert(gustOfWindLineMovementFactValid(changed.effect, Fighter, 1, 20, false, 5, 5, 10)),
    }
  }

  run test_feature_protected_gust_of_wind_line_target_survives_direction_change = {
    pure def castAffecting(affected: Set[Actor]): GustOfWindLineRuntimeState = resolveGustOfWindLineCast(
      { battle: initialState, effect: NoGustOfWindLine },
      Fighter,
      2,
      1,
      10,
      noHeightenedSpellTarget,
      affected,
      Set(Goblin),
      true,
    )
    val cast = castAffecting(Set(Goblin))
    val laterTurn = { ...cast, battle: endTurn(endTurn(cast.battle)) }
    val changed = resolveGustOfWindLineDirectionChange(laterTurn, Fighter, 20)
    all {
      assert(gustOfWindLineSaveSucceedsAutomatically(cast.effect, Goblin)),
      assert(not(gustOfWindLineSaveSucceedsAutomatically(cast.effect, Fighter))),
      assert(gustOfWindLineMovementFactValid(changed.effect, Fighter, 1, 20, false, 5, 5, 10)),
      assert(gustOfWindLineSaveSucceedsAutomatically(changed.effect, Goblin)),
      // A chosen creature the cast didn't affect stays unprotected.
      assert(not(gustOfWindLineSaveSucceedsAutomatically(castAffecting(Set()).effect, Goblin))),
    }
  }
}
