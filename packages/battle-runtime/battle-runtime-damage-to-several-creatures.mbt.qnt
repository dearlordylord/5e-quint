// -*- mode: Bluespec; -*-

// One damage roll of a spell hurts two creatures, and the first damage can end
// what protects the other one.
//
// RAW trace:
// - .references/srd-5.2.1/playing-the-game.md:1170, "Damage against Multiple
//   Targets": "When you create a damaging effect that forces two or more targets
//   to make saving throws against it at the same time, roll the damage once for
//   all the targets."
// - .references/srd-5.2.1/rules-glossary.md:1297, "Simultaneous Effects": "the
//   person at the game table—player or GM—whose turn it is decides the order in
//   which those things happen."
// - .references/srd-5.2.1/spells.md:5880-5882, "Warding Bond": "it has
//   Resistance to all damage. Also, each time it takes damage, you take the same
//   amount of damage. The spell ends if you drop to 0 Hit Points".
// - .references/srd-5.2.1/spells.md:4434, "Protection from Energy": "the willing
//   creature you touch has Resistance to one damage type of your choice".
// - .references/srd-5.2.1/rules-glossary.md:457-459, "Concentration": "If you
//   take damage, you must succeed on a Constitution saving throw to maintain
//   Concentration. [...] Your Concentration ends if you have the Incapacitated
//   condition or you die."
// - .references/srd-5.2.1/character-origins.md:323, "Relentless Endurance":
//   "When you are reduced to 0 Hit Points but not killed outright, you can drop
//   to 1 Hit Point instead."
// - .references/srd-5.2.1/playing-the-game.md:1241, "Damage at 0 Hit Points":
//   "If you take any damage while you have 0 Hit Points, you suffer a Death
//   Saving Throw failure."
//
// The SRD is silent on whether what the first damage ends still protects the
// next creature. The model takes the reading of ASSUMPTIONS.md A172, "the second
// is damaged on what the first damage left", in the order the table names. The
// rules don't order the questions of one damage: here the save comes first.
//
// Out of scope: Massive Damage (the Hit Point maximum is out of the dice's
// reach), Temporary Hit Points, Reactions, and a ward with choices of its own.
module battleRuntimeDamageToSeveralCreaturesMbt {
  import battleRuntimeLinkedDefenseDamageShare.* from "./battle-runtime-linked-defense-damage-share"

  type Creature = Warder | Ward

  // Burning Hands deals Fire damage, Ice Knife's burst Cold and Magic Missile
  // Force. The warder's Protection from Energy is against Fire.
  type Hit = { creature: Creature, damage: int, isFire: bool }

  type Question = Strike | ConcentrationSave(int) | Endurance | StrikeOver

  type Pair = {
    warderHitPoints: int,
    warderFailures: int,
    canEndure: bool,
    concentrates: bool,
    // Warding Bond on the ward.
    bonded: bool,
    // Protection from Energy on the ward, for as long as the warder concentrates.
    protected: bool,
    wardHitPoints: int,
  }

  type Scene = {
    startsBonded: bool,
    pair: Pair,
    // The damage not dealt yet, the next one first.
    due: List[Hit],
    question: Question,
  }

  var qScene: Scene

  pure def wardResists(pair: Pair, hit: Hit): bool =
    pair.bonded or (pair.protected and hit.isFire)

  pure def wardTakes(pair: Pair, hit: Hit): int =
    if (wardResists(pair, hit)) linkedDefenseDamageAfterResistance(hit.damage)
    else hit.damage

  // What the warder takes when this damage is dealt: its own, or its share.
  pure def warderTakes(pair: Pair, hit: Hit): int =
    match hit.creature {
      | Warder => hit.damage
      | Ward => if (pair.bonded) wardTakes(pair, hit) else 0
    }

  pure def warderDrops(pair: Pair, hit: Hit): bool =
    pair.warderHitPoints > 0 and warderTakes(pair, hit) >= pair.warderHitPoints

  pure def withoutConcentration(pair: Pair): Pair =
    { ...pair, concentrates: false, protected: false }

  pure def asksEndurance(pair: Pair, hit: Hit): bool =
    pair.canEndure and warderDrops(pair, hit)

  // No save can keep a Concentration that the drop itself ends.
  pure def asksSave(pair: Pair, hit: Hit): bool =
    pair.concentrates
      and warderTakes(pair, hit) > 0
      and (not(warderDrops(pair, hit)) or pair.canEndure)

