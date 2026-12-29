// SRD 5.2.1: classes.md:4794–4800,4830–4832; rules-glossary.md:725,
// 1197–1208,1297; playing-the-game.md:939–955,1094–1100,1207;
// spells.md:4501–4512,5136–5147.
// Tactical Shift's path precedes the damage response. In the pre-path
// scene B moves while the Fighter is still inside the Ogre's reach.
module battleRuntimeMovementReturnOrderMbt {
  import actionTurnProcedures.movementCostFeet from "../shared-algebras/proofs/rule-core/action-turn-procedures"
  import attackRollDamageDiceCore.* from "../shared-algebras/proofs/rule-core/attack-roll-damage-dice-core"
  import battleRuntimePersistentAreaCore.persistentAreaMovementDamageAmount from "./battle-runtime-persistent-area-core"

  type Phase =
    | DruidTurn | SpikeCast | RayTurn | RayHeld | ChildTurn | ChildHeld
    | OgreTurn | FighterTurn | HealingDice | HealingUse | HealingOrder
    | FirstPath | ParentOpportunity | ChildOffer | ChildPath | ChildOpportunity
    | ReturnedParentOpportunity | FirstSpike | SpikeOffer | ReturnedSpikeOffer
    | RayTarget | RayAttack | RayRestored | RayRetry | ColdDice | FirstComplete
    | SecondPath | SecondSpike | SecondComplete | NextRound
  type Movement = { mover: str, cost: int, spendsTurnMovement: bool }
  type View = {
    actor: str, question: str, owner: str,
    hp: int, speed: int, spent: int, movements: List[Movement],
    druidSlots: int, druidConcentrating: bool, raySlots: int,
    rayReady: bool, rayReaction: bool, rayConcentrating: bool,
    childReady: bool, childReaction: bool, ogreReaction: bool,
    secondWindUses: int, bonusActionAvailable: bool,
  }

  var scene: { phase: Phase, tactical: bool, healing: int, view: View }

  pure val walk = 5
  pure val speed = 30
  pure val terrainCost = movementCostFeet({ distanceFeet: walk, extraCostFeet: walk })
  pure val childCost = movementCostFeet({ distanceFeet: walk, extraCostFeet: 0 })
  pure val childMove: Movement = { mover: "Ready mover", cost: childCost, spendsTurnMovement: false }
  pure def fighterMove(spendsTurnMovement: bool): Movement = {
    mover: "Fighter", cost: terrainCost, spendsTurnMovement: spendsTurnMovement,
  }

