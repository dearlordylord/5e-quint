// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-moonbeam-movable-zone
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.MOONBEAM_MOVABLE_ZONE_LIFECYCLE
//
// Moonbeam in a battle of its caster, a Druid who can use Wild Shape and a
// bystander, who take turns in this order. The rules, in .references/srd-5.2.1:
//
// - spells.md:3970-3978: the casting, the damage, who saves and when, the
//   movement and the higher-level slots. The numbers stand beside their lines
//   in battle-runtime-moonbeam-facts.qnt.
// - rules-glossary.md:453-459: what ends Concentration, and the DC to keep it.
// - playing-the-game.md:1255 and 1259: Temporary Hit Points go first, and stay
//   until they are used up.
// - playing-the-game.md:877: a round is 6 seconds, so a minute is 10 rounds.
// - classes.md:3531-3533 and 3578: Wild Shape.
//
// Left out:
// - The saves when the Cylinder appears, moves onto a creature or is entered,
//   and so the limit of one save a turn: the battle offers the save at the end
//   of a turn only (issue #1186). No creature can save twice in a turn.
// - The caster's end of Concentration on another creature's turn (#1540).
// - "On later turns" (spells.md:3974) for the movement of the Cylinder. The
//   battle doesn't enforce it, and nothing reaches it: the casting takes the
//   action of its turn, and Quickened Spell isn't offered for Moonbeam (#1310).
// - A Cylinder that moves off a Druid whom it holds in true form. The Druid
//   stays held until the table reports that they left.
// - Dim Light, the range and the place of the Cylinder: the table's.

module battleRuntimeMoonbeamMovableZone {
  import battleRuntimeMoonbeamFacts.* from "./battle-runtime-moonbeam-facts"
  import battleRuntimePersistentAreaCore.* from "./battle-runtime-persistent-area-core"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"

  type MoonbeamCreature = MoonbeamCaster | MoonbeamDruid | MoonbeamBystander

  type MoonbeamSavingThrowAbility = | MoonbeamConstitutionSave
  type MoonbeamDamageType = | MoonbeamRadiantDamage

  type MoonbeamBeam =
    | NoMoonbeam
    | MoonbeamShines({
        damageDice: int,
        durationTicks: int,
        // It reverted the Druid, who has not left the Cylinder since.
        holdsDruidInTrueForm: bool,
      })

  type MoonbeamQuestion =
    | NoMoonbeamQuestion
    | MoonbeamMovementQuestion({ maxMoveFeet: int })
    | MoonbeamSaveQuestion({
        creature: MoonbeamCreature,
        ability: MoonbeamSavingThrowAbility,
        dc: int,
        roll: PersistentAreaSaveRoll,
      })
    | MoonbeamDamageQuestion({
        creature: MoonbeamCreature,
        saveSucceeded: bool,
        dice: int,
        dieSize: int,
        damageType: MoonbeamDamageType,
      })
    | MoonbeamConcentrationQuestion({ damage: int, dc: int })

  type MoonbeamBattle = {
    acting: MoonbeamCreature,
    actionAvailable: bool,
    bonusActionAvailable: bool,
    spellSaveDc: int,
    slotLevels: Set[int],
    beam: MoonbeamBeam,
    question: MoonbeamQuestion,
    caster: CreatureVitals,
    druid: CreatureVitals,
    bystander: CreatureVitals,
    druidLevel: int,
    wildShapeUses: int,
    inBeastForm: bool,
  }

  pure def moonbeamCreature(battle: MoonbeamBattle, creature: MoonbeamCreature): CreatureVitals =
    match creature {
      | MoonbeamCaster => battle.caster
      | MoonbeamDruid => battle.druid
      | MoonbeamBystander => battle.bystander
    }

  pure def moonbeamStanding(battle: MoonbeamBattle, creature: MoonbeamCreature): bool =
    moonbeamCreature(battle, creature).hitPoints > 0

  pure def moonbeamShines(battle: MoonbeamBattle): bool = battle.beam != NoMoonbeam

  pure def druidHeldInTrueForm(battle: MoonbeamBattle): bool =
    match battle.beam {
      | NoMoonbeam => false
      | MoonbeamShines(beam) => beam.holdsDruidInTrueForm
    }

  pure def moonbeamActs(battle: MoonbeamBattle, creature: MoonbeamCreature): bool =
    battle.question == NoMoonbeamQuestion and
    battle.acting == creature and
    moonbeamStanding(battle, creature)

