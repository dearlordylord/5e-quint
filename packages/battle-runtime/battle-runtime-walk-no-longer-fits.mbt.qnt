// SRD 5.2.1: playing-the-game.md:693-697,939,943,1100; equipment.md:108;
// spells.md:4510; rules-glossary.md:507-509,666,723-725,1203.
// docs/assumptions: A160, A190.
// A declares a walk, or takes a step that it readied, out of the reach of B and
// C. Each of them can hit it with a Club and use Slow, and D can release a Ray of
// Frost at such a hit. Only then does A move, and only if what it declared still
// costs no more than what is left: otherwise it stays and spends nothing. The
// rule core that admits the movement decides that again.
module battleRuntimeWalkNoLongerFitsMbt {
  import actionTurnProcedures.* from "../shared-algebras/proofs/rule-core/action-turn-procedures"
  import movementSpatialGrapple as MovementRule from "../shared-algebras/proofs/rule-core/movement-spatial-grapple"

  type Battle = {
    actor: str,
    // Whether A is walking on its own turn, or stepping on B's.
    declared: MovementSpendFacts,
    asked: Set[str],
    hp: int,
    // The turn's movement, or the readied step's: up to the Speed, all unspent.
    movement: MovementRule::MovementGrappleState,
    reactions: Set[str],
    slowed: bool,
    rayHeld: bool,
    stepReadied: bool,
    // What the last finished act moved A, in feet of cost.
    moved: List[int],
  }

  var battle: Battle

  pure val attackers = Set("B", "C")
  pure val speed = 30
  pure val clubDamage = 3 + 3
  pure val rayDamage = 6
  pure val slowReduction = 10
  pure val nothingDeclared: MovementSpendFacts = { distanceFeet: 0, extraCostFeet: 0 }
  pure val freshMovement: MovementRule::MovementGrappleState = {
    turn: {
      actionQuota: ActionAvailable, bonusActionAvailable: true, reactionAvailable: true,
      dashMovementBonusFeet: 0, disengaged: false, dodging: false, hidden: false,
      helpAttackHeld: false, readiedMovementHeld: false, startOfTurnHookActive: false,
      endOfTurnHookActive: false, currentActorOwnsTurn: true,
    },
    speedFeet: speed, movementSpentFeet: 0, prone: false, grapple: MovementRule::NoGrapple,
  }

  action init = battle' = {
    actor: "", declared: nothingDeclared, asked: Set(), hp: 0, movement: freshMovement,
    reactions: Set(), slowed: false, rayHeld: false, stepReadied: false, moved: [],
  }

  action prepare = {
    nondet saved = oneOf(Set(true, false))
    nondet hitPoints = oneOf(Set(8, 60))
    nondet holdsRay = oneOf(Set(true, false))
    all {
      battle.actor == "",
      saved or not(saved),
      battle' = {
        ...battle, actor: "A", hp: hitPoints, reactions: attackers, rayHeld: holdsRay,
      },
    }
  }

  // Asks every attacker who still has a Reaction. With nobody left to ask, A
  // moves if the movement still fits; at 0 Hit Points it goes nowhere.
  pure def goesOn(now: Battle, asked: Set[str]): Battle = {
    val able = asked.intersect(now.reactions)
    if (now.hp > 0 and able != Set())
      { ...now, asked: able }
    else {
      val made = now.hp > 0 and MovementRule::canSpendMovement(now.movement, now.declared)
      {
        ...now, asked: Set(), declared: nothingDeclared,
        movement: if (made) MovementRule::spendMovement(now.movement, now.declared) else now.movement,
        moved: if (made) [movementCostFeet(now.declared)] else [],
      }
    }
  }
  pure def hurt(now: Battle, damage: int): Battle =
    { ...now, hp: if (now.hp > damage) now.hp - damage else 0 }
  pure def slowedBy(now: Battle, feet: int): Battle =
    { ...now, movement: { ...now.movement, speedFeet: now.movement.speedFeet - feet } }

  pure def isQuiet(now: Battle): bool = now.asked == Set() and now.hp > 0
  // Difficult Terrain and crawling cost 1 extra foot per foot.
  pure def path(feet: int, ground: str): MovementSpendFacts = {
    distanceFeet: feet, extraCostFeet: if (ground == "ordinary") 0 else feet,
  }

  action walks = {
    nondet feet = oneOf(Set(5, 10, 15, 20, 25, 30, 40, 50, 60))
    nondet ground = oneOf(Set("ordinary", "difficult", "crawled"))
    all {
      isQuiet(battle), battle.actor == "A",
      MovementRule::canSpendMovement(battle.movement, path(feet, ground)),
      battle' = goesOn(battle.with("declared", path(feet, ground)), attackers),
    }
  }
  action dashes = all {
    isQuiet(battle), battle.actor == "A",
    battle.movement.turn.actionQuota == ActionAvailable,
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

  // A's step is readied on its own turn and taken on B's, up to its Speed then.
  action readiesStep = all {
    isQuiet(battle), battle.actor == "A",
    battle.movement.turn.actionQuota == ActionAvailable,
    // B's Slow would be over by its own turn.
    battle.reactions == attackers, battle.movement.speedFeet == speed,
    // Known gap, not a rule: the Runtime offers no readied move to a creature that
    // has no movement left on its turn, though the step is up to its Speed.
    MovementRule::movementRemainingFeet(battle.movement) > 0,
    battle' = { ...battle, actor: "B", stepReadied: true, movement: freshMovement, moved: [] },
  }
  action steps = {
    nondet feet = oneOf(Set(5, 10, 15, 20, 25, 30))
    nondet ground = oneOf(Set("ordinary", "difficult", "crawled"))
    all {
      isQuiet(battle), battle.stepReadied,
      MovementRule::canSpendMovement(battle.movement, path(feet, ground)),
      battle' = goesOn(
        { ...battle, stepReadied: false, declared: path(feet, ground) }, attackers
      ),
    }
  }

  action passes = {
    nondet who = oneOf(battle.asked)
    battle' = goesOn(battle, battle.asked.exclude(Set(who)))
  }
  action misses = {
    nondet who = oneOf(battle.asked)
    battle' = goesOn(battle.with("reactions", battle.reactions.exclude(Set(who))), battle.asked)
  }
  action hits = {
    nondet who = oneOf(battle.asked)
    nondet usesSlow = oneOf(Set(true, false))
    nondet ray = oneOf(Set("ignored", "misses", "hits"))
    val spent = battle.with("reactions", battle.reactions.exclude(Set(who)))
    val rayed = if (ray == "hits") slowedBy(hurt(spent, rayDamage), slowReduction) else spent
    val struck = hurt(rayed, clubDamage)
    // "the Speed reduction doesn't exceed 10 feet"
    val slows = usesSlow and struck.hp > 0 and not(struck.slowed)
    all {
      battle.rayHeld or ray == "ignored",
      battle' = goesOn(
        {
          ...(if (slows) slowedBy(struck, slowReduction) else struck),
          rayHeld: battle.rayHeld and ray == "ignored",
          slowed: battle.slowed or slows,
        },
        battle.asked,
      ),
    }
  }

  action step = any { prepare, walks, dashes, readiesStep, steps, passes, misses, hits }
  // Every question is answered with a hit, so what is declared often doesn't fit.
  action stepOnlyHits = any { prepare, walks, dashes, readiesStep, steps, hits }
}
