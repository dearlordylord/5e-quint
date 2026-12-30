// -*- mode: Bluespec; -*-

// What is due at the end of a creature's turn asks and does, once a save or an
// earlier damage has changed the battle, and whose turn comes next.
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
// - .references/srd-5.2.1/spells.md:2526, "Flaming Sphere": "Any creature that ends
//   its turn within 5 feet of the sphere makes a Dexterity saving throw, taking 2d6
//   Fire damage on a failed save or half as much damage on a successful one."
//   :3976, "Moonbeam", asks its save of a creature that "ends its turn there".
//   :2902, "Grease": "A creature that [...] ends its turn there must also succeed on
//   that save or fall Prone."
// - .references/srd-5.2.1/spells.md:254, "Combining Spell Effects": "the effects of
//   the same spell cast multiple times don't combine."
// - .references/srd-5.2.1/spells.md:2297, "Find Familiar": "When the familiar drops
//   to 0 Hit Points, it disappears."
// - .references/srd-5.2.1/rules-glossary.md:1297, "Simultaneous Effects": the person
//   whose turn it is "decides the order in which those things happen."
// - .references/srd-5.2.1/playing-the-game.md:889: "Each participant in the battle
//   takes a turn in Initiative order. When everyone involved in the combat has had a
//   turn, the round ends."
//
// The areas that hold the creature come first, in the order that person picks. The
// table knows which ones do, so it reports each, and End Turn says that no other
// area does.
//
// One creature ends its turn with one or two Acid Arrows on it. The Runtime
// takes one lawful order without asking for it: the turn's own save, then the
// arrows in the order they hit. The rules don't order the questions of one
// damage. The model takes the Runtime's: the spell's save, Concentration, then
// the trait.
//
// Out of scope: another order of the save and the damage, or of the areas and the
// two of them, Massive Damage (the Hit Point maximum is out of the dice's reach),
// shared damage, and a creature in an area that has something to lose but Hit Points.
module battleRuntimeEndTurnDueDamageMbt {
  // Hideous Laughter gives the Incapacitated condition, so a creature under it
  // holds no Concentration of its own.
  type Affliction = Unafflicted | Laughing | Concentrating

  // The turn's own save and all the dice are one question.
  type Question =
    | AreasDue
    | TurnRolls
    | LaughterSave
    | ConcentrationSave
    | Endurance
    | TurnOver

  type Area = GreasePatch | FirstSphere | SecondSphere | Moonbeam

  // A familiar leaves the battle at 0 Hit Points.
  type EndingCreature = Hero | Familiar

  type Creature = {
    hitPoints: int,
    affliction: Affliction,
    canEndure: bool,
    deathFailures: int,
    // The damage still due, the next one first.
    due: List[int],
    prone: bool,
    gone: bool,
  }

