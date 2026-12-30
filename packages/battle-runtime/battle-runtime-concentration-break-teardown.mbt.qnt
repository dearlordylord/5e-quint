// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.PROTOCOL.CONCENTRATION_BREAK_TEARDOWN

// Replays the Concentration core against production battles. The first caster
// has Bless and Shield of Faith. The second has those two, Hold Person and
// Spiritual Weapon. The blaster hurts the casters with Cone of Cold. The three
// take turns. One step is one cast, one answer or the end of a turn.
//
// The old spell ends when the casting starts. So the second caster's own Bless
// adds nothing to the save against its Hold Person or to the attack of its
// Spiritual Weapon, its own Hold Person gives that attack no Advantage, and the
// Bless of the first caster still counts.
//
// Every outcome comes from the imported cores. This module adds only the turn
// order, the slots that are left and what the battle asks.
//
// Left out, because the engine is known to differ from the SRD:
// - #1540: a caster can end Concentration on another creature's turn, too. Here
//   it ends only on the caster's own turn.
// - #1427: three features deal damage and ask for no save. None is used here.
// - #1593: two creatures save their Concentration at the same time. The one
//   whose turn it is orders the saves (rules-glossary.md:1297), so if the caster
//   of Bless fails first, the other save has no d4. The battle keeps the d4. Only
//   that d4 isn't compared.
//
// Also not compared:
// - #1241: how long a spell lasts. No walk reaches its end.
// - The creatures, slots and offers while a question is open. The battle keeps
//   the old spell until the casting's last answer, because the table can take a
//   casting back while it is only a question.
// - The later attacks and moves of Spiritual Weapon's force.
// - The DC of a save against a spell. The battle names the caster's DC without a
//   number.
module battleRuntimeConcentrationBreakTeardownMbt {
  import battleRuntimeConcentrationLifecycle.* from "./battle-runtime-concentration-lifecycle"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import zeroHitPointLifecycle.* from "../shared-algebras/proofs/rule-core/zero-hit-point-lifecycle"

  type Damage = { first: int, second: int }

  type BlessDie =
    | AddsBlessDie
    | NoBlessDie
    | OrderOfSavesDecides

  type ConcentrationSave = {
    creature: Creature,
    damage: int,
    dc: int,
    blessDie: BlessDie,
  }

  type Question =
    | NoQuestion
    | HoldPersonSave({ target: Creature, blessed: Set[Creature] })
    | SpiritualWeaponAttack({ blessed: bool, advantage: bool })
    | HoldPersonRepeatSave({ creature: Creature, caster: Creature, blessed: Set[Creature] })
    | ConeOfColdSave({ dice: int, blessed: Set[Creature] })
    | ConcentrationSaves({ damage: Damage, saves: Set[ConcentrationSave] })
    | DeathSave({ creature: Creature, blessed: Set[Creature] })

  type OfferedSpell =
    | OffersConcentrationSpell(ConcentrationSpell)
    | OffersConeOfCold(int)

  // What a battle shows of a creature besides its Hit Points.
  type Shown = {
    spells: Set[SpellOnCreature],
    armorClass: int,
    paralyzed: bool,
    concentrates: bool,
  }

  type Slots = { first: int, second: int, blasterLevel5: int, blasterLevel9: int }

  var qBattle: ConcentrationBattle
  var qShown: { first: Shown, second: Shown, blaster: Shown }
  var qActing: Creature
  // A creature died as its turn began, so the turn of this one is still to start.
  var qTurnToStart: bool
  var qHasCast: bool
  var qSlots: Slots
  var qQuestion: Question
  var qOfferedSpells: Set[OfferedSpell]
  var qMayEndConcentration: bool

