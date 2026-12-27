// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-web-restraint-hazard
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.WEB_RESTRAINT_HAZARD_LIFECYCLE
//
// Web in a battle of its caster and two other creatures, who take turns in this
// order. The rules, in .references/srd-5.2.1:
//
// - spells.md:5908-5923: the casting, who saves and when, what a failed save
//   does, and how a creature gets free. The numbers stand beside their lines
//   below.
// - rules-glossary.md:453-459: what ends Concentration.
// - rules-glossary.md:754-756: the Dodge action and Dexterity saving throws.
// - rules-glossary.md:1218-1222: the Restrained condition.
// - battle-runtime-standing-area-turn.qnt has what the standing areas share.
//
// Left out:
// - A creature that leaves the webs on another creature's turn. It is free then
//   (:5921), but the battle takes the report on its own turn only (issue #1605).
// - A save after Speed recovers from 0 restores a lost Dodge in the engine
//   (issue #1606). Igor ruled that those benefits stay lost until another Dodge.
//   No such creature saves again before its next turn in these traces.
// - The 2d4 Fire damage from burning webs (:5925) and their 5-foot depth when
//   layered over a flat surface (:5919). The table reports support and fire;
//   these traces only report collapse when nothing holds the webs.
// - Attack-roll effects of Dodge and Restrained (rules-glossary.md:754, 1220).
// - Choosing the order of expiry and a turn-start save (rules-glossary.md:1297).
//   These traces always expire the webs first on the caster's turn.
// - The caster's end of Concentration on another creature's turn (issue #1540).
// - The range and the place of the Cube: the table's.

module battleRuntimeWebBattle {
  import battleRuntimeAreaTriggerTiming.* from "./battle-runtime-area-trigger-timing"
  import battleRuntimePersistentAreaCore.* from "./battle-runtime-persistent-area-core"
  import battleRuntimeStandingAreaTurn.* from "./battle-runtime-standing-area-turn"
  import d20TestRollMode.* from "../shared-algebras/proofs/rule-core/d20-test-roll-mode"

  // spells.md:5910, "Level 2".
  pure val webMinimumSlotLevel: int = 2
  // :5915, "Concentration, up to 1 hour".
  pure val webDurationTicks: int = 600
  // :5921, "The first time a creature enters the webs on a turn or starts its
  // turn there". Nobody saves when the webs appear.
  pure val webSaveTimings: Set[AreaEffectTriggerTiming] =
    Set(CreatureEntersArea, CreatureStartsTurnInArea)

  type WebSavingThrowAbility = | WebDexteritySave
  type WebEscapeCheck = | WebStrengthAthleticsCheck

  type WebCube =
    | NoWebs
    | WebsFill({ durationTicks: int })

  type WebQuestion =
    | NoWebQuestion
    | WebSaveQuestion({
        creature: AreaCreature,
        trigger: AreaEffectTriggerTiming,
        ability: WebSavingThrowAbility,
        dc: int,
        roll: PersistentAreaSaveRoll,
      })
    | WebEscapeQuestion({ check: WebEscapeCheck, dc: int, rollMode: D20TestRollMode })

  type WebBattle = {
    turn: AreaTurn,
    spellSaveDc: int,
    speedFeet: int,
    slotLevels: Set[int],
    webs: WebCube,
    question: WebQuestion,
    restrained: Set[AreaCreature],
    dodging: Set[AreaCreature],
    // Took the Dodge action since its last turn started, and lost its benefits.
    lostDodge: Set[AreaCreature],
  }

  pure def websActive(battle: WebBattle): bool = battle.webs != NoWebs

  // spells.md:5917: "the area within them is Lightly Obscured".
  pure def webAreaObscurement(battle: WebBattle): str =
    if (websActive(battle)) "lightlyObscured" else "unobscured"

  pure def webSettled(battle: WebBattle): bool = battle.question == NoWebQuestion

  pure def webActorRestrained(battle: WebBattle): bool =
    battle.restrained.contains(battle.turn.acting)

  pure def webActorCanAct(battle: WebBattle): bool =
    webSettled(battle) and battle.turn.actionAvailable

  pure def spendWebAction(battle: WebBattle): WebBattle =
    { ...battle, turn: { ...battle.turn, actionAvailable: false } }

  // :5912, an Action.
  pure def webCastLevels(battle: WebBattle): Set[int] =
    if (webActorCanAct(battle) and battle.turn.acting == AreaCaster)
      battle.slotLevels.filter(level => level >= webMinimumSlotLevel)
    else
      Set()

  // Another casting ends the Concentration on the first
  // (rules-glossary.md:455), and with it the hold of the first webs. A higher
  // slot changes nothing: the spell has no text on it.
  pure def castWeb(battle: WebBattle, slotLevel: int): WebBattle =
    {
      ...endWebs(battle),
      turn: afterAreaCast(battle.turn),
      slotLevels: battle.slotLevels.exclude(Set(slotLevel)),
      webs: WebsFill({ durationTicks: webDurationTicks }),
    }