  type Scene = {
    // What the scenes of this trace start with.
    startsWith: Affliction,
    arrows: int,
    // Its turn is the last of the round.
    lastInRound: bool,
    ending: EndingCreature,
    // The areas on the battlefield that can still act on it as its turn ends.
    areas: Set[Area],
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
          | ConcentrationSave => creature.affliction == Concentrating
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
      prone: creature.prone or hitPoints == 0,
      gone: creature.gone,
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
      prone: false,
      gone: false,
    },
    question: TurnRolls,
    lastInRound: false,
    ending: Hero,
    areas: Set(),
  }

  pure val AREAS: Set[Area] = Set(GreasePatch, FirstSphere, SecondSphere, Moonbeam)
  pure val SPHERES: Set[Area] = Set(FirstSphere, SecondSphere)

  // The two Spheres are castings of one spell, so they act as one.
  pure def actsAsOneWith(area: Area): Set[Area] =
    if (SPHERES.contains(area)) SPHERES else Set(area)

  pure def inAreas(
    ending: EndingCreature, hitPoints: int, areas: Set[Area], arrows: int, lastInRound: bool
  ): Scene = {
    ...sceneStarts(Unafflicted, hitPoints, false, arrows),
    ending: ending,
    areas: areas,
    lastInRound: lastInRound,
    question: AreasDue,
  }

  // A creature at 0 Hit Points is Unconscious, and so Prone.
  pure def afterArea(
    creature: Creature, ending: EndingCreature, area: Area, succeeded: bool, rolled: int
  ): Creature =
    if (area == GreasePatch)
      { ...creature, prone: creature.prone or not(succeeded) }
    else {
      val left = takesNext(
        { ...creature, due: [if (succeeded) rolled / 2 else rolled] }, false
      )
      { ...left, gone: ending == Familiar and left.hitPoints == 0 }
    }

  // The turn's own saves and damage come once no area is left.
  pure def onceNoAreaIsLeft(scene: Scene): Scene =
    if (scene.areas != Set()) scene
    else {
      ...scene,
      question: if (scene.creature.gone or scene.arrows == 0) TurnOver else TurnRolls,
    }

  // rules-glossary.md, "Unconscious": "You automatically fail Strength and Dexterity
  // saving throws." Moonbeam's is a Constitution save.
  pure def savesOf(creature: Creature, area: Area): Set[bool] =
    if (creature.hitPoints == 0 and area != Moonbeam) Set(false) else Set(true, false)

  pure def areaActs(scene: Scene, area: Area, succeeded: bool, rolled: int): Scene = {
    val creature = afterArea(scene.creature, scene.ending, area, succeeded, rolled)
    onceNoAreaIsLeft({
      ...scene,
      creature: creature,
      areas: if (creature.gone) Set() else scene.areas.exclude(actsAsOneWith(area)),
    })
  }

  action startsInAreas = {
    nondet familiar = Set(true, false).oneOf()
    nondet hitPoints = 1.to(24).oneOf()
    nondet areas = AREAS.powerset().exclude(Set(Set())).oneOf()
    nondet arrows = Set(0, 1).oneOf()
    nondet lastInRound = Set(true, false).oneOf()
    // No arrow flies at a familiar: with 1 Hit Point the hit alone would drop it
    // before its turn, and no damage would be left for the turn's end.
    qScene' =
      if (familiar) inAreas(Familiar, 1, areas, 0, lastInRound)
      else inAreas(Hero, hitPoints, areas, arrows, lastInRound)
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
  action initInAreas = startsInAreas

  // The table reports that this area holds the creature.
  action doAreaActs = all {
    qScene.question == AreasDue,
    nondet area = qScene.areas.oneOf()
    nondet succeeded = savesOf(qScene.creature, area).oneOf()
    nondet rolled = 2.to(12).oneOf()
    qScene' = areaActs(qScene, area, succeeded, rolled),
  }

  // The table says that no other area holds it.
  action doNoOtherArea = all {
    qScene.question == AreasDue,
    qScene' = onceNoAreaIsLeft({ ...qScene, areas: Set() }),
  }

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

  action doNextSceneInAreas = all {
    qScene.question == TurnOver,
    startsInAreas,
  }

  action stepInAreas = any {
    doAreaActs,
    doAreaActs,
    doAreaActs,
    doNoOtherArea,
    doTurnRolls,
    doNextSceneInAreas,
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

  run test_areas_of_two_spells_both_act = {
    val sphere = areaActs(
      inAreas(Hero, 24, Set(FirstSphere, Moonbeam), 0, false), FirstSphere, false, 8
    )
    val both = areaActs(sphere, Moonbeam, true, 9)
    all {
      assert(sphere.question == AreasDue),
      assert(sphere.areas == Set(Moonbeam)),
      assert(both.question == TurnOver),
      assert(both.creature.hitPoints == 12),
    }
  }

  run test_two_castings_of_one_spell_act_once = {
    val once = areaActs(inAreas(Hero, 24, SPHERES, 0, false), SecondSphere, false, 8)
    all {
      assert(once.question == TurnOver),
      assert(once.creature.hitPoints == 16),
    }
  }

  run test_an_area_acts_on_a_creature_that_another_dropped = {
    val dropped = areaActs(
      inAreas(Hero, 5, Set(FirstSphere, Moonbeam), 0, false), FirstSphere, false, 8
    )
    val failed = areaActs(dropped, Moonbeam, false, 8)
    all {
      assert(dropped.areas == Set(Moonbeam)),
      assert(failed.creature.deathFailures == 1),
    }
  }

  run test_a_familiar_that_is_gone_is_asked_nothing = {
    val fallen = areaActs(inAreas(Familiar, 1, AREAS, 0, false), GreasePatch, false, 2)
    val gone = areaActs(fallen, Moonbeam, true, 2)
    all {
      assert(fallen.question == AreasDue),
      assert(fallen.creature.prone),
      assert(gone.creature.gone),
      assert(gone.question == TurnOver),
    }
  }

  run test_the_turns_own_damage_comes_after_the_areas = {
    val rolls = areaActs(inAreas(Hero, 24, Set(Moonbeam), 1, false), Moonbeam, false, 8)
    all {
      assert(rolls.question == TurnRolls),
      assert(turnRolled(rolls, false, [2]).creature.hitPoints == 14),
    }
  }
}
