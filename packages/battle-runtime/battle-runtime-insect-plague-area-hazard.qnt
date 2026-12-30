// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-insect-plague-area-hazard
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.INSECT_PLAGUE_AREA_HAZARD_LIFECYCLE
//
// Insect Plague in a battle of its caster and two other creatures, who take
// turns in this order. The rules, in .references/srd-5.2.1:
//
// - spells.md:3368-3381: the casting, the damage, who saves and when, and the
//   higher-level slots. The numbers stand beside their lines below.
// - playing-the-game.md:1174: half damage rounds down.
// - rules-glossary.md:453-459: what ends Concentration, and the DC to keep it.
// - battle-runtime-standing-area-turn.qnt has what the standing areas share.
//
// Left out:
// - One damage roll for all creatures that save at the same time
//   (playing-the-game.md:1170). The battle rolls for each (issue #1541).
// - The caster's end of Concentration on another creature's turn (#1540).
// - Damage to a creature that is already at 0 Hit Points.
// - Ordering the table's end-of-turn report after every other act of that turn.
// - The range and the place of the Sphere: the table's.

module battleRuntimeInsectPlagueAreaHazard {
  import battleRuntimeAreaTriggerTiming.* from "./battle-runtime-area-trigger-timing"
  import battleRuntimePersistentAreaCore.* from "./battle-runtime-persistent-area-core"
  import battleRuntimeStandingAreaTurn.* from "./battle-runtime-standing-area-turn"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"

  // spells.md:3370, "Level 5".
  pure val insectPlagueMinimumSlotLevel: int = 5
  // :3375, "Concentration, up to 10 minutes".
  pure val insectPlagueDurationTicks: int = 100
  // :3379, "4d10 Piercing damage".
  pure val insectPlagueBaseDamageDice: int = 4
  pure val insectPlagueDamageDieSize: int = 10
  // :3379, "When the swarm appears", "when it enters the spell's area for the
  // first time on a turn or ends its turn there".
  pure val insectPlagueSaveTimings: Set[AreaEffectTriggerTiming] =
    Set(AreaAppearsInSpace, CreatureEntersArea, CreatureEndsTurnInArea)

  type InsectPlagueSavingThrowAbility = | InsectPlagueConstitutionSave
  type InsectPlagueDamageType = | InsectPlaguePiercingDamage

  type InsectPlagueSwarm =
    | NoInsectPlague
    | InsectPlagueSwarms({ damageDice: int, durationTicks: int })

  type InsectPlagueQuestion =
    | NoInsectPlagueQuestion
    | InsectPlagueSaveQuestion({
        creature: AreaCreature,
        trigger: AreaEffectTriggerTiming,
        ability: InsectPlagueSavingThrowAbility,
        dc: int,
        roll: PersistentAreaSaveRoll,
      })
    | InsectPlagueDamageQuestion({
        creature: AreaCreature,
        trigger: AreaEffectTriggerTiming,
        saveSucceeded: bool,
        dice: int,
        dieSize: int,
        damageType: InsectPlagueDamageType,
      })
    | InsectPlagueConcentrationQuestion({ damage: int, dc: int })

  type InsectPlagueBattle = {
    turn: AreaTurn,
    spellSaveDc: int,
    speedFeet: int,
    slotLevels: Set[int],
    swarm: InsectPlagueSwarm,
    question: InsectPlagueQuestion,
    caster: CreatureVitals,
    first: CreatureVitals,
    second: CreatureVitals,
  }

  // :3381, "1d10 for each spell slot level above 5".
  pure def insectPlagueDamageDice(slotLevel: int): int =
    persistentAreaScaledDamageDice(
      slotLevel,
      insectPlagueMinimumSlotLevel,
      insectPlagueBaseDamageDice,
    )

  pure def insectPlagueVitals(battle: InsectPlagueBattle, creature: AreaCreature): CreatureVitals =
    match creature {
      | AreaCaster => battle.caster
      | FirstCreature => battle.first
      | SecondCreature => battle.second
    }

  pure def insectPlagueStanding(battle: InsectPlagueBattle, creature: AreaCreature): bool =
    insectPlagueVitals(battle, creature).hitPoints > 0

  pure def insectPlagueActive(battle: InsectPlagueBattle): bool = battle.swarm != NoInsectPlague

  pure def insectPlagueSettled(battle: InsectPlagueBattle): bool =
    battle.question == NoInsectPlagueQuestion

  // :3372, an Action.
  pure def insectPlagueCastLevels(battle: InsectPlagueBattle): Set[int] =
    if (
      insectPlagueSettled(battle) and
      battle.turn.acting == AreaCaster and
      battle.turn.actionAvailable and
      insectPlagueStanding(battle, AreaCaster)
    )
      battle.slotLevels.filter(level => level >= insectPlagueMinimumSlotLevel)
    else
      Set()

  // Another casting ends the Concentration on the first (rules-glossary.md:455).
  pure def castInsectPlague(battle: InsectPlagueBattle, slotLevel: int): InsectPlagueBattle =
    {
      ...battle,
      turn: afterAreaCast(battle.turn),
      slotLevels: battle.slotLevels.exclude(Set(slotLevel)),
      swarm: InsectPlagueSwarms({
        damageDice: insectPlagueDamageDice(slotLevel),
        durationTicks: insectPlagueDurationTicks,
      }),
    }