  // rules-glossary.md:756: "You lose these benefits [...] if your Speed is 0."
  pure def dodgeWeb(battle: WebBattle): WebBattle = {
    val dodger = Set(battle.turn.acting)
    if (webActorRestrained(battle))
      { ...spendWebAction(battle), lostDodge: battle.lostDodge.union(dodger) }
    else
      { ...spendWebAction(battle), dodging: battle.dodging.union(dodger) }
  }

  pure def webSavesDue(battle: WebBattle): Set[(AreaCreature, AreaEffectTriggerTiming)] =
    if (webSettled(battle) and websActive(battle))
      areaSavesDue(battle.turn, webSaveTimings)
    else
      Set()

  // rules-glossary.md:754: a Dodge gives "Dexterity saving throws with
  // Advantage", and :1222: a Restrained creature has "Disadvantage on Dexterity
  // saving throws".
  pure def beginWebSave(
    battle: WebBattle,
    creature: AreaCreature,
    trigger: AreaEffectTriggerTiming,
  ): WebBattle =
    {
      ...battle,
      question: WebSaveQuestion({
        creature: creature,
        trigger: trigger,
        ability: WebDexteritySave,
        dc: battle.spellSaveDc,
        roll: {
          ...persistentAreaPlainSaveRoll,
          rollMode: d20TestRollModeFromSources({
            advantage: battle.dodging.contains(creature),
            disadvantage: battle.restrained.contains(creature),
          }),
        },
      }),
    }

  // :5921: "it must succeed [...] or have the Restrained condition while in the
  // webs or until it breaks free." So a success frees nobody.
  pure def answerWebSave(battle: WebBattle, succeeded: bool): WebBattle =
    match battle.question {
      | WebSaveQuestion(save) => {
          val creature = Set(save.creature)
          val saved = {
            ...battle,
            turn: afterAreaSave(battle.turn, save.creature),
            question: NoWebQuestion,
          }
          if (persistentAreaConditionApplies(succeeded))
            {
              ...saved,
              restrained: saved.restrained.union(creature),
              dodging: saved.dodging.exclude(creature),
              lostDodge: saved.lostDodge.union(saved.dodging.intersect(creature)),
            }
          else
            saved
        }
      | _ => battle
    }

  // :5923: "A creature Restrained by the webs can take an action to make a
  // Strength (Athletics) check against your spell save DC."
  pure def canEscapeWebs(battle: WebBattle): bool =
    webActorCanAct(battle) and webActorRestrained(battle)

  pure def beginWebEscape(battle: WebBattle): WebBattle =
    {
      ...battle,
      question: WebEscapeQuestion({
        check: WebStrengthAthleticsCheck,
        dc: battle.spellSaveDc,
        rollMode: NormalD20TestRoll,
      }),
    }

  // playing-the-game.md:190: a check succeeds with a total that equals or
  // exceeds the DC. The action is spent either way.
  pure def answerWebEscape(battle: WebBattle, total: int): WebBattle =
    match battle.question {
      | WebEscapeQuestion(asked) => {
          val tried = { ...spendWebAction(battle), question: NoWebQuestion }
          if (total >= asked.dc) freeWebActor(tried) else tried
        }
      | _ => battle
    }

  // :5921, "while in the webs".
  pure def canLeaveWebs(battle: WebBattle): bool =
    webSettled(battle) and webActorRestrained(battle)

  pure def freeWebActor(battle: WebBattle): WebBattle =
    { ...battle, restrained: battle.restrained.exclude(Set(battle.turn.acting)) }

  // rules-glossary.md:1218: the Speed of a Restrained creature is 0.
  pure def webMovementLeft(battle: WebBattle): int =
    if (webSettled(battle) and not(webActorRestrained(battle)))
      movementLeftFeet(battle.turn, battle.speedFeet)
    else
      0

  // :5917: "The webs are Difficult Terrain".
  pure def moveThroughWebs(battle: WebBattle, areaFeet: int, openFeet: int): WebBattle =
    {
      ...battle,
      turn: afterMovement(battle.turn, areaMovementCostFeet(false, areaFeet, openFeet)),
    }

  // Nobody is in webs that are gone.
  pure def endWebs(battle: WebBattle): WebBattle =
    { ...battle, webs: NoWebs, restrained: Set() }

  // rules-glossary.md:754: the Dodge lasts "until the start of your next turn".
  pure def endWebTurn(battle: WebBattle): WebBattle = {
    val turn = newAreaTurn(nextAreaCreature(battle.turn.acting))
    val begun = {
      ...battle,
      turn: turn,
      dodging: battle.dodging.exclude(Set(turn.acting)),
      lostDodge: battle.lostDodge.exclude(Set(turn.acting)),
    }
    match battle.webs {
      | NoWebs => begun
      | WebsFill(webs) => {
          val ticksLeft = areaTicksLeft(turn, webs.durationTicks)
          if (ticksLeft <= 0) endWebs(begun) else { ...begun, webs: WebsFill({ durationTicks: ticksLeft }) }
        }
    }
  }
}
