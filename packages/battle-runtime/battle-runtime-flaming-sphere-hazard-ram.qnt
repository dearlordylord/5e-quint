// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-flaming-sphere-hazard-ram
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.FLAMING_SPHERE_HAZARD_LIFECYCLE
//
// Flaming Sphere in a battle of its caster and two others, who take turns in
// this order. The rules, in .references/srd-5.2.1:
//
// - spells.md:2519-2532: the casting, the damage, who saves and when, the
//   movement and the higher-level slots. The numbers stand beside their lines
//   in battle-runtime-flaming-sphere-facts.qnt.
// - rules-glossary.md:453-459: what ends Concentration, and the DC to keep it.
// - playing-the-game.md:877: a round is 6 seconds, so a minute is 10 rounds.
//
// Unlike Moonbeam, the spell has no limit of one save a turn: a creature that
// the sphere rolls into saves again when it ends that turn near the sphere.
//
// Left out:
// - The caster's end of Concentration on another creature's turn (#1540).
// - The range and the place of the sphere, barriers and pits, light and objects
//   that burn: the table's.

module battleRuntimeFlamingSphereHazardRam {
  import battleRuntimeFlamingSphereFacts.* from "./battle-runtime-flaming-sphere-facts"
  import battleRuntimePersistentAreaCore.* from "./battle-runtime-persistent-area-core"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"

  type FlamingSphereCreature =
    | FlamingSphereCaster
    | FlamingSphereFirstCreature
    | FlamingSphereSecondCreature

  type FlamingSphereSavingThrowAbility = | FlamingSphereDexteritySave
  type FlamingSphereDamageType = | FlamingSphereFireDamage

  type FlamingSphereTrigger = FlamingSphereEndsTurnNear | FlamingSphereRolledInto

  type FlamingSphereMovement =
    | FlamingSphereRollsFree
    | FlamingSphereRollsInto(FlamingSphereCreature)

  type FlamingSphere =
    | NoFlamingSphere
    | FlamingSphereBurns({ damageDice: int, durationTicks: int })

  type FlamingSphereQuestion =
    | NoFlamingSphereQuestion
    | FlamingSphereMovementQuestion({
        movement: FlamingSphereMovement,
        maxMoveFeet: int,
      })
    | FlamingSphereSaveQuestion({
        creature: FlamingSphereCreature,
        trigger: FlamingSphereTrigger,
        ability: FlamingSphereSavingThrowAbility,
        dc: int,
        roll: PersistentAreaSaveRoll,
      })
    | FlamingSphereDamageQuestion({
        creature: FlamingSphereCreature,
        trigger: FlamingSphereTrigger,
        saveSucceeded: bool,
        dice: int,
        dieSize: int,
        damageType: FlamingSphereDamageType,
      })
    | FlamingSphereConcentrationQuestion({
        trigger: FlamingSphereTrigger,
        damage: int,
        dc: int,
      })

  type FlamingSphereBattle = {
    acting: FlamingSphereCreature,
    actionAvailable: bool,
    bonusActionAvailable: bool,
    spellSaveDc: int,
    slotLevels: Set[int],
    sphere: FlamingSphere,
    question: FlamingSphereQuestion,
    caster: CreatureVitals,
    first: CreatureVitals,
    second: CreatureVitals,
  }

  pure def flamingSphereCreature(
    battle: FlamingSphereBattle,
    creature: FlamingSphereCreature,
  ): CreatureVitals =
    match creature {
      | FlamingSphereCaster => battle.caster
      | FlamingSphereFirstCreature => battle.first
      | FlamingSphereSecondCreature => battle.second
    }

  pure def flamingSphereStanding(
    battle: FlamingSphereBattle,
    creature: FlamingSphereCreature,
  ): bool =
    flamingSphereCreature(battle, creature).hitPoints > 0

  pure def flamingSphereBurns(battle: FlamingSphereBattle): bool =
    battle.sphere != NoFlamingSphere

  pure def flamingSphereCasterActs(battle: FlamingSphereBattle): bool =
    battle.question == NoFlamingSphereQuestion and
    battle.acting == FlamingSphereCaster and
    flamingSphereStanding(battle, FlamingSphereCaster)