  // One damage and everything it causes.
  pure def afterHit(pair: Pair, hit: Hit, endures: bool, keepsSpell: bool): Pair = {
    val taken = warderTakes(pair, hit)
    val drops = warderDrops(pair, hit) and not(endures)
    val hurt = {
      ...pair,
      warderHitPoints:
        if (endures) 1 else hitPointsAfterLinkedDamage(pair.warderHitPoints, taken),
      warderFailures:
        pair.warderFailures +
        (if (pair.warderHitPoints == 0 and taken > 0) 1 else 0),
      canEndure: pair.canEndure and not(endures),
      bonded: pair.bonded and not(drops),
      wardHitPoints:
        match hit.creature {
          | Warder => pair.wardHitPoints
          | Ward => hitPointsAfterLinkedDamage(pair.wardHitPoints, wardTakes(pair, hit))
        },
    }
    if (drops or not(keepsSpell)) withoutConcentration(hurt) else hurt
  }

  // Deals the damage that asks nothing, up to the next question. There are at
  // most two.
  pure def upToQuestion(scene: Scene): Scene = {
    val settled = [1, 2].foldl(scene, (now, _) =>
      if (now.due.length() == 0) now
      else {
        val hit = now.due[0]
        if (asksSave(now.pair, hit) or asksEndurance(now.pair, hit)) now
        else {
          ...now,
          pair: afterHit(now.pair, hit, false, true),
          due: now.due.tail(),
        }
      }
    )
    {
      ...settled,
      question:
        if (settled.due.length() == 0) StrikeOver
        else if (asksSave(settled.pair, settled.due[0]))
          ConcentrationSave(warderTakes(settled.pair, settled.due[0]))
        else Endurance,
    }
  }

  // A failed save ends the spell. Only then can the warder be asked to endure.
  pure def afterSave(scene: Scene, succeeded: bool): Scene = {
    val hit = scene.due[0]
    if (asksEndurance(scene.pair, hit)) {
      ...scene,
      pair: if (succeeded) scene.pair else withoutConcentration(scene.pair),
      question: Endurance,
    }
    else upToQuestion({
      ...scene,
      pair: afterHit(scene.pair, hit, false, succeeded),
      due: scene.due.tail(),
    })
  }

  pure def afterEndurance(scene: Scene, endures: bool): Scene =
    upToQuestion({
      ...scene,
      pair: afterHit(scene.pair, scene.due[0], endures, true),
      due: scene.due.tail(),
    })

  pure def sceneStarts(
    startsBonded: bool,
    warderHitPoints: int,
    wardHitPoints: int,
    canEndure: bool,
    blesses: bool,
  ): Scene = {
    startsBonded: startsBonded,
    pair: {
      warderHitPoints: warderHitPoints,
      warderFailures: 0,
      canEndure: canEndure,
      concentrates: not(startsBonded) or blesses,
      bonded: startsBonded,
      protected: not(startsBonded),
      wardHitPoints: wardHitPoints,
    },
    due: [],
    question: Strike,
  }

  pure def struck(
    scene: Scene, warderFirst: bool, onWarder: int, onWard: int, isFire: bool
  ): Scene = {
    val warder = { creature: Warder, damage: onWarder, isFire: isFire }
    val ward = { creature: Ward, damage: onWard, isFire: isFire }
    upToQuestion({
      ...scene,
      due: if (warderFirst) [warder, ward] else [ward, warder],
    })
  }