  pure val OWN_ARMOR_CLASS: int = 10
  pure val BLASTER_HIT_POINTS: int = 80
  // One dies of a large cone at once, one drops, one outlives most of them.
  pure val OPENING_HIT_POINTS: Set[(int, int)] = Set((5, 10), (40, 60), (120, 120))
  pure val SLOTS: int = 4
  pure val DEATH_SAVE_D20S: Set[int] = Set(1, 2, 8, 10, 20)

  pure def shown(battle: ConcentrationBattle, creature: Creature): Shown = {
    spells: spellsOn(battle, creature),
    armorClass: armorClassOf(battle, creature, OWN_ARMOR_CLASS),
    paralyzed: isParalyzed(battle, creature),
    concentrates: concentrates(battle, creature),
  }

  pure def isAlive(battle: ConcentrationBattle, creature: Creature): bool =
    not(isDead(battle, creature))

  pure def blessed(battle: ConcentrationBattle): Set[Creature] =
    creatures.filter(creature => isUnder(battle, creature, Bless))

  // Bless can end before a creature saves only if its caster saves, too.
  pure def blessDieOf(
    battle: ConcentrationBattle,
    creature: Creature,
    savers: Set[Creature],
  ): BlessDie = {
    val casters = spellsOn(battle, creature)
      .filter(effect => effect.spell == Bless)
      .map(effect => effect.caster)
    if (casters == Set()) NoBlessDie
    else if (casters.subseteq(savers.exclude(Set(creature)))) OrderOfSavesDecides
    else AddsBlessDie
  }

  // spells.md:1144, 1146: 8d8, and 1d8 more for each slot level above 5.
  pure def coneOfColdDice(slotLevel: int): int = 8 + slotLevel - 5

  pure def spellsWithSlots(creature: Creature, slots: Slots): Set[OfferedSpell] =
    match creature {
      | FirstCaster =>
          if (slots.first > 0)
            Set(OffersConcentrationSpell(Bless), OffersConcentrationSpell(ShieldOfFaith))
          else Set()
      | SecondCaster =>
          if (slots.second > 0)
            Set(Bless, ShieldOfFaith, HoldPerson, SpiritualWeapon)
              .map(spell => OffersConcentrationSpell(spell))
          else Set()
      | Blaster =>
          (if (slots.blasterLevel5 > 0) Set(OffersConeOfCold(5)) else Set())
            .union(if (slots.blasterLevel9 > 0) Set(OffersConeOfCold(9)) else Set())
    }

  // Scenario bound: the cone takes casters that live.
  pure def coneTargets(battle: ConcentrationBattle): Set[Creature] =
    Set(FirstCaster, SecondCaster).filter(creature => isAlive(battle, creature))

