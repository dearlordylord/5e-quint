// -*- mode: Bluespec; -*-

// What each damage due at the end of a creature's turn asks and does, once a
// save or an earlier damage has changed the battle.
//
// RAW trace:
// - .references/srd-5.2.1/spells.md:271, "Acid Arrow": "On a hit, the target
//   takes 4d4 Acid damage and 2d4 Acid damage at the end of its next turn."
// - .references/srd-5.2.1/spells.md:3190, "Hideous Laughter": "At the end of
//   each of its turns and each time it takes damage, it makes another Wisdom
//   saving throw. [...] On a successful save, the spell ends."
// - .references/srd-5.2.1/rules-glossary.md:457-459, "Concentration": "If you
//   take damage, you must succeed on a Constitution saving throw to maintain
//   Concentration. [...] Your Concentration ends if you have the Incapacitated
//   condition or you die."
// - .references/srd-5.2.1/character-origins.md:323, "Relentless Endurance":
//   "When you are reduced to 0 Hit Points but not killed outright, you can drop
//   to 1 Hit Point instead. Once you use this trait, you can't do so again
//   until you finish a Long Rest."
// - .references/srd-5.2.1/playing-the-game.md, "Damage at 0 Hit Points": "If
//   you take any damage while you have 0 Hit Points, you suffer a Death Saving
//   Throw failure."
//
// One creature ends its turn with one or two Acid Arrows on it. The Runtime
// takes one lawful order without asking for it: the turn's own save, then the
// arrows in the order they hit. The rules don't order the questions of one
// damage. The model takes the Runtime's: the spell's save, Concentration, then
// the trait.
//
// Out of scope: another order of the save and the damage, Massive Damage (the
// Hit Point maximum is out of the dice's reach), and shared damage.
module battleRuntimeEndTurnDueDamageMbt {
  // Hideous Laughter gives the Incapacitated condition, so a creature under it
  // holds no Concentration of its own.
  type Affliction = Unafflicted | Laughing | Concentrating

  // The turn's own save and all the dice are one question.
  type Question =
    | TurnRolls
    | LaughterSave
    | ConcentrationSave
    | Endurance
    | TurnOver

  type Creature = {
    hitPoints: int,
    affliction: Affliction,
    canEndure: bool,
    deathFailures: int,
    // The damage still due, the next one first.
    due: List[int],
  }

  type Scene = {
    // What the scenes of this trace start with.
    startsWith: Affliction,
    arrows: int,
    creature: Creature,
    question: Question,
  }

  var qScene: Scene

  pure def dropsToZero(creature: Creature, damage: int): bool =
    creature.hitPoints > 0 and damage >= creature.hitPoints

  // The questions of the next damage, first to last.
  pure def asksOf(creature: Creature): List[Question] =
    if (creature.due.length() == 0) [TurnOver]
    else
      [LaughterSave, ConcentrationSave, Endurance].select(question =>
        match question {
          | LaughterSave => creature.affliction == Laughing
          // No save can keep a Concentration that the drop itself ends.
          | ConcentrationSave =>
              creature.affliction == Concentrating
                and (creature.canEndure or not(dropsToZero(creature, creature.due[0])))
          | Endurance => creature.canEndure and dropsToZero(creature, creature.due[0])
          | _ => false
        }
      )

  pure def takesNext(creature: Creature, endures: bool): Creature = {
    val damage = creature.due[0]
    val drops = dropsToZero(creature, damage)
    val hitPoints =
      if (drops) (if (endures) 1 else 0)
      else if (creature.hitPoints == 0) 0
      else creature.hitPoints - damage
    {
      hitPoints: hitPoints,
      affliction:
        if (hitPoints == 0 and creature.affliction == Concentrating) Unafflicted
        else creature.affliction,
      canEndure: creature.canEndure and not(endures),
      deathFailures: creature.deathFailures + (if (creature.hitPoints == 0) 1 else 0),
      due: creature.due.tail(),
    }
  }

  // Deals the due damages that ask nothing, up to the next question. Two is the
  // most that can be due.
  pure def upToQuestion(scene: Scene): Scene = {
    val creature = [1, 2].foldl(scene.creature, (left, _) =>
      if (asksOf(left).length() == 0) takesNext(left, false) else left
    )
    { ...scene, creature: creature, question: asksOf(creature).head() }
  }

  // A creature has at most one of the two saves to make, so only the trait can
  // still be asked about this damage.
  pure def afterSave(scene: Scene, creature: Creature): Scene =
    if (creature.canEndure and dropsToZero(creature, creature.due[0]))
      { ...scene, creature: creature, question: Endurance }
    else
      upToQuestion({ ...scene, creature: takesNext(creature, false) })