  action startsScene(startsBonded: bool): bool = {
    nondet warderHitPoints = 1.to(14).oneOf()
    nondet wardHitPoints = 1.to(24).oneOf()
    nondet canEndure = Set(true, false).oneOf()
    nondet blesses = Set(true, false).oneOf()
    all {
      startsBonded or not(blesses),
      qScene' = sceneStarts(
        startsBonded, warderHitPoints, wardHitPoints, canEndure, blesses
      ),
    }
  }

  action initBonded = startsScene(true)
  action initProtected = startsScene(false)

  // 3d6, half on a success.
  action doBurningHands = all {
    qScene.question == Strike,
    nondet warderFirst = Set(true, false).oneOf()
    nondet warderSaves = Set(true, false).oneOf()
    nondet wardSaves = Set(true, false).oneOf()
    nondet roll = 3.to(18).oneOf()
    qScene' = struck(
      qScene,
      warderFirst,
      if (warderSaves) roll / 2 else roll,
      if (wardSaves) roll / 2 else roll,
      true,
    ),
  }

  // The shard misses the ward and bursts: 2d6, nothing on a success.
  action doIceKnife = all {
    qScene.question == Strike,
    nondet warderFirst = Set(true, false).oneOf()
    nondet warderSaves = Set(true, false).oneOf()
    nondet wardSaves = Set(true, false).oneOf()
    nondet roll = 2.to(12).oneOf()
    qScene' = struck(
      qScene,
      warderFirst,
      if (warderSaves) 0 else roll,
      if (wardSaves) 0 else roll,
      false,
    ),
  }

  // One dart at the warder and two at the ward, 1d4 + 1 each.
  action doMagicMissile = all {
    qScene.question == Strike,
    nondet warderFirst = Set(true, false).oneOf()
    nondet onWarder = 2.to(5).oneOf()
    nondet onWard = 4.to(10).oneOf()
    qScene' = struck(qScene, warderFirst, onWarder, onWard, false),
  }

  action doAnswerSave = all {
    match qScene.question {
      | ConcentrationSave(_) => true
      | _ => false
    },
    nondet succeeded = Set(true, false).oneOf()
    qScene' = afterSave(qScene, succeeded),
  }

  action doAnswerEndurance = all {
    qScene.question == Endurance,
    nondet endures = Set(true, false).oneOf()
    qScene' = afterEndurance(qScene, endures),
  }

  action doNextScene = all {
    qScene.question == StrikeOver,
    startsScene(qScene.startsBonded),
  }

  action step = any {
    doBurningHands,
    doIceKnife,
    doMagicMissile,
    doAnswerSave,
    doAnswerEndurance,
    doNextScene,
  }

  // Expected from the rules, before any Runtime ran.
  run test_a_bond_that_the_first_damage_ends_protects_nobody = {
    val before = sceneStarts(true, 4, 24, false, false)
    val warderFirst = struck(before, true, 8, 8, true).pair
    val wardFirst = struck(before, false, 8, 8, true).pair
    all {
      assert(warderFirst.wardHitPoints == 16),
      assert(warderFirst.warderFailures == 0),
      assert(not(warderFirst.bonded)),
      assert(wardFirst.wardHitPoints == 20),
      assert(wardFirst.warderFailures == 1),
    }
  }

  run test_own_and_shared_damage_drop_the_warder_together = {
    val before = sceneStarts(true, 10, 24, true, false)
    val asked = struck(before, true, 8, 8, true)
    val endured = afterEndurance(asked, true)
    all {
      assert(asked.question == Endurance),
      assert(asked.pair.warderHitPoints == 2),
      assert(struck(before, false, 8, 8, true).question == Endurance),
      assert(endured.question == StrikeOver),
      assert(endured.pair.warderHitPoints == 1),
      assert(endured.pair.bonded),
    }
  }

  run test_an_orc_that_falls_leaves_the_ward_unprotected = {
    val asked = struck(sceneStarts(true, 5, 24, true, false), true, 8, 8, true)
    all {
      assert(afterEndurance(asked, false).pair.wardHitPoints == 16),
      assert(afterEndurance(asked, true).pair.wardHitPoints == 20),
      assert(afterEndurance(asked, true).pair.warderHitPoints == 0),
      assert(afterEndurance(asked, true).pair.warderFailures == 0),
    }
  }

  run test_protection_lasts_as_long_as_concentration = {
    val before = sceneStarts(false, 14, 24, false, false)
    val asked = struck(before, true, 8, 8, true)
    val resisted = struck(before, false, 8, 8, true)
    all {
      assert(asked.question == ConcentrationSave(8)),
      assert(afterSave(asked, false).pair.wardHitPoints == 16),
      assert(afterSave(asked, true).pair.wardHitPoints == 20),
      assert(resisted.question == ConcentrationSave(8)),
      assert(resisted.pair.wardHitPoints == 20),
      assert(struck(before, false, 8, 8, false).pair.wardHitPoints == 16),
    }
  }

  run test_broken_concentration_is_not_saved_for_again = {
    val asked = struck(sceneStarts(true, 14, 24, false, true), true, 8, 8, true)
    all {
      assert(asked.question == ConcentrationSave(8)),
      assert(afterSave(asked, false).question == StrikeOver),
      assert(afterSave(asked, true).question == ConcentrationSave(4)),
    }
  }
}