  action become(
    battle: ConcentrationBattle,
    acting: Creature,
    turnToStart: bool,
    hasCast: bool,
    slots: Slots,
    question: Question,
  ): bool = {
    val canAct = question == NoQuestion and not(turnToStart)
    all {
      qBattle' = battle,
      qShown' = {
        first: shown(battle, FirstCaster),
        second: shown(battle, SecondCaster),
        blaster: shown(battle, Blaster),
      },
      qActing' = acting,
      qTurnToStart' = turnToStart,
      qHasCast' = hasCast,
      qSlots' = slots,
      qQuestion' = question,
      qOfferedSpells' =
        if (canAct and not(hasCast) and not(isIncapacitated(battle, acting)))
          spellsWithSlots(acting, slots)
        else Set(),
      qMayEndConcentration' = (canAct and concentrates(battle, acting)),
    }
  }

  action sameTurn(battle: ConcentrationBattle, question: Question): bool =
    become(battle, qActing, qTurnToStart, qHasCast, qSlots, question)

  action afterCast(battle: ConcentrationBattle, slots: Slots, question: Question): bool =
    become(battle, qActing, false, true, slots, question)

  // Some traces open on the second caster's next turn, with its own Bless on
  // everybody, so that they reach what its next casting does to that Bless.
  action init = {
    nondet first = OPENING_HIT_POINTS.oneOf()
    nondet second = OPENING_HIT_POINTS.oneOf()
    nondet secondHoldsBless = Set(true, false).oneOf()
    val opened = {
      first: standingCreature(first._1, first._2),
      second: standingCreature(second._1, second._2),
      blaster: standingCreature(BLASTER_HIT_POINTS, BLASTER_HIT_POINTS),
    }
    val slots = {
      first: SLOTS,
      second: SLOTS,
      blasterLevel5: SLOTS,
      blasterLevel9: SLOTS,
    }
    if (secondHoldsBless)
      become(
        afterSpellTakesHold(opened, SecondCaster, Bless, creatures),
        SecondCaster,
        false,
        false,
        casterSlotSpent(slots, SecondCaster),
        NoQuestion,
      )
    else become(opened, FirstCaster, false, false, slots, NoQuestion)
  }

  pure def casterSlotSpent(slots: Slots, caster: Creature): Slots =
    if (caster == FirstCaster) { ...slots, first: slots.first - 1 }
    else { ...slots, second: slots.second - 1 }

  action doCastBless = {
    nondet onFirst = Set(true, false).oneOf()
    nondet onSecond = Set(true, false).oneOf()
    nondet onBlaster = Set(true, false).oneOf()
    val targets = creatures.filter(creature =>
      match creature {
        | FirstCaster => onFirst
        | SecondCaster => onSecond
        | Blaster => onBlaster
      }
    )
    all {
      qOfferedSpells.contains(OffersConcentrationSpell(Bless)),
      targets != Set(),
      targets.forall(target => isAlive(qBattle, target)),
      afterCast(
        afterSpellTakesHold(
          afterCastingStarts(qBattle, qActing),
          qActing,
          Bless,
          targets,
        ),
        casterSlotSpent(qSlots, qActing),
        NoQuestion,
      ),
    }
  }

  action doCastShieldOfFaith = {
    nondet target = creatures.oneOf()
    all {
      qOfferedSpells.contains(OffersConcentrationSpell(ShieldOfFaith)),
      isAlive(qBattle, target),
      afterCast(
        afterSpellTakesHold(
          afterCastingStarts(qBattle, qActing),
          qActing,
          ShieldOfFaith,
          Set(target),
        ),
        casterSlotSpent(qSlots, qActing),
        NoQuestion,
      ),
    }
  }

  action doCastHoldPerson = {
    nondet target = creatures.oneOf()
    val casting = afterCastingStarts(qBattle, qActing)
    all {
      qOfferedSpells.contains(OffersConcentrationSpell(HoldPerson)),
      isAlive(qBattle, target),
      afterCast(
        casting,
        casterSlotSpent(qSlots, qActing),
        HoldPersonSave({ target: target, blessed: blessed(casting) }),
      ),
    }
  }

  action answerHoldPerson(succeeded: bool): bool =
    match qQuestion {
      | HoldPersonSave(asked) =>
          sameTurn(
            afterSpellTakesHold(
              qBattle,
              qActing,
              HoldPerson,
              if (succeeded) Set() else Set(asked.target),
            ),
            NoQuestion,
          )
      | _ => all { false, sameTurn(qBattle, NoQuestion) }
    }

  action doFailHoldPersonSave = answerHoldPerson(false)

  action doResistHoldPerson = answerHoldPerson(true)

  // Scenario bound: the force appears next to another creature that stands, and
  // the attack is a natural 1. A creature that was Unconscious remains Prone
  // (rules-glossary.md:1507), which changes attack rolls and is not modeled here.
  // A Death Saving Throw brings it back with 1 Hit Point, so neither the caster
  // nor the target has 1.
  action doCastSpiritualWeapon = {
    nondet target = creatures.oneOf()
    val casting = afterCastingStarts(qBattle, qActing)
    all {
      qOfferedSpells.contains(OffersConcentrationSpell(SpiritualWeapon)),
      target != qActing,
      stateOf(qBattle, target).vitals.hitPoints > 1,
      stateOf(qBattle, qActing).vitals.hitPoints > 1,
      afterCast(
        casting,
        casterSlotSpent(qSlots, qActing),
        SpiritualWeaponAttack({
          blessed: isUnder(casting, qActing, Bless),
          advantage: isParalyzed(casting, target),
        }),
      ),
    }
  }

  action doMissSpiritualWeapon =
    match qQuestion {
      | SpiritualWeaponAttack(_) =>
          sameTurn(
            afterSpellTakesHold(qBattle, qActing, SpiritualWeapon, Set(qActing)),
            NoQuestion,
          )
      | _ => all { false, sameTurn(qBattle, NoQuestion) }
    }

  action doCastConeOfCold = {
    nondet slotLevel = Set(5, 9).oneOf()
    all {
      qOfferedSpells.contains(OffersConeOfCold(slotLevel)),
      coneTargets(qBattle) != Set(),
      afterCast(
        qBattle,
        if (slotLevel == 5) { ...qSlots, blasterLevel5: qSlots.blasterLevel5 - 1 }
        else { ...qSlots, blasterLevel9: qSlots.blasterLevel9 - 1 },
        ConeOfColdSave({ dice: coneOfColdDice(slotLevel), blessed: blessed(qBattle) }),
      ),
    }
  }

  pure def afterCone(
    battle: ConcentrationBattle,
    damage: Damage,
    firstSucceeded: bool,
    secondSucceeded: bool,
  ): ConcentrationBattle = {
    val firstStruck =
      if (damage.first == 0) battle
      else afterDamage(battle, FirstCaster, damage.first, firstSucceeded)
    if (damage.second == 0) firstStruck
    else afterDamage(firstStruck, SecondCaster, damage.second, secondSucceeded)
  }

  // Who stands in the cone, who saves against it, and the one roll for both.
  action doAnswerConeOfCold = {
    nondet inCone = Set(Set(FirstCaster), Set(SecondCaster), Set(FirstCaster, SecondCaster)).oneOf()
    nondet firstSucceeds = Set(true, false).oneOf()
    nondet secondSucceeds = Set(true, false).oneOf()
    nondet firstDie = 1.to(8).oneOf()
    nondet otherDice = Set(1, 2, 5, 8).oneOf()
    match qQuestion {
      | ConeOfColdSave(asked) => {
          val rolled = firstDie + (asked.dice - 1) * otherDice
          pure def damageTo(creature: Creature, succeeds: bool): int =
            if (not(inCone.contains(creature))) 0
            else if (succeeds) rolled / 2
            else rolled
          val damage = {
            first: damageTo(FirstCaster, firstSucceeds),
            second: damageTo(SecondCaster, secondSucceeds),
          }
          val savers = inCone.filter(creature => concentrates(qBattle, creature))
          val saves = savers.map(creature => {
            val taken = if (creature == FirstCaster) damage.first else damage.second
            {
              creature: creature,
              damage: taken,
              dc: concentrationSavingThrowDc(taken),
              blessDie: blessDieOf(qBattle, creature, savers),
            }
          })
          all {
            inCone.subseteq(coneTargets(qBattle)),
            if (saves == Set())
              sameTurn(afterCone(qBattle, damage, true, true), NoQuestion)
            else
              sameTurn(qBattle, ConcentrationSaves({ damage: damage, saves: saves })),
          }
        }
      | _ => all { false, sameTurn(qBattle, NoQuestion) }
    }
  }

  action doSaveConcentration = {
    nondet firstSucceeds = Set(true, false).oneOf()
    nondet secondSucceeds = Set(true, false).oneOf()
    match qQuestion {
      | ConcentrationSaves(asked) =>
          sameTurn(
            afterCone(qBattle, asked.damage, firstSucceeds, secondSucceeds),
            NoQuestion,
          )
      | _ => all { false, sameTurn(qBattle, NoQuestion) }
    }
  }

  // Scenario bound: not in the turn of the cast, or few spells would last.
  action doEndConcentration = all {
    not(qHasCast),
    qMayEndConcentration,
    sameTurn(afterConcentrationEnds(qBattle, qActing), NoQuestion),
  }

  // In Initiative order, past the dead. The blaster is never harmed.
  pure def nextActing(battle: ConcentrationBattle, acting: Creature): Creature = {
    val afterFirst = if (isAlive(battle, SecondCaster)) SecondCaster else Blaster
    match acting {
      | FirstCaster => afterFirst
      | SecondCaster => Blaster
      | Blaster => if (isAlive(battle, FirstCaster)) FirstCaster else afterFirst
    }
  }

  action startTurn(battle: ConcentrationBattle, acting: Creature): bool =
    become(
      battle,
      acting,
      false,
      false,
      qSlots,
      if (rollsDeathSavingThrow(battle, acting))
        DeathSave({
          creature: acting,
          blessed: blessed(battle).intersect(Set(acting)),
        })
      else NoQuestion,
    )

  // Scenario bound only: a caster without Concentration casts before the turn
  // ends if it can, and so does the blaster while there is a target.
  action doEndTurn = all {
    qQuestion == NoQuestion,
    not(qTurnToStart),
    qOfferedSpells == Set() or
      (if (qActing == Blaster) coneTargets(qBattle) == Set()
      else qMayEndConcentration),
    if (isParalyzed(qBattle, qActing))
      sameTurn(
        qBattle,
        HoldPersonRepeatSave({
          creature: qActing,
          // Only this caster has Hold Person.
          caster: SecondCaster,
          blessed: blessed(qBattle).intersect(Set(qActing)),
        }),
      )
    else startTurn(qBattle, nextActing(qBattle, qActing)),
  }

  action doRepeatHoldPersonSave = {
    nondet succeeded = Set(true, false).oneOf()
    match qQuestion {
      | HoldPersonRepeatSave(asked) =>
          startTurn(
            if (succeeded)
              afterHoldPersonShakenOff(qBattle, asked.caster, asked.creature)
            else qBattle,
            nextActing(qBattle, qActing),
          )
      | _ => all { false, sameTurn(qBattle, NoQuestion) }
    }
  }

  // An 8 fails, unless the d4 of Bless shows 2 or more.
  action doRollDeathSave = {
    nondet naturalD20 = DEATH_SAVE_D20S.oneOf()
    nondet blessDie = 1.to(4).oneOf()
    match qQuestion {
      | DeathSave(asked) => {
          val after = afterDeathSavingThrow(
            qBattle,
            asked.creature,
            {
              naturalD20: naturalD20,
              bonus: if (asked.blessed == Set()) 0 else blessDie,
            },
          )
          val died = isDead(after, asked.creature)
          become(
            after,
            if (died) nextActing(after, asked.creature) else asked.creature,
            died,
            false,
            qSlots,
            NoQuestion,
          )
        }
      | _ => all { false, sameTurn(qBattle, NoQuestion) }
    }
  }

  action doStartTurn = all {
    qTurnToStart,
    startTurn(qBattle, qActing),
  }

  // Bless and a failed save against Hold Person are listed twice, to be drawn
  // more often: their effects lead to the rarer steps.
  action step = any {
    doCastBless,
    doCastBless,
    doCastShieldOfFaith,
    doCastHoldPerson,
    doFailHoldPersonSave,
    doFailHoldPersonSave,
    doResistHoldPerson,
    doCastSpiritualWeapon,
    doMissSpiritualWeapon,
    doCastConeOfCold,
    doAnswerConeOfCold,
    doSaveConcentration,
    doEndConcentration,
    doEndTurn,
    doRepeatHoldPersonSave,
    doRollDeathSave,
    doStartTurn,
  }
}
