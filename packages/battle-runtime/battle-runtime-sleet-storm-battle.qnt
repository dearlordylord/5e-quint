// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-sleet-storm-area-hazard
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.SLEET_STORM_AREA_HAZARD_LIFECYCLE
//
// Sleet Storm in a battle of its caster and two other creatures, who take turns
// in this order. The first of them can concentrate on Blur. The rules, in
// .references/srd-5.2.1:
//
// - spells.md:5024-5035: the casting, who saves and when, and what a failed
//   save does. The numbers stand beside their lines below.
// - rules-glossary.md:453-459: what ends Concentration.
// - rules-glossary.md:754: the Dodge action and Dexterity saving throws.
// - rules-glossary.md:1187: how a Prone creature moves and stands up.
// - battle-runtime-standing-area-turn.qnt has what the standing areas share.
//
// Left out:
// - The caster's end of Concentration on another creature's turn (issue #1540).
// - Exposed flames, the range and the place of the Cylinder: the table's.
// - The end of Blur after its minute.
// - Attack-roll effects of Dodge and Prone (rules-glossary.md:754, 1189).
// - Choosing the order of expiry and a turn-start save (rules-glossary.md:1297).
//   These traces always expire the storm first on the caster's turn.

module battleRuntimeSleetStormBattle {
  import battleRuntimeAreaTriggerTiming.* from "./battle-runtime-area-trigger-timing"
  import battleRuntimePersistentAreaCore.* from "./battle-runtime-persistent-area-core"
  import battleRuntimeStandingAreaTurn.* from "./battle-runtime-standing-area-turn"
  import d20TestRollMode.* from "../shared-algebras/proofs/rule-core/d20-test-roll-mode"

  // spells.md:5026, "Level 3".
  pure val sleetStormMinimumSlotLevel: int = 3
  // :5031, "Concentration, up to 1 minute".
  pure val sleetStormDurationTicks: int = 10
  // :5035, "When a creature enters the Cylinder for the first time on a turn or
  // starts its turn there". Nobody saves when the storm appears.
  pure val sleetStormSaveTimings: Set[AreaEffectTriggerTiming] =
    Set(CreatureEntersArea, CreatureStartsTurnInArea)

  type SleetStormSavingThrowAbility = | SleetStormDexteritySave

  type SleetStormCylinder =
    | NoSleetStorm
    | SleetStormFalls({ durationTicks: int })

  type SleetStormQuestion =
    | NoSleetStormQuestion
    | SleetStormSaveQuestion({
        creature: AreaCreature,
        trigger: AreaEffectTriggerTiming,
        ability: SleetStormSavingThrowAbility,
        dc: int,
        roll: PersistentAreaSaveRoll,
      })

  type SleetStormBattle = {
    turn: AreaTurn,
    spellSaveDc: int,
    speedFeet: int,
    slotLevels: Set[int],
    storm: SleetStormCylinder,
    question: SleetStormQuestion,
    prone: Set[AreaCreature],
    dodging: Set[AreaCreature],
    blurSlots: int,
    firstConcentrates: bool,
  }

  pure def sleetStormActive(battle: SleetStormBattle): bool = battle.storm != NoSleetStorm

  // spells.md:5033: "The area is Heavily Obscured".
  pure def sleetStormAreaObscurement(battle: SleetStormBattle): str =
    if (sleetStormActive(battle)) "heavilyObscured" else "unobscured"

  pure def sleetStormSettled(battle: SleetStormBattle): bool =
    battle.question == NoSleetStormQuestion

  pure def sleetStormActorCanAct(battle: SleetStormBattle): bool =
    sleetStormSettled(battle) and battle.turn.actionAvailable

  pure def spendSleetStormAction(battle: SleetStormBattle): SleetStormBattle =
    { ...battle, turn: { ...battle.turn, actionAvailable: false } }

  // :5028, an Action.
  pure def sleetStormCastLevels(battle: SleetStormBattle): Set[int] =
    if (sleetStormActorCanAct(battle) and battle.turn.acting == AreaCaster)
      battle.slotLevels.filter(level => level >= sleetStormMinimumSlotLevel)
    else
      Set()

  // Another casting ends the Concentration on the first (rules-glossary.md:455).
  // A higher slot changes nothing: the spell has no text on it.
  pure def castSleetStorm(battle: SleetStormBattle, slotLevel: int): SleetStormBattle =
    {
      ...battle,
      turn: afterAreaCast(battle.turn),
      slotLevels: battle.slotLevels.exclude(Set(slotLevel)),
      storm: SleetStormFalls({ durationTicks: sleetStormDurationTicks }),
    }

  // spells.md:858-863: Blur takes an Action, a level 2 slot and Concentration.
  pure def canCastBlur(battle: SleetStormBattle): bool =
    sleetStormActorCanAct(battle) and
    battle.turn.acting == FirstCreature and
    battle.blurSlots > 0

