// Expectations frozen in f699a4b349 and 2202e25bc1.
// SRD 5.2.1: spells.md:4501–4512,5136–5147; rules-glossary.md:725,1197–1208,1297;
// playing-the-game.md:340,695–697,939–955,1094–1100.
// The table supplies each path and its geometry. The child path is wholly
// outside Spike Growth. The Fighter chooses B before A for the same cue.
module battleRuntimeOrdinaryMoveSpikeRayMbt {
  import actionTurnProcedures.movementCostFeet from "../shared-algebras/proofs/rule-core/action-turn-procedures"
  import attackRollDamageDiceCore.* from "../shared-algebras/proofs/rule-core/attack-roll-damage-dice-core"
  import battleRuntimePersistentAreaCore.persistentAreaMovementDamageAmount from "./battle-runtime-persistent-area-core"

  type Phase =
    | DruidTurn | SpikeCast | RayTurn | RayHeld | ChildTurn | ChildHeld
    | OgreTurn | MoverTurn | FirstMovement | FirstSpike | SpikeOffer
    | ChildOffer | ChildMovement | OpportunityOffer | ReturnedSpikeOffer
    | RayTarget | RayAttack | RestoredRay | RayRetry | RayDamage
    | FirstComplete | SecondMovement | SecondSpike | SecondComplete | NextRound
  type Movement = { mover: str, cost: int, spendsTurnMovement: bool }
  type View = {
    actor: str, question: str, owner: str,
    hp: int, speed: int, movementSpent: int,
    movements: List[Movement],
    druidConcentrating: bool, druidSlotsSpent: int,
    rayCanRelease: bool, rayReaction: bool, rayConcentrating: bool, raySlotsSpent: int,
    childCanRelease: bool, childReaction: bool, ogreReaction: bool,
  }

  var scene: { phase: Phase, child: bool, mover: str, view: View }

  pure val walk = 5
  pure val ordinarySpeed = 30
  pure val spikeCost = movementCostFeet({ distanceFeet: walk, extraCostFeet: walk })
  pure val childCost = movementCostFeet({ distanceFeet: walk, extraCostFeet: 0 })