  // spells.md:3970: an Action. The slots are at least of level 2 (:3968).
  pure def moonbeamCastLevels(battle: MoonbeamBattle): Set[int] =
    if (moonbeamActs(battle, MoonbeamCaster) and battle.actionAvailable)
      battle.slotLevels.filter(level => level >= moonbeamMinimumSlotLevel)
    else
      Set()

  // Another casting ends the Concentration on the first
  // (rules-glossary.md:455), and with it all that the first beam did.
  pure def castMoonbeam(battle: MoonbeamBattle, slotLevel: int): MoonbeamBattle =
    {
      ...battle,
      actionAvailable: false,
      slotLevels: battle.slotLevels.exclude(Set(slotLevel)),
      beam: MoonbeamShines({
        damageDice: moonbeamDamageDice(slotLevel),
        durationTicks: moonbeamDurationTicks,
        holdsDruidInTrueForm: false,
      }),
    }

  // spells.md:3974: "you can take a Magic action on later turns to move the
  // Cylinder up to 60 feet." The casting takes the action of its own turn.
  pure def canMoveMoonbeam(battle: MoonbeamBattle): bool =
    moonbeamActs(battle, MoonbeamCaster) and
    battle.actionAvailable and
    moonbeamShines(battle)

  pure def beginMoonbeamMovement(battle: MoonbeamBattle): MoonbeamBattle =
    {
      ...battle,
      question: MoonbeamMovementQuestion({ maxMoveFeet: moonbeamRepositionMaxMoveFeet }),
    }

  pure def moonbeamMovementAccepted(moveFeet: int): bool =
    persistentAreaMoveDistanceAccepted(moveFeet, moonbeamRepositionMaxMoveFeet)

  // A distance that is refused leaves the question open and the action unspent.
  pure def moveMoonbeam(battle: MoonbeamBattle, moveFeet: int): MoonbeamBattle =
    if (moonbeamMovementAccepted(moveFeet))
      { ...battle, question: NoMoonbeamQuestion, actionAvailable: false }
    else
      battle

  // spells.md:3976: "A creature also makes this save when [...] it [...] ends
  // its turn there." Only the acting creature's turn can end.
  pure def endsTurnInMoonbeam(battle: MoonbeamBattle): bool =
    battle.question == NoMoonbeamQuestion and moonbeamShines(battle)

  pure def beginMoonbeamSave(battle: MoonbeamBattle): MoonbeamBattle =
    {
      ...battle,
      question: MoonbeamSaveQuestion({
        creature: battle.acting,
        ability: MoonbeamConstitutionSave,
        dc: battle.spellSaveDc,
        // Nothing in this battle changes it, and a Beast form is no exception.
        roll: persistentAreaPlainSaveRoll,
      }),
    }

  pure def answerMoonbeamSave(battle: MoonbeamBattle, succeeded: bool): MoonbeamBattle =
    match battle.question {
      | MoonbeamSaveQuestion(save) =>
          match battle.beam {
            | NoMoonbeam => battle
            | MoonbeamShines(beam) =>
                {
                  ...battle,
                  question: MoonbeamDamageQuestion({
                    creature: save.creature,
                    saveSucceeded: succeeded,
                    dice: beam.damageDice,
                    dieSize: moonbeamDamageDieSize,
                    damageType: MoonbeamRadiantDamage,
                  }),
                }
          }
      | _ => battle
    }

  // The turn that ended in the Cylinder is over once its damage is settled.
  pure def answerMoonbeamDamage(battle: MoonbeamBattle, rolled: int): MoonbeamBattle =
    match battle.question {
      | MoonbeamDamageQuestion(asked) => {
          val damage = moonbeamDamageAfterSave(rolled, asked.saveSucceeded)
          match asked.creature {
            | MoonbeamCaster =>
                {
                  ...battle,
                  question: MoonbeamConcentrationQuestion({
                    damage: damage,
                    dc: concentrationSavingThrowDc(damage),
                  }),
                }
            | MoonbeamDruid =>
                endMoonbeamTurn(moonbeamStrikesDruid(battle, damage, asked.saveSucceeded))
            | MoonbeamBystander =>
                endMoonbeamTurn({ ...battle, bystander: damaged(battle.bystander, damage) })
          }
        }
      | _ => battle
    }

