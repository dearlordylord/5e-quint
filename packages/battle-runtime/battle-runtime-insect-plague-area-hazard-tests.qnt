// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-insect-plague-area-hazard
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.INSECT_PLAGUE_AREA_HAZARD_LIFECYCLE

module battleRuntimeInsectPlagueAreaHazardTests {
  import battleRuntimeAreaTriggerTiming.* from "./battle-runtime-area-trigger-timing"
  import battleRuntimeInsectPlagueAreaHazard.* from "./battle-runtime-insect-plague-area-hazard"
  import battleRuntimeStandingAreaTurn.* from "./battle-runtime-standing-area-turn"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"

  pure val healthy: CreatureVitals = {
    kind: PlayerCharacter,
    hitPoints: 100,
    hitPointMaximum: 100,
    temporaryHitPoints: 0,
    dead: false,
    unconscious: false,
  }

  pure val opened: InsectPlagueBattle = {
    turn: newAreaTurn(AreaCaster),
    spellSaveDc: 13,
    speedFeet: 30,
    slotLevels: Set(4, 5, 7),
    swarm: NoInsectPlague,
    question: NoInsectPlagueQuestion,
    caster: healthy,
    first: healthy,
    second: healthy,
  }

  pure def struck(
    battle: InsectPlagueBattle,
    creature: AreaCreature,
    succeeded: bool,
    rolled: int,
  ): InsectPlagueBattle =
    battle
      .beginInsectPlagueSave(creature, CreatureEntersArea)
      .answerInsectPlagueSave(succeeded)
      .answerInsectPlagueDamage(rolled)

  run test_insect_plague_cast_takes_a_level_five_slot_or_higher = {
    val cast = castInsectPlague(opened, 7)
    all {
      assert(insectPlagueCastLevels(opened) == Set(5, 7)),
      assert(insectPlagueCastLevels(cast) == Set()),
      assert(insectPlagueCastLevels(endInsectPlagueTurn(cast)) == Set()),
      assert(cast.swarm == InsectPlagueSwarms({ damageDice: 6, durationTicks: 100 })),
    }
  }

  run test_insect_plague_saves_once_a_turn_and_again_on_the_next = {
    val once = struck(castInsectPlague(opened, 5), FirstCreature, false, 21)
    val twice = struck(endInsectPlagueTurn(once), FirstCreature, true, 21)
    all {
      assert(once.first.hitPoints == 79),
      assert(insectPlagueSavesDue(once).map(((creature, _)) => creature) == Set(AreaCaster, SecondCreature)),
      assert(insectPlagueSavesDue(endInsectPlagueTurn(once)) == Set(
        (AreaCaster, CreatureEntersArea),
        (FirstCreature, CreatureEntersArea),
        (FirstCreature, CreatureEndsTurnInArea),
        (SecondCreature, CreatureEntersArea),
      )),
      assert(twice.first.hitPoints == 69),
    }
  }

  run test_insect_plague_obscurement_ends_with_the_swarm = {
    val cast = castInsectPlague(opened, 5)
    val ended = endInsectPlagueConcentration(cast)
    all {
      assert(insectPlagueAreaObscurement(opened) == "unobscured"),
      assert(insectPlagueAreaLightlyObscured(cast)),
      assert(insectPlagueAreaObscurement(cast) == "lightlyObscured"),
      assert(not(insectPlagueAreaLightlyObscured(ended))),
      assert(insectPlagueAreaObscurement(ended) == "unobscured"),
    }
  }

  run test_insect_plague_ends_with_the_casters_concentration = {
    val asked = struck(castInsectPlague(opened, 5), AreaCaster, false, 23)
    val cast = castInsectPlague(opened, 5)
    val fallen =
      struck({ ...cast, caster: { ...cast.caster, hitPoints: 23 } }, AreaCaster, false, 23)
    all {
      assert(asked.question == InsectPlagueConcentrationQuestion({ damage: 23, dc: 11 })),
      assert(insectPlagueActive(answerInsectPlagueConcentration(asked, true))),
      assert(not(insectPlagueActive(answerInsectPlagueConcentration(asked, false)))),
      assert(not(insectPlagueActive(fallen))),
      assert(fallen.question == NoInsectPlagueQuestion),
    }
  }

  run test_insect_plague_lasts_a_hundred_rounds = {
    val expiring = {
      ...opened,
      turn: newAreaTurn(SecondCreature),
      swarm: InsectPlagueSwarms({ damageDice: 4, durationTicks: 1 }),
    }
    all {
      assert(not(insectPlagueActive(endInsectPlagueTurn(expiring)))),
      assert(insectPlagueActive(endInsectPlagueTurn({ ...expiring, turn: newAreaTurn(AreaCaster) }))),
    }
  }
}
