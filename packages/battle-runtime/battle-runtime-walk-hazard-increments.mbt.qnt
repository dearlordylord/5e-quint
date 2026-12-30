// SRD 5.2.1: spells.md:1066,4510,5145; playing-the-game.md:693-697,939,943,1255;
// rules-glossary.md:453-459,666,723-725,1203,1206.
// docs/assumptions: A160, A190.
// A walker crosses a Spike Growth: A, whom the thorns only hurt, or the Druid D,
// who holds the spell by its Concentration. "It takes 2d4 Piercing damage for every
// 5 feet it travels." So each 5 feet are paid, dealt and answered by themselves:
// Temporary Hit Points, the Concentration save, and a Ray of Frost that C readied
// for any damage. Then the rest of the walk is made if it still fits, and otherwise
// it is over. Once the spell ends, what is left is plain ground and hurts nobody.
// The table supplies the feet outside, inside and past the thorns.
// A walks in one of three ways. Its own Move is paid from its turn's movement. The
// step that it readied goes "up to your Speed" in B's turn, once, and is paid from
// nothing else. Command's Flee "spends its turn moving away": the turn ends with the
// walk, but one who is stopped on the way and can still move flees on.
module battleRuntimeWalkHazardIncrementsMbt {
  import actionTurnProcedures.* from "../shared-algebras/proofs/rule-core/action-turn-procedures"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import movementSpatialGrapple as MovementRule from "../shared-algebras/proofs/rule-core/movement-spatial-grapple"
  import battleRuntimePersistentAreaCore.persistentAreaMovementDamageAmount from "./battle-runtime-persistent-area-core"

  type Question = Nobody | Spikes | Save | Window | SaveFromRay
  type Path = { before: int, inside: int, after: int }

  type Battle = {
    walker: str, way: str,
    // The way was gone to its end: the step is taken, or the flight's turn is over.
    done: bool,
    vitals: CreatureVitals,
    movement: MovementRule::MovementGrappleState,
    // The walk that is being made, what is left of it, and what it has cost. For a
    // readied step, the movement counts the feet of the step against the Speed.
    question: Question, rest: Path, paid: int,
    // What the last finished walk moved the walker, in feet of cost.
    moved: List[int],
    thorns: bool, rayHeld: bool,
    // The last damage's saving throw, if it asked for one.
    dc: int,
  }

  var battle: Battle

  pure val speed = 30
  pure val intervalFeet = 5
  pure val nowhere: Path = { before: 0, inside: 0, after: 0 }
  pure val freshMovement: MovementRule::MovementGrappleState = {
    turn: {
      actionQuota: ActionAvailable, bonusActionAvailable: true, reactionAvailable: true,
      dashMovementBonusFeet: 0, disengaged: false, dodging: false, hidden: false,
      helpAttackHeld: false, readiedMovementHeld: false, startOfTurnHookActive: false,
      endOfTurnHookActive: false, currentActorOwnsTurn: true,
    },
    speedFeet: speed, movementSpentFeet: 0, prone: false, grapple: MovementRule::NoGrapple,
  }
  pure def creature(hitPoints: int, temporary: int): CreatureVitals = {
    kind: PlayerCharacter, hitPoints: hitPoints, hitPointMaximum: hitPoints,
    temporaryHitPoints: temporary, dead: false, unconscious: false,
  }