  pure def castBlur(battle: SleetStormBattle): SleetStormBattle =
    {
      ...spendSleetStormAction(battle),
      blurSlots: battle.blurSlots - 1,
      firstConcentrates: true,
    }

  pure def dodgeSleetStorm(battle: SleetStormBattle): SleetStormBattle =
    {
      ...spendSleetStormAction(battle),
      dodging: battle.dodging.union(Set(battle.turn.acting)),
    }

  pure def sleetStormSavesDue(
    battle: SleetStormBattle,
  ): Set[(AreaCreature, AreaEffectTriggerTiming)] =
    if (sleetStormSettled(battle) and sleetStormActive(battle))
      areaSavesDue(battle.turn, sleetStormSaveTimings)
    else
      Set()

  // rules-glossary.md:754: "you make Dexterity saving throws with Advantage."
  pure def beginSleetStormSave(
    battle: SleetStormBattle,
    creature: AreaCreature,
    trigger: AreaEffectTriggerTiming,
  ): SleetStormBattle =
    {
      ...battle,
      question: SleetStormSaveQuestion({
        creature: creature,
        trigger: trigger,
        ability: SleetStormDexteritySave,
        dc: battle.spellSaveDc,
        roll: {
          ...persistentAreaPlainSaveRoll,
          rollMode: d20TestRollModeFromSources({
            advantage: battle.dodging.contains(creature),
            disadvantage: false,
          }),
        },
      }),
    }

  // :5035: "it must succeed [...] or have the Prone condition and lose
  // Concentration." For the caster, that is the Concentration on the storm.
  pure def answerSleetStormSave(battle: SleetStormBattle, succeeded: bool): SleetStormBattle =
    match battle.question {
      | SleetStormSaveQuestion(save) => {
          val saved = {
            ...battle,
            turn: afterAreaSave(battle.turn, save.creature),
            question: NoSleetStormQuestion,
          }
          if (not(persistentAreaConditionApplies(succeeded)))
            saved
          else {
            val fallen = { ...saved, prone: saved.prone.union(Set(save.creature)) }
            match save.creature {
              | AreaCaster => endSleetStormConcentration(fallen)
              | FirstCreature => { ...fallen, firstConcentrates: false }
              | SecondCreature => fallen
            }
          }
        }
      | _ => battle
    }

  pure def sleetStormActorProne(battle: SleetStormBattle): bool =
    battle.prone.contains(battle.turn.acting)

  pure def sleetStormMovementLeft(battle: SleetStormBattle): int =
    if (sleetStormSettled(battle)) movementLeftFeet(battle.turn, battle.speedFeet) else 0

  // :5035: "Ground in the Cylinder is Difficult Terrain."
  pure def sleetStormMovementCost(battle: SleetStormBattle, areaFeet: int, openFeet: int): int =
    areaMovementCostFeet(sleetStormActorProne(battle), areaFeet, openFeet)

  pure def moveThroughSleetStorm(
    battle: SleetStormBattle,
    areaFeet: int,
    openFeet: int,
  ): SleetStormBattle =
    {
      ...battle,
      turn: afterMovement(battle.turn, sleetStormMovementCost(battle, areaFeet, openFeet)),
    }

  // rules-glossary.md:1187: "an amount of movement equal to half your Speed
  // (round down) to right yourself".
  pure def standUpCostFeet(battle: SleetStormBattle): int = battle.speedFeet / 2

  pure def canStandUp(battle: SleetStormBattle): bool =
    sleetStormActorProne(battle) and
    sleetStormMovementLeft(battle) >= standUpCostFeet(battle)

  pure def standUp(battle: SleetStormBattle): SleetStormBattle =
    {
      ...battle,
      turn: afterMovement(battle.turn, standUpCostFeet(battle)),
      prone: battle.prone.exclude(Set(battle.turn.acting)),
    }

  pure def endSleetStormConcentration(battle: SleetStormBattle): SleetStormBattle =
    { ...battle, storm: NoSleetStorm }

  // rules-glossary.md:754: the Dodge lasts "until the start of your next turn".
  pure def endSleetStormTurn(battle: SleetStormBattle): SleetStormBattle = {
    val turn = newAreaTurn(nextAreaCreature(battle.turn.acting))
    {
      ...battle,
      turn: turn,
      dodging: battle.dodging.exclude(Set(turn.acting)),
      storm: match battle.storm {
        | NoSleetStorm => NoSleetStorm
        | SleetStormFalls(storm) => {
            val ticksLeft = areaTicksLeft(turn, storm.durationTicks)
            if (ticksLeft <= 0) NoSleetStorm else SleetStormFalls({ durationTicks: ticksLeft })
          }
      },
    }
  }
}