  pure def sceneStarts(
    startsWith: Affliction, hitPoints: int, canEndure: bool, arrows: int
  ): Scene = {
    startsWith: startsWith,
    arrows: arrows,
    creature: {
      hitPoints: hitPoints,
      affliction: startsWith,
      canEndure: canEndure,
      deathFailures: 0,
      due: [],
    },
    question: TurnRolls,
  }

  action startsScene(startsWith: Affliction): bool = {
    nondet hitPoints = 1.to(12).oneOf()
    nondet canEndure = Set(true, false).oneOf()
    nondet arrows = Set(1, 2).oneOf()
    qScene' = sceneStarts(startsWith, hitPoints, canEndure, arrows)
  }

  action initLaughing = startsScene(Laughing)
  action initConcentrating = startsScene(Concentrating)
  action initUnafflicted = startsScene(Unafflicted)

  action doTurnRolls = all {
    qScene.question == TurnRolls,
    nondet succeeded = Set(true, false).oneOf()
    nondet first = 2.to(8).oneOf()
    nondet second = 2.to(8).oneOf()
    val creature = qScene.creature
    qScene' = upToQuestion({
      ...qScene,
      creature: {
        ...creature,
        affliction:
          if (creature.affliction == Laughing and succeeded) Unafflicted
          else creature.affliction,
        due: if (qScene.arrows == 2) [first, second] else [first],
      },
    }),
  }

  action doAnswerSave = all {
    qScene.question == LaughterSave or qScene.question == ConcentrationSave,
    nondet succeeded = Set(true, false).oneOf()
    val ends = succeeded == (qScene.question == LaughterSave)
    val creature = qScene.creature
    qScene' = afterSave(qScene, {
      ...creature,
      affliction: if (ends) Unafflicted else creature.affliction,
    }),
  }

  action doAnswerEndurance = all {
    qScene.question == Endurance,
    nondet endures = Set(true, false).oneOf()
    qScene' = upToQuestion({
      ...qScene,
      creature: takesNext(qScene.creature, endures),
    }),
  }

  action doNextScene = all {
    qScene.question == TurnOver,
    startsScene(qScene.startsWith),
  }

  action step = any {
    doTurnRolls,
    doAnswerSave,
    doAnswerEndurance,
    doNextScene,
  }

  // Expected from the rules, before any Runtime ran.
  pure def turnRolled(scene: Scene, saved: bool, damages: List[int]): Scene =
    upToQuestion({
      ...scene,
      creature: {
        ...scene.creature,
        affliction:
          if (saved and scene.startsWith == Laughing) Unafflicted
          else scene.startsWith,
        due: damages,
      },
    })

  run test_a_save_that_ended_the_spell_leaves_the_acid_no_question = {
    val over = turnRolled(sceneStarts(Laughing, 12, false, 1), true, [2])
    all {
      assert(over.question == TurnOver),
      assert(over.creature.hitPoints == 10),
    }
  }

  run test_broken_concentration_is_not_saved_for_again = {
    val asked = turnRolled(sceneStarts(Concentrating, 12, false, 2), false, [3, 3])
    val broken = afterSave(asked, { ...asked.creature, affliction: Unafflicted })
    val kept = afterSave(asked, asked.creature)
    all {
      assert(asked.question == ConcentrationSave),
      assert(broken.question == TurnOver),
      assert(broken.creature.hitPoints == 6),
      assert(kept.question == ConcentrationSave),
    }
  }

  run test_the_damage_that_drops_the_creature_offers_the_trait = {
    val asked = turnRolled(sceneStarts(Unafflicted, 5, true, 2), false, [3, 3])
    val endured = takesNext(asked.creature, true)
    all {
      assert(asked.question == Endurance),
      assert(asked.creature.hitPoints == 2),
      assert(endured.hitPoints == 1),
      assert(asksOf(endured) == [TurnOver]),
    }
  }

  run test_a_used_trait_is_not_offered_again = {
    val asked = turnRolled(sceneStarts(Unafflicted, 2, true, 2), false, [3, 3])
    val over = upToQuestion({ ...asked, creature: takesNext(asked.creature, true) })
    all {
      assert(asked.creature.due == [3, 3]),
      assert(over.question == TurnOver),
      assert(over.creature.hitPoints == 0),
      assert(over.creature.deathFailures == 0),
    }
  }

  run test_damage_at_zero_hit_points_is_a_failure = {
    val over = turnRolled(sceneStarts(Unafflicted, 2, false, 2), false, [3, 3])
    all {
      assert(over.question == TurnOver),
      assert(over.creature.deathFailures == 1),
    }
  }
}