  // spells.md:2521: an Action. The slots are at least of level 2 (:2519).
  pure def flamingSphereCastLevels(battle: FlamingSphereBattle): Set[int] =
    if (flamingSphereCasterActs(battle) and battle.actionAvailable)
      battle.slotLevels.filter(level => level >= flamingSphereMinimumSlotLevel)
    else
      Set()

  // Another casting ends the Concentration on the first
  // (rules-glossary.md:455).
  pure def castFlamingSphere(battle: FlamingSphereBattle, slotLevel: int): FlamingSphereBattle =
    {
      ...battle,
      actionAvailable: false,
      slotLevels: battle.slotLevels.exclude(Set(slotLevel)),
      sphere: FlamingSphereBurns({
        damageDice: flamingSphereDamageDice(slotLevel),
        durationTicks: flamingSphereDurationTicks,
      }),
    }

  // spells.md:2528: "As a Bonus Action, you can move the sphere up to 30 feet".
  // It names no later turn, so the caster can on the turn of the casting too.
  // One Bonus Action a turn is one movement, so the sphere that rolled into a
  // creature stands still for the rest of the turn, as the same line says.
  pure def canMoveFlamingSphere(battle: FlamingSphereBattle): bool =
    flamingSphereCasterActs(battle) and
    battle.bonusActionAvailable and
    flamingSphereBurns(battle)

  pure def beginFlamingSphereMovement(
    battle: FlamingSphereBattle,
    movement: FlamingSphereMovement,
  ): FlamingSphereBattle =
    {
      ...battle,
      question: FlamingSphereMovementQuestion({
        movement: movement,
        maxMoveFeet: flamingSphereRamMaxMoveFeet,
      }),
    }

  pure def flamingSphereMovementAccepted(moveFeet: int): bool =
    persistentAreaMoveDistanceAccepted(moveFeet, flamingSphereRamMaxMoveFeet)

  // spells.md:2528: "If you move the sphere into a creature's space, that
  // creature makes the save against the sphere". A distance that is refused
  // leaves the question open and the Bonus Action unspent.
  pure def moveFlamingSphere(battle: FlamingSphereBattle, moveFeet: int): FlamingSphereBattle =
    match battle.question {
      | FlamingSphereMovementQuestion(asked) =>
          if (not(flamingSphereMovementAccepted(moveFeet)))
            battle
          else {
            val moved = { ...battle, bonusActionAvailable: false }
            match asked.movement {
              | FlamingSphereRollsFree => { ...moved, question: NoFlamingSphereQuestion }
              | FlamingSphereRollsInto(creature) =>
                  askFlamingSphereSave(moved, creature, FlamingSphereRolledInto)
            }
          }
      | _ => battle
    }

  // spells.md:2526: "Any creature that ends its turn within 5 feet of the
  // sphere makes a Dexterity saving throw".
  pure def endsTurnNearFlamingSphere(battle: FlamingSphereBattle): bool =
    battle.question == NoFlamingSphereQuestion and flamingSphereBurns(battle)

  pure def beginFlamingSphereTurnEnd(battle: FlamingSphereBattle): FlamingSphereBattle =
    askFlamingSphereSave(battle, battle.acting, FlamingSphereEndsTurnNear)

  pure def askFlamingSphereSave(
    battle: FlamingSphereBattle,
    creature: FlamingSphereCreature,
    trigger: FlamingSphereTrigger,
  ): FlamingSphereBattle =
    {
      ...battle,
      question: FlamingSphereSaveQuestion({
        creature: creature,
        trigger: trigger,
        ability: FlamingSphereDexteritySave,
        dc: battle.spellSaveDc,
        // Nothing in this battle changes it.
        roll: persistentAreaPlainSaveRoll,
      }),
    }

  pure def answerFlamingSphereSave(
    battle: FlamingSphereBattle,
    succeeded: bool,
  ): FlamingSphereBattle =
    match battle.question {
      | FlamingSphereSaveQuestion(save) =>
          match battle.sphere {
            | NoFlamingSphere => battle
            | FlamingSphereBurns(sphere) =>
                {
                  ...battle,
                  question: FlamingSphereDamageQuestion({
                    creature: save.creature,
                    trigger: save.trigger,
                    saveSucceeded: succeeded,
                    dice: sphere.damageDice,
                    dieSize: flamingSphereDamageDieSize,
                    damageType: FlamingSphereFireDamage,
                  }),
                }
          }
      | _ => battle
    }