  // rules-glossary.md:457 and 459: a failed save ends Concentration, and so
  // does the Incapacitated condition of a caster at 0 Hit Points.
  pure def answerMoonbeamConcentration(battle: MoonbeamBattle, succeeded: bool): MoonbeamBattle =
    match battle.question {
      | MoonbeamConcentrationQuestion(asked) => {
          val struck = { ...battle, caster: damaged(battle.caster, asked.damage) }
          endMoonbeamTurn(
            if (succeeded and moonbeamStanding(struck, MoonbeamCaster))
              struck
            else
              endMoonbeamConcentration(struck)
          )
        }
      | _ => battle
    }

  pure def damaged(vitals: CreatureVitals, damage: int): CreatureVitals =
    applyResolvedDamageToPositiveHitPoints(vitals, damage).vitals

  // spells.md:3976: on a failed save, a creature that "is shape-shifted [...]
  // reverts to its true form and can't shape-shift until it leaves the
  // Cylinder. On a successful save, a creature takes half as much damage only."
  // classes.md:3531: the form also ends with the Incapacitated condition.
  pure def moonbeamStrikesDruid(
    battle: MoonbeamBattle,
    damage: int,
    saveSucceeded: bool,
  ): MoonbeamBattle = {
    val druid = damaged(battle.druid, damage)
    val reverts = battle.inBeastForm and not(saveSucceeded)
    {
      ...battle,
      druid: druid,
      inBeastForm: battle.inBeastForm and saveSucceeded and druid.hitPoints > 0,
      beam: match battle.beam {
        | NoMoonbeam => NoMoonbeam
        | MoonbeamShines(beam) =>
            MoonbeamShines({
              ...beam,
              holdsDruidInTrueForm: beam.holdsDruidInTrueForm or reverts,
            })
      },
    }
  }

  pure def druidLeavesMoonbeam(battle: MoonbeamBattle): MoonbeamBattle =
    match battle.beam {
      | NoMoonbeam => battle
      | MoonbeamShines(beam) =>
          { ...battle, beam: MoonbeamShines({ ...beam, holdsDruidInTrueForm: false }) }
    }

  // classes.md:3531: a Bonus Action. "You stay in that form [...] until you use
  // Wild Shape again", so a Druid in a form can take another.
  pure def canTakeBeastForm(battle: MoonbeamBattle): bool =
    moonbeamActs(battle, MoonbeamDruid) and
    battle.bonusActionAvailable and
    battle.wildShapeUses > 0 and
    not(druidHeldInTrueForm(battle))

  // classes.md:3578: Temporary Hit Points equal to the Druid level. Those that
  // are left from an earlier form are at most as many, and never add up
  // (playing-the-game.md:1263).
  pure def takeBeastForm(battle: MoonbeamBattle): MoonbeamBattle =
    {
      ...battle,
      bonusActionAvailable: false,
      wildShapeUses: battle.wildShapeUses - 1,
      inBeastForm: true,
      druid: { ...battle.druid, temporaryHitPoints: battle.druidLevel },
    }

  // classes.md:3531: "You can also leave the form early as a Bonus Action."
  pure def canLeaveBeastForm(battle: MoonbeamBattle): bool =
    moonbeamActs(battle, MoonbeamDruid) and
    battle.bonusActionAvailable and
    battle.inBeastForm

  pure def leaveBeastForm(battle: MoonbeamBattle): MoonbeamBattle =
    { ...battle, bonusActionAvailable: false, inBeastForm: false }

  pure def endMoonbeamConcentration(battle: MoonbeamBattle): MoonbeamBattle =
    { ...battle, beam: NoMoonbeam }

  pure def afterMoonbeamCreature(creature: MoonbeamCreature): MoonbeamCreature =
    match creature {
      | MoonbeamCaster => MoonbeamDruid
      | MoonbeamDruid => MoonbeamBystander
      | MoonbeamBystander => MoonbeamCaster
    }

  // A round has passed when the caster's turn comes again.
  pure def endMoonbeamTurn(battle: MoonbeamBattle): MoonbeamBattle = {
    val nextActing = afterMoonbeamCreature(battle.acting)
    {
      ...battle,
      acting: nextActing,
      actionAvailable: true,
      bonusActionAvailable: true,
      question: NoMoonbeamQuestion,
      beam: if (nextActing == MoonbeamCaster) moonbeamAfterRound(battle.beam) else battle.beam,
    }
  }

  pure def moonbeamAfterRound(beam: MoonbeamBeam): MoonbeamBeam =
    match beam {
      | NoMoonbeam => NoMoonbeam
      | MoonbeamShines(shining) =>
          if (shining.durationTicks <= 1)
            NoMoonbeam
          else
            MoonbeamShines({ ...shining, durationTicks: shining.durationTicks - 1 })
    }
}