  pure def insectPlagueSavesDue(
    battle: InsectPlagueBattle,
  ): Set[(AreaCreature, AreaEffectTriggerTiming)] =
    if (insectPlagueSettled(battle) and insectPlagueActive(battle))
      areaSavesDue(battle.turn, insectPlagueSaveTimings)
    else
      Set()

  // Nobody here has anything that changes a Constitution saving throw.
  pure def beginInsectPlagueSave(
    battle: InsectPlagueBattle,
    creature: AreaCreature,
    trigger: AreaEffectTriggerTiming,
  ): InsectPlagueBattle =
    {
      ...battle,
      question: InsectPlagueSaveQuestion({
        creature: creature,
        trigger: trigger,
        ability: InsectPlagueConstitutionSave,
        dc: battle.spellSaveDc,
        roll: persistentAreaPlainSaveRoll,
      }),
    }

  pure def answerInsectPlagueSave(battle: InsectPlagueBattle, succeeded: bool): InsectPlagueBattle =
    match battle.question {
      | InsectPlagueSaveQuestion(save) =>
          match battle.swarm {
            | NoInsectPlague => battle
            | InsectPlagueSwarms(swarm) =>
                {
                  ...battle,
                  question: InsectPlagueDamageQuestion({
                    creature: save.creature,
                    trigger: save.trigger,
                    saveSucceeded: succeeded,
                    dice: swarm.damageDice,
                    dieSize: insectPlagueDamageDieSize,
                    damageType: InsectPlaguePiercingDamage,
                  }),
                }
          }
      | _ => battle
    }

  // :3379, "or half as much damage on a successful one". Only the caster
  // concentrates. rules-glossary.md:459: at 0 Hit Points it is Incapacitated,
  // which ends its Concentration without a save.
  pure def answerInsectPlagueDamage(battle: InsectPlagueBattle, rolled: int): InsectPlagueBattle =
    match battle.question {
      | InsectPlagueDamageQuestion(asked) => {
          val damage = persistentAreaDamageAfterSave(rolled, asked.saveSucceeded)
          val saved = {
            ...battle,
            turn: afterAreaSave(battle.turn, asked.creature),
            question: NoInsectPlagueQuestion,
          }
          match asked.creature {
            | AreaCaster => {
                val struck = { ...saved, caster: insectPlagueDamaged(battle.caster, damage) }
                if (insectPlagueStanding(struck, AreaCaster))
                  {
                    ...battle,
                    question: InsectPlagueConcentrationQuestion({
                      damage: damage,
                      dc: concentrationSavingThrowDc(damage),
                    }),
                  }
                else
                  endInsectPlagueConcentration(struck)
              }
            | FirstCreature => { ...saved, first: insectPlagueDamaged(battle.first, damage) }
            | SecondCreature => { ...saved, second: insectPlagueDamaged(battle.second, damage) }
          }
        }
      | _ => battle
    }

  // rules-glossary.md:457: a failed save ends Concentration.
  pure def answerInsectPlagueConcentration(
    battle: InsectPlagueBattle,
    succeeded: bool,
  ): InsectPlagueBattle =
    match battle.question {
      | InsectPlagueConcentrationQuestion(asked) => {
          val struck = {
            ...battle,
            turn: afterAreaSave(battle.turn, AreaCaster),
            question: NoInsectPlagueQuestion,
            caster: insectPlagueDamaged(battle.caster, asked.damage),
          }
          if (succeeded)
            struck
          else
            endInsectPlagueConcentration(struck)
        }
      | _ => battle
    }

  pure def insectPlagueDamaged(vitals: CreatureVitals, damage: int): CreatureVitals =
    applyResolvedDamageToPositiveHitPoints(vitals, damage).vitals

  // spells.md:3377: "its area is Lightly Obscured and Difficult Terrain."
  pure def insectPlagueAreaObscurement(battle: InsectPlagueBattle): str =
    if (insectPlagueActive(battle)) "lightlyObscured" else "unobscured"

  pure def insectPlagueAreaLightlyObscured(battle: InsectPlagueBattle): bool =
    insectPlagueAreaObscurement(battle) == "lightlyObscured"

  // :3377: Difficult Terrain. A creature at 0 Hit Points is
  // Unconscious, and its Speed is 0 (rules-glossary.md:1509).
  pure def insectPlagueMovementLeft(battle: InsectPlagueBattle): int =
    if (insectPlagueSettled(battle) and insectPlagueStanding(battle, battle.turn.acting))
      movementLeftFeet(battle.turn, battle.speedFeet)
    else
      0

  pure def moveThroughInsectPlague(
    battle: InsectPlagueBattle,
    areaFeet: int,
    openFeet: int,
  ): InsectPlagueBattle =
    {
      ...battle,
      turn: afterMovement(battle.turn, areaMovementCostFeet(false, areaFeet, openFeet)),
    }

  pure def endInsectPlagueConcentration(battle: InsectPlagueBattle): InsectPlagueBattle =
    { ...battle, swarm: NoInsectPlague }

  pure def endInsectPlagueTurn(battle: InsectPlagueBattle): InsectPlagueBattle = {
    val turn = newAreaTurn(nextAreaCreature(battle.turn.acting))
    {
      ...battle,
      turn: turn,
      swarm: match battle.swarm {
        | NoInsectPlague => NoInsectPlague
        | InsectPlagueSwarms(swarm) => {
            val ticksLeft = areaTicksLeft(turn, swarm.durationTicks)
            if (ticksLeft <= 0)
              NoInsectPlague
            else
              InsectPlagueSwarms({ ...swarm, durationTicks: ticksLeft })
          }
      },
    }
  }
}