  pure def answerFlamingSphereDamage(
    battle: FlamingSphereBattle,
    rolled: int,
  ): FlamingSphereBattle =
    match battle.question {
      | FlamingSphereDamageQuestion(asked) => {
          val damage = flamingSphereDamageAfterSave(rolled, asked.saveSucceeded)
          match asked.creature {
            // rules-glossary.md:459: at 0 Hit Points the caster is Incapacitated,
            // which ends its Concentration without a save.
            | FlamingSphereCaster => {
                val struck = { ...battle, caster: burned(battle.caster, damage) }
                if (flamingSphereStanding(struck, FlamingSphereCaster))
                  {
                    ...battle,
                    question: FlamingSphereConcentrationQuestion({
                      trigger: asked.trigger,
                      damage: damage,
                      dc: concentrationSavingThrowDc(damage),
                    }),
                  }
                else
                  settleFlamingSphere(endFlamingSphereConcentration(struck), asked.trigger)
              }
            | FlamingSphereFirstCreature =>
                settleFlamingSphere(
                  { ...battle, first: burned(battle.first, damage) },
                  asked.trigger,
                )
            | FlamingSphereSecondCreature =>
                settleFlamingSphere(
                  { ...battle, second: burned(battle.second, damage) },
                  asked.trigger,
                )
          }
        }
      | _ => battle
    }

  // rules-glossary.md:457: a failed save ends Concentration.
  pure def answerFlamingSphereConcentration(
    battle: FlamingSphereBattle,
    succeeded: bool,
  ): FlamingSphereBattle =
    match battle.question {
      | FlamingSphereConcentrationQuestion(asked) => {
          val struck = { ...battle, caster: burned(battle.caster, asked.damage) }
          settleFlamingSphere(
            if (succeeded)
              struck
            else
              endFlamingSphereConcentration(struck),
            asked.trigger,
          )
        }
      | _ => battle
    }

  pure def burned(vitals: CreatureVitals, damage: int): CreatureVitals =
    applyResolvedDamageToPositiveHitPoints(vitals, damage).vitals

  // A turn that ended near the sphere is over once its damage is settled. The
  // caster's turn goes on after a movement.
  pure def settleFlamingSphere(
    battle: FlamingSphereBattle,
    trigger: FlamingSphereTrigger,
  ): FlamingSphereBattle =
    match trigger {
      | FlamingSphereEndsTurnNear => endFlamingSphereTurn(battle)
      | FlamingSphereRolledInto => { ...battle, question: NoFlamingSphereQuestion }
    }

  pure def endFlamingSphereConcentration(battle: FlamingSphereBattle): FlamingSphereBattle =
    { ...battle, sphere: NoFlamingSphere }

  pure def afterFlamingSphereCreature(creature: FlamingSphereCreature): FlamingSphereCreature =
    match creature {
      | FlamingSphereCaster => FlamingSphereFirstCreature
      | FlamingSphereFirstCreature => FlamingSphereSecondCreature
      | FlamingSphereSecondCreature => FlamingSphereCaster
    }

  // A round has passed when the caster's turn comes again.
  pure def endFlamingSphereTurn(battle: FlamingSphereBattle): FlamingSphereBattle = {
    val nextActing = afterFlamingSphereCreature(battle.acting)
    {
      ...battle,
      acting: nextActing,
      actionAvailable: true,
      bonusActionAvailable: true,
      question: NoFlamingSphereQuestion,
      sphere:
        if (nextActing == FlamingSphereCaster)
          flamingSphereAfterRound(battle.sphere)
        else
          battle.sphere,
    }
  }

  pure def flamingSphereAfterRound(sphere: FlamingSphere): FlamingSphere =
    match sphere {
      | NoFlamingSphere => NoFlamingSphere
      | FlamingSphereBurns(burning) =>
          if (burning.durationTicks <= 1)
            NoFlamingSphere
          else
            FlamingSphereBurns({ ...burning, durationTicks: burning.durationTicks - 1 })
    }
}