  action init = battle' = {
    walker: "", way: "Move", done: false, vitals: creature(1, 0), movement: freshMovement,
    question: Nobody, rest: nowhere, paid: 0, moved: [],
    thorns: true, rayHeld: false, dc: 0,
  }

  action prepare = {
    nondet saved = oneOf(Set(true, false))
    nondet walker = oneOf(Set("A", "D"))
    nondet way = oneOf(Set("Move", "Step", "Flee"))
    nondet hitPoints = oneOf(Set(3, 8, 13, 40))
    nondet temporary = oneOf(Set(0, 5))
    nondet holdsRay = oneOf(Set(true, false))
    all {
      battle.walker == "",
      saved or not(saved),
      battle' = {
        ...battle, walker: walker, rayHeld: holdsRay,
        way: if (walker == "D") "Move" else way,
        // D never drops, so that a save is never asked of a creature at 0.
        vitals: creature(if (walker == "D") 60 else hitPoints, temporary),
      },
    }
  }

  pure def steps(feet: int, difficult: bool): MovementSpendFacts = {
    distanceFeet: feet, extraCostFeet: if (difficult) feet else 0,
  }
  // The feet of a walk with this many of them in the thorns.
  pure def pathCost(path: Path, thorns: bool): MovementSpendFacts = {
    distanceFeet: path.before + path.inside + path.after,
    extraCostFeet: if (thorns) path.inside else 0,
  }
  pure def isOver(path: Path): bool = path.before + path.inside + path.after == 0

  pure def canStillMove(now: Battle): bool =
    now.vitals.hitPoints > 0 and now.movement.movementSpentFeet < now.movement.speedFeet
  // The walk is over, made to its end or cut short.
  pure def over(now: Battle, made: bool): Battle = {
    ...now, question: Nobody, rest: nowhere,
    moved: if (now.paid > 0) [now.paid] else [],
    done: or {
      now.way == "Step",
      now.way == "Flee" and (made or not(canStillMove(now))),
    },
  }

  // To the next 5 feet that hurt, or to the end: the walk has got as far as it can.
  pure def goesOn(now: Battle): Battle = {
    val cost = pathCost(now.rest, now.thorns)
    val canGoOn = and {
      not(isOver(now.rest)), now.vitals.hitPoints > 0,
      MovementRule::canSpendMovement(now.movement, cost),
    }
    if (canGoOn) {
      val hurts = now.thorns and now.rest.inside >= intervalFeet
      val stretch = if (hurts) {
        distanceFeet: now.rest.before + intervalFeet,
        extraCostFeet: intervalFeet,
      } else cost
      val walked = {
        ...now, paid: now.paid + movementCostFeet(stretch),
        movement: MovementRule::spendMovement(now.movement, stretch),
      }
      if (hurts) {
        ...walked, question: Spikes,
        rest: {
          before: 0, inside: now.rest.inside - intervalFeet, after: now.rest.after,
        },
      } else over(walked, true)
    } else over(now, isOver(now.rest))
  }

  action walks = {
    nondet before = oneOf(Set(0, 5))
    nondet inside = oneOf(Set(3, 5, 7, 10, 12, 15))
    nondet after = oneOf(Set(0, 5))
    val path = { before: before, inside: inside, after: after }
    all {
      battle.walker != "", battle.question == Nobody, battle.vitals.hitPoints > 0,
      not(battle.done),
      MovementRule::canSpendMovement(battle.movement, pathCost(path, battle.thorns)),
      battle' = goesOn({ ...battle, rest: path, paid: 0, moved: [] }),
    }
  }
  action dashes = all {
    battle.walker != "", battle.question == Nobody, battle.vitals.hitPoints > 0,
    battle.way == "Move", battle.movement.turn.actionQuota == ActionAvailable,
    battle' = {
      ...battle, moved: [],
      movement: {
        ...battle.movement,
        turn: resolveDash(
          battle.movement.turn, battle.movement.speedFeet, StandardActionCost(DashAction)
        ),
      },
    },
  }

  pure def hurt(now: Battle, damage: int): Battle = {
    ...now, dc: concentrationSavingThrowDc(damage),
    vitals: applyResolvedDamageToPositiveHitPoints(now.vitals, damage).vitals,
  }
  pure def holdsThorns(now: Battle): bool = now.walker == "D" and now.thorns
  // The damage is taken, and with it the save: a Reaction comes right after it.
  pure def afterSpikes(now: Battle): Battle =
    if (now.rayHeld) { ...now, question: Window } else goesOn(now)

  action rolls = {
    nondet first = 1.to(4).oneOf()
    nondet second = 1.to(4).oneOf()
    val damaged = hurt(
      battle, persistentAreaMovementDamageAmount(first + second, intervalFeet, intervalFeet)
    )
    all {
      battle.question == Spikes,
      battle' = if (holdsThorns(battle)) { ...damaged, question: Save } else afterSpikes(damaged),
    }
  }
  action saves = {
    nondet keeps = oneOf(Set(true, false))
    all {
      battle.question == Save,
      battle' = afterSpikes({ ...battle, thorns: keeps }),
    }
  }

  action passes = all { battle.question == Window, battle' = goesOn(battle) }
  action misses = all {
    battle.question == Window, battle' = goesOn({ ...battle, rayHeld: false }),
  }
  // "On a hit, it takes 1d8 Cold damage, and its Speed is reduced by 10 feet".
  action hits = {
    nondet cold = 1.to(8).oneOf()
    val struck = {
      ...hurt(battle, cold), rayHeld: false,
      movement: { ...battle.movement, speedFeet: battle.movement.speedFeet - 10 },
    }
    all {
      battle.question == Window,
      // The Ray doesn't matter to one who lies there already.
      battle.vitals.hitPoints > 0,
      battle' = if (holdsThorns(battle)) { ...struck, question: SaveFromRay } else goesOn(struck),
    }
  }
  action savesFromRay = {
    nondet keeps = oneOf(Set(true, false))
    all {
      battle.question == SaveFromRay,
      battle' = goesOn({ ...battle, thorns: keeps }),
    }
  }

  // Nothing more to see: the trace may stay here.
  action rests = all { battle.done, battle' = battle }

  action step = any {
    prepare, walks, dashes, rolls, saves, passes, misses, hits, savesFromRay, rests,
  }

  val walkHazardSafety = and {
    battle.movement.movementSpentFeet >= battle.paid,
    battle.question == Nobody implies isOver(battle.rest),
    // A walk that ends early was stopped, and what it didn't walk is not paid.
    battle.question != Nobody implies battle.paid > 0,
    battle.done implies battle.question == Nobody and battle.way != "Move",
  }
}