  action initialize(tactical: bool): bool = scene' = {
    phase: DruidTurn, tactical: tactical, healing: 0,
    view: {
      actor: "Druid", question: "acts", owner: "",
      hp: if (tactical) 24 else 22, speed: speed, spent: 0, movements: [],
      druidSlots: 0, druidConcentrating: false, raySlots: 0,
      rayReady: false, rayReaction: true, rayConcentrating: false,
      childReady: false, childReaction: true, ogreReaction: true,
      secondWindUses: if (tactical) 3 else 2, bonusActionAvailable: true,
    },
  }

  action initTactical = initialize(true)
  action initPrePath = initialize(false)

  action change(fromPhase: Phase, toPhase: Phase, view: View): bool = all {
    scene.phase == fromPhase,
    scene' = { ...scene, phase: toPhase, view: view },
  }
  action ask(fromPhase: Phase, toPhase: Phase, question: str, owner: str): bool =
    change(fromPhase, toPhase, { ...scene.view, question: question, owner: owner })

  action castSpike = change(DruidTurn, SpikeCast, {
    ...scene.view, druidConcentrating: true, druidSlots: scene.view.druidSlots + 1,
  })
  action endDruid = change(SpikeCast, RayTurn, scene.view.with("actor", "Ray wizard"))
  action readyRay = change(RayTurn, RayHeld, {
    ...scene.view, rayReady: true, rayConcentrating: true,
  })
  action endRay = change(RayHeld, ChildTurn, scene.view.with("actor", "Ready mover"))
  action readyChild = change(ChildTurn, ChildHeld, scene.view.with("childReady", true))
  action endChild = change(ChildHeld, OgreTurn, scene.view.with("actor", "Ogre"))
  action endOgre = change(OgreTurn, FighterTurn, scene.view.with("actor", "Fighter"))

  action startTactical = all {
    scene.tactical,
    ask(FighterTurn, HealingDice, "healingDice", "Second Wind"),
  }
  action rollHealing = {
    nondet die = Set(1).oneOf()
    all {
      scene.phase == HealingDice,
      scene' = {
        ...scene, phase: HealingUse, healing: die + 5,
        view: scene.view.with("question", "featureDecision"),
      },
    }
  }
  action useShift = ask(HealingUse, HealingOrder, "featureDecision", "Second Wind")
  action chooseMoveFirst = ask(HealingOrder, FirstPath, "movement", "Second Wind")
  action startOrdinary = all {
    not(scene.tactical),
    ask(FighterTurn, FirstPath, "movement", "Move"),
  }

  action enterFirst = if (scene.tactical)
    ask(FirstPath, FirstSpike, "spikeDice", "Second Wind")
  else
    ask(FirstPath, ParentOpportunity, "opportunityAttack", "Ogre")

  action rollFirstSpike = {
    nondet first = Set(2).oneOf()
    nondet second = Set(2).oneOf()
    val damage = persistentAreaMovementDamageAmount(first + second, walk, 5)
    change(FirstSpike, SpikeOffer, {
      ...scene.view, hp: scene.view.hp - damage,
      question: "afterDamage", owner: "Ray wizard",
      spent: if (scene.tactical) scene.view.spent else scene.view.spent + terrainCost,
      secondWindUses: if (scene.tactical) scene.view.secondWindUses - 1 else scene.view.secondWindUses,
      bonusActionAvailable: not(scene.tactical),
    })
  }

  action reportChild = all {
    scene.view.childReady and scene.view.childReaction,
    ask(if (scene.tactical) SpikeOffer else ParentOpportunity, ChildOffer, "reportedReadyTrigger", "Ready mover"),
  }
  action releaseChild = change(ChildOffer, ChildPath, {
    ...scene.view, question: "movement", owner: "Ready movement", childReady: false, childReaction: false,
  })
  action enterChild = ask(ChildPath, ChildOpportunity, "opportunityAttack", "Ogre")
  action declineChildOpportunity = if (scene.tactical)
    ask(ChildOpportunity, ReturnedSpikeOffer, "afterDamage", "Ray wizard")
  else
    ask(ChildOpportunity, ReturnedParentOpportunity, "opportunityAttack", "Ogre")
  action declineParentOpportunity =
    ask(ReturnedParentOpportunity, FirstSpike, "spikeDice", "Move")

  action releaseRay = all {
    scene.view.rayReady and scene.view.rayReaction,
    change(if (scene.tactical) ReturnedSpikeOffer else SpikeOffer, RayTarget, {
      ...scene.view, question: "targetChoice", owner: "Ready Ray", rayReady: false, rayReaction: false,
    }),
  }
  action targetRay = ask(RayTarget, RayAttack, "attackRoll", "Ready Ray")
  action restoreRay = change(RayAttack, RayRestored, scene.view)
  action rejectSeeking = change(RayRestored, RayRetry, scene.view)
  action correctRay = {
    nondet natural = Set(10).oneOf()
    all {
      attackRollOutcomeHits(resolveAttackRoll({
        naturalD20: natural, total: natural + 5, armorClass: 13, criticalThreshold: 20,
      })),
      ask(RayRetry, ColdDice, "coldDice", "Ready Ray"),
    }
  }
  action rollCold = {
    nondet cold = Set(3).oneOf()
    val postRay = scene.view.hp - cold
    val healed = postRay + scene.healing
    val capped = if (healed > 24) 24 else healed
    change(ColdDice, FirstComplete, {
      ...scene.view, question: "acts", owner: "", speed: speed - 10, rayConcentrating: false,
      hp: if (scene.tactical) capped else postRay,
      movements: if (scene.tactical) [fighterMove(false), childMove] else [childMove, fighterMove(true)],
    })
  }

  action startSecond = all {
    terrainCost <= scene.view.speed - scene.view.spent,
    change(FirstComplete, SecondPath, {
      ...scene.view, question: "movement", owner: "Move", movements: [],
    }),
  }
  action enterSecond = ask(SecondPath, SecondSpike, "spikeDice", "Move")
  action rollSecondSpike = {
    nondet first = Set(2).oneOf()
    nondet second = Set(2).oneOf()
    val damage = persistentAreaMovementDamageAmount(first + second, walk, 5)
    change(SecondSpike, SecondComplete, {
      ...scene.view, question: "acts", owner: "", hp: scene.view.hp - damage,
      spent: scene.view.spent + terrainCost, movements: [fighterMove(true)],
    })
  }
  action endFighter = change(SecondComplete, NextRound, {
    ...scene.view, actor: "Druid", bonusActionAvailable: true, movements: [],
  })

  val terminalWitness = scene.phase == NextRound

  action step = any {
    castSpike, endDruid, readyRay, endRay, readyChild, endChild, endOgre,
    startTactical, rollHealing, useShift, chooseMoveFirst, startOrdinary, enterFirst,
    rollFirstSpike, reportChild, releaseChild, enterChild, declineChildOpportunity,
    declineParentOpportunity, releaseRay, targetRay, restoreRay, rejectSeeking,
    correctRay, rollCold, startSecond, enterSecond, rollSecondSpike, endFighter,
  }
}
