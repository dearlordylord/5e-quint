// SRD 5.2.1: spells.md:4501–4512,5136–5147; rules-glossary.md:1197–1208;
// playing-the-game.md:939–955,1094–1100,1255. The table supplies paths and cue.
module battleRuntimeScopedNonhitMoveMbt {
  import actionTurnProcedures.movementCostFeet from "../shared-algebras/proofs/rule-core/action-turn-procedures"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import attackRollDamageDiceCore.* from "../shared-algebras/proofs/rule-core/attack-roll-damage-dice-core"
  import battleRuntimePersistentAreaCore.persistentAreaMovementDamageAmount from "./battle-runtime-persistent-area-core"

  type Phase =
    | DruidTurn | SpikeCast | RayTurn | RayHeld | MoverTurn
    | FirstMovement | FirstSpike | FirstOffer | FirstComplete
    | SecondMovement | SecondSpike | SecondOffer
    | RayTarget | RayAttack | RayDamage | SecondComplete | NextRound
  type Movement = { mover: str, cost: int, spendsTurnMovement: bool }
  type View = {
    actor: str, question: str, owner: str,
    hp: int, tempHp: int, speed: int, movementSpent: int,
    movements: List[Movement],
    receiptSource: str, receiptTarget: str, receiptAmount: int, receiptLoss: int,
    receiptHasHit: bool,
    druidConcentrating: bool, druidSlotsSpent: int,
    rayCanRelease: bool, rayReaction: bool, rayConcentrating: bool, raySlotsSpent: int,
  }

  var scene: { phase: Phase, view: View }
  pure val walk = 5
  pure val speed = 30
  pure val spikeCost = movementCostFeet({ distanceFeet: walk, extraCostFeet: walk })
  pure val mover = "Mover"
  pure val movement = { mover: mover, cost: spikeCost, spendsTurnMovement: true }

  action init = scene' = {
    phase: DruidTurn,
    view: {
      actor: "Druid", question: "acts", owner: "",
      hp: 22, tempHp: 4, speed: speed, movementSpent: 0, movements: [],
      receiptSource: "", receiptTarget: "", receiptAmount: 0, receiptLoss: 0,
      receiptHasHit: false,
      druidConcentrating: false, druidSlotsSpent: 0,
      rayCanRelease: false, rayReaction: true, rayConcentrating: false, raySlotsSpent: 0,
    },
  }

  action change(before: Phase, after: Phase, view: View): bool = all {
    scene.phase == before,
    scene' = { phase: after, view: view },
  }

  action ask(before: Phase, after: Phase, question: str, owner: str): bool =
    change(before, after, { ...scene.view, question: question, owner: owner })

  pure def clearReceipt(view: View): View = {
    ...view, receiptSource: "", receiptTarget: "", receiptAmount: 0,
    receiptLoss: 0, receiptHasHit: false,
  }

  pure def damageMover(view: View, amount: int): View = {
    val damage = applyResolvedDamageToPositiveHitPoints({
      kind: PlayerCharacter, hitPoints: view.hp, hitPointMaximum: 22,
      temporaryHitPoints: view.tempHp, dead: false, unconscious: false,
    }, amount)
    { ...view, hp: damage.vitals.hitPoints, tempHp: damage.vitals.temporaryHitPoints }
  }

  action castSpike = change(DruidTurn, SpikeCast, {
    ...scene.view, druidConcentrating: true,
    druidSlotsSpent: scene.view.druidSlotsSpent + 1,
  })
  action endDruid = change(SpikeCast, RayTurn, scene.view.with("actor", "Ray wizard"))
  action readyRay = change(RayTurn, RayHeld, {
    ...scene.view, rayCanRelease: true, rayConcentrating: true,
  })
  action endRay = change(RayHeld, MoverTurn, scene.view.with("actor", mover))
  action startFirst = ask(MoverTurn, FirstMovement, "movement", "Move")
  action enterFirst = ask(FirstMovement, FirstSpike, "spikeDice", "Move")

  action crossSpike(before: Phase, after: Phase, first: int, second: int): bool = {
    val amount = persistentAreaMovementDamageAmount(first + second, walk, 5)
    val damaged = damageMover(scene.view, amount)
    all {
      amount > 0,
      change(before, after, {
        ...damaged, movementSpent: damaged.movementSpent + spikeCost,
        question: "afterDamage", owner: "Ray wizard",
        receiptSource: "Druid", receiptTarget: mover, receiptAmount: amount,
        receiptLoss: scene.view.hp - damaged.hp, receiptHasHit: false,
      }),
    }
  }

  action rollFirstSpike = {
    nondet first = Set(2).oneOf()
    nondet second = Set(2).oneOf()
    crossSpike(FirstSpike, FirstOffer, first, second)
  }
  action declineFirst = change(FirstOffer, FirstComplete, {
    ...clearReceipt(scene.view), question: "acts", owner: "", movements: [movement],
  })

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
    crossSpike(SecondSpike, SecondOffer, first, second)
  }
  action releaseRay = all {
    scene.view.rayCanRelease,
    change(SecondOffer, RayTarget, {
      ...clearReceipt(scene.view), question: "targetChoice", owner: "Ready Ray",
      rayCanRelease: false, rayReaction: false,
    }),
  }
  action targetRay = ask(RayTarget, RayAttack, "attackRoll", "Ready Ray")
  action hitRay = {
    nondet natural = Set(10).oneOf()
    all {
      attackRollOutcomeHits(resolveAttackRoll({
        naturalD20: natural, total: natural + 5, armorClass: 13, criticalThreshold: 20,
      })),
      ask(RayAttack, RayDamage, "coldDice", "Ready Ray"),
    }
  }
  action rollCold = {
    nondet cold = Set(4).oneOf()
    val damaged = damageMover(scene.view, cold)
    change(RayDamage, SecondComplete, {
      ...damaged, question: "acts", owner: "", speed: speed - 10,
      rayConcentrating: false, movements: [movement],
    })
  }
  action endMover = change(SecondComplete, NextRound, {
    ...scene.view, actor: "Druid", movements: [],
  })

  val terminalWitness = scene.phase == NextRound

  action step = any {
    castSpike, endDruid, readyRay, endRay, startFirst, enterFirst, rollFirstSpike,
    declineFirst, startSecond, enterSecond, rollSecondSpike, releaseRay,
    targetRay, hitRay, rollCold, endMover,
  }
}