  action initialize(child: bool): bool = scene' = {
    phase: DruidTurn, child: child, mover: if (child) "Fighter" else "Mover wizard",
    view: {
      actor: "Druid", question: "acts", owner: "",
      hp: 22, speed: ordinarySpeed, movementSpent: 0, movements: [],
      druidConcentrating: false, druidSlotsSpent: 0,
      rayCanRelease: false, rayReaction: true, rayConcentrating: false, raySlotsSpent: 0,
      childCanRelease: false, childReaction: child, ogreReaction: child,
    },
  }

  action initPrimary = initialize(false)
  action initChild = initialize(true)

  action change(fromPhase: Phase, toPhase: Phase, view: View): bool = all {
    scene.phase == fromPhase,
    scene' = { ...scene, phase: toPhase, view: view },
  }

  action ask(fromPhase: Phase, toPhase: Phase, question: str, owner: str): bool =
    change(fromPhase, toPhase, { ...scene.view, question: question, owner: owner })

  action castSpike = change(DruidTurn, SpikeCast, {
    ...scene.view, druidConcentrating: true, druidSlotsSpent: scene.view.druidSlotsSpent + 1,
  })
  action endDruid = change(SpikeCast, RayTurn, scene.view.with("actor", "Ray wizard"))
  action readyRay = change(RayTurn, RayHeld, {
    ...scene.view, rayCanRelease: true, rayConcentrating: true,
  })
  action endRay = if (scene.child)
    change(RayHeld, ChildTurn, scene.view.with("actor", "Ready mover"))
  else
    change(RayHeld, MoverTurn, scene.view.with("actor", scene.mover))
  action readyChild = change(ChildTurn, ChildHeld, scene.view.with("childCanRelease", true))
  action endChild = change(ChildHeld, OgreTurn, scene.view.with("actor", "Ogre"))
  action endOgre = change(OgreTurn, MoverTurn, scene.view.with("actor", scene.mover))

  action startFirst = ask(MoverTurn, FirstMovement, "movement", "Move")
  action enterFirst = ask(FirstMovement, FirstSpike, "spikeDice", "Move")
  action rollFirstSpike = {
    nondet first = Set(2).oneOf()
    nondet second = Set(2).oneOf()
    val damage = persistentAreaMovementDamageAmount(first + second, walk, 5)
    change(FirstSpike, SpikeOffer, {
      ...scene.view, question: "afterDamage", owner: "Ray wizard",
      hp: scene.view.hp - damage, movementSpent: scene.view.movementSpent + spikeCost,
    })
  }

  action reportChild = all {
    scene.child and scene.view.childCanRelease,
    ask(SpikeOffer, ChildOffer, "reportedReadyTrigger", "Ready mover"),
  }
  action releaseChild = change(ChildOffer, ChildMovement, {
    ...scene.view, question: "movement", owner: "Ready movement",
    childReaction: false, childCanRelease: false,
  })
  action enterChild = ask(ChildMovement, OpportunityOffer, "opportunityAttack", "Ogre")
  action declineOpportunity = ask(OpportunityOffer, ReturnedSpikeOffer, "afterDamage", "Ray wizard")

  action releaseRay = all {
    scene.view.rayCanRelease,
    change(
      if (scene.child) ReturnedSpikeOffer else SpikeOffer,
      RayTarget,
      {
        ...scene.view, question: "targetChoice", owner: "Ready Ray",
        rayCanRelease: false, rayReaction: false,
      },
    ),
  }
  action targetRay = ask(RayTarget, RayAttack, "attackRoll", "Ready Ray")
  action restoreRay = change(RayAttack, RestoredRay, scene.view)
  action rejectSeeking = change(RestoredRay, RayRetry, scene.view)
  action correctRay = {
    nondet natural = Set(10).oneOf()
    all {
      attackRollOutcomeHits(resolveAttackRoll({
        naturalD20: natural, total: natural + 5, armorClass: 13, criticalThreshold: 20,
      })),
      ask(RayRetry, RayDamage, "coldDice", "Ready Ray"),
    }
  }

  pure def fighterMove(mover: str): Movement = {
    mover: mover, cost: spikeCost, spendsTurnMovement: true,
  }

  action rollCold = {
    nondet cold = Set(3).oneOf()
    val first = fighterMove(scene.mover)
    val moves = if (scene.child)
      [first, { mover: "Ready mover", cost: childCost, spendsTurnMovement: false }]
    else [first]
    change(RayDamage, FirstComplete, {
      ...scene.view, question: "acts", owner: "",
      hp: scene.view.hp - cold, speed: ordinarySpeed - 10, rayConcentrating: false,
      movements: moves,
    })
  }

  action startSecond = all {
    spikeCost <= scene.view.speed - scene.view.movementSpent,
    change(FirstComplete, SecondMovement, {
      ...scene.view, question: "movement", owner: "Move", movements: [],
    }),
  }
  action enterSecond = ask(SecondMovement, SecondSpike, "spikeDice", "Move")
  action rollSecondSpike = {
    nondet first = Set(2).oneOf()
    nondet second = Set(2).oneOf()
    val damage = persistentAreaMovementDamageAmount(first + second, walk, 5)
    change(SecondSpike, SecondComplete, {
      ...scene.view, question: "acts", owner: "",
      hp: scene.view.hp - damage, movementSpent: scene.view.movementSpent + spikeCost,
      movements: [fighterMove(scene.mover)],
    })
  }

  action endMover = change(SecondComplete, NextRound, {
    ...scene.view, actor: "Druid", movements: [],
  })

  val terminalWitness = scene.phase == NextRound

  action step = any {
    castSpike, endDruid, readyRay, endRay, readyChild, endChild, endOgre,
    startFirst, enterFirst, rollFirstSpike, reportChild, releaseChild, enterChild,
    declineOpportunity, releaseRay, targetRay, restoreRay, rejectSeeking,
    correctRay, rollCold, startSecond, enterSecond, rollSecondSpike, endMover,
  }
}
