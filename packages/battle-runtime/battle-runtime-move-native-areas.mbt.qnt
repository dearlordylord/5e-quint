// Moves without a selected callee whose Spike Growth damage falls on two creatures
// or in two areas. This model records errors of the native Runtime: its bridge is red
// until they are repaired. Two overlapping areas are the green control.
//
// SRD 5.2.1: spells.md:254,4510,5145; rules-glossary.md:725,832,1203,1206,1297;
// playing-the-game.md:943,1098,1100; classes.md:5224,5228 (Step of the Wind).
//
// The table supplies the geometry. Both Druids concentrate on a Spike Growth. The
// Mover stands beside the thorns and next to the Ogre. A listed path leaves the
// Ogre's reach, so the Opportunity Attack comes before the first step
// (playing-the-game.md:1100). The Ray wizard's Ready trigger is any damage. The
// Reaction comes "right after the trigger finishes", and an ignored trigger may occur
// again (rules-glossary.md:1206), so it may answer the first of two damages.
//
// spells.md:5145: "When a creature moves into or within the area, it takes 2d4
// Piercing damage for every 5 feet it travels." The SRD does not say whether a
// creature that another one drags or carries "moves" and "travels" here. Each reading
// has its own initializers:
// - Travels: it does, so it takes damage of its own. Step of the Wind speaks of "the
//   creature's movement" (classes.md:5228), and Opportunity Attacks name forced
//   movement where they exempt it (playing-the-game.md:1098).
// - MoverOnly: only the creature that spends movement does.
//
// Two creatures hurt by one step are hurt at the same time, so "the person at the game
// table [...] whose turn it is decides the order" (rules-glossary.md:1297). The model
// asks with the Runtime's own question for that, before the dice of either creature.
module battleRuntimeMoveNativeAreasMbt {
  import actionTurnProcedures.movementCostFeet from "../shared-algebras/proofs/rule-core/action-turn-procedures"
  import attackRollDamageDiceCore.* from "../shared-algebras/proofs/rule-core/attack-roll-damage-dice-core"
  import battleRuntimePersistentAreaCore.persistentAreaMovementDamageAmount from "./battle-runtime-persistent-area-core"

  // - Dragged: the Mover drags a Grappled Passenger through one area.
  // - Carried: the Mover's Step of the Wind takes the Passenger through one area.
  //   Its Disengage stops Opportunity Attacks, so this path lists none.
  // - Successive: 5 feet in the earlier area, then 5 feet in the later one.
  // - Overlapping: the same 5 feet lie in both areas.
  type Shape = Dragged | Carried | Successive | Overlapping
  type Reading = Travels | MoverOnly
  type Opportunity = Unlisted | Declined | Missed

  type Phase =
    MoverTurn | Path | Offer | OgreRoll | Order | Spikes
    | Response | RayTarget | RayAttack | RayDice | MoveDone | TurnEnded

  // One roll of the thorns' damage and the movement that the Mover pays with it.
  type Hazard = { source: str, target: str, cost: int }

  type View = {
    actor: str, question: str, owner: str, rollSource: str, rollTarget: str,
    refused: bool,
    moverHp: int, passengerHp: int, speed: int,
    movementSpent: int, passengerSpent: int,
    movements: List[{ cost: int, carries: bool }],
    // The Reaction is spent as the Ray is released. The Runtime lists the spell as held
    // until the Ray is over, which no rule can tell from an earlier end.
    ogreReaction: bool, rayReaction: bool, rayHeld: bool,
  }

  type Scene = {
    phase: Phase, shape: Shape, reading: Reading, opportunity: Opportunity,
    owed: List[Hazard], cost: int,
    dealt: List[{ target: str, amount: int }], windows: int, cold: int,
    bothReported: bool, reverseReported: bool, restored: bool,
    view: View,
  }

  var scene: Scene

  pure val stepFeet = 5
  pure val thornsCost = movementCostFeet({ distanceFeet: stepFeet, extraCostFeet: stepFeet })
  // rules-glossary.md:832: "every foot of movement costs it 1 extra foot".
  pure val dragCost = movementCostFeet({ distanceFeet: stepFeet, extraCostFeet: 2 * stepFeet })
  // Nobody can drop: the Mover takes at most 8 + 8 + 8, the Passenger 8.
  pure val moverHpAtStart = 30
  pure val passengerHpAtStart = 12

  // spells.md:254: "The most recent effect applies if the castings are equally potent
  // and their durations overlap."
  pure def hazards(shape: Shape): List[Hazard] =
    match shape {
      | Dragged => [{ source: "Earlier Druid", target: "Mover", cost: dragCost }]
      | Carried => [{ source: "Earlier Druid", target: "Mover", cost: thornsCost }]
      | Successive => [
          { source: "Earlier Druid", target: "Mover", cost: thornsCost },
          { source: "Later Druid", target: "Mover", cost: thornsCost },
        ]
      | Overlapping => [{ source: "Later Druid", target: "Mover", cost: thornsCost }]
    }
  pure def takesPassenger(shape: Shape): bool = shape.in(Set(Dragged, Carried))
  pure def totalCost(owed: List[Hazard]): int = owed.foldl(0, (sum, h) => sum + h.cost)

  pure def attackHits(natural: int, bonus: int): bool =
    attackRollOutcomeHits(resolveAttackRoll({
      naturalD20: natural, total: natural + bonus, armorClass: 13, criticalThreshold: 20,
    }))
  pure val ogreMisses = 2.to(19).filter(n => not(attackHits(n, 6)))
  pure val rayHits = 2.to(19).filter(n => attackHits(n, 5))

  pure def ask(view: View, question: str, owner: str): View =
    { ...view, question: question, owner: owner, rollSource: "", rollTarget: "", refused: false }

  // The next roll of the Move, or its end once none is owed.
  pure def goOn(current: Scene): Scene =
    if (current.owed == []) {
      ...current, phase: MoveDone,
      view: {
        ...ask(current.view, "acts", ""),
        movements: [{ cost: current.cost, carries: current.shape == Carried }],
      },
    } else {
      ...current, phase: Spikes,
      view: {
        ...ask(current.view, "rolledDice", "Mover"),
        rollSource: current.owed.head().source, rollTarget: current.owed.head().target,
      },
    }
  // The step into the thorns: the order comes first where it hurts two at once.
  pure def enterThorns(current: Scene): Scene =
    if (takesPassenger(current.shape) and current.reading == Travels) {
      ...current, phase: Order, view: ask(current.view, "simultaneousDamageOrder", "Mover"),
    } else goOn(current)

  action begin(shape: Shape, reading: Reading, listed: bool): bool = {
    nondet misses = (if (listed) Set(false, true) else Set(false)).oneOf()
    scene' = {
      phase: MoverTurn, shape: shape, reading: reading,
      opportunity: if (not(listed)) Unlisted else if (misses) Missed else Declined,
      owed: [], cost: 0, dealt: [], windows: 0, cold: 0,
      bothReported: false, reverseReported: false, restored: false,
      view: {
        actor: "Mover", question: "acts", owner: "", rollSource: "", rollTarget: "",
        refused: false, moverHp: moverHpAtStart, passengerHp: passengerHpAtStart, speed: 30,
        movementSpent: 0, passengerSpent: 0, movements: [],
        ogreReaction: true, rayReaction: true, rayHeld: true,
      },
    }
  }
  action initDraggedTravels = begin(Dragged, Travels, false)
  action initDraggedTravelsListed = begin(Dragged, Travels, true)
  action initDraggedMoverOnly = begin(Dragged, MoverOnly, false)
  action initDraggedMoverOnlyListed = begin(Dragged, MoverOnly, true)
  action initCarriedTravels = begin(Carried, Travels, false)
  action initCarriedMoverOnly = begin(Carried, MoverOnly, false)
  // Nobody is dragged or carried here, so both readings agree.
  action initSuccessive = begin(Successive, Travels, false)
  action initSuccessiveListed = begin(Successive, Travels, true)
  action initOverlapping = begin(Overlapping, Travels, false)
  action initOverlappingListed = begin(Overlapping, Travels, true)

  action advance(before: Phase, after: Scene): bool = all {
    scene.phase == before, scene' = { ...after, restored: false },
  }

  action startMove = advance(MoverTurn, {
    ...scene, phase: Path, view: ask(scene.view, "movement", "Mover"),
  })
  // One stretch of ground cannot hurt the Mover twice, whichever area comes first.
  action reportBothAreas = all {
    scene.shape == Overlapping, not(scene.bothReported),
    advance(Path, { ...scene, bothReported: true, view: { ...scene.view, refused: true } }),
  }
  action reportReversedAreas = all {
    scene.shape == Overlapping, not(scene.reverseReported),
    advance(Path, { ...scene, reverseReported: true, view: { ...scene.view, refused: true } }),
  }

  action walk = {
    val owed = hazards(scene.shape)
    val walking = { ...scene, owed: owed, cost: totalCost(owed) }
    advance(Path,
      if (scene.opportunity == Unlisted) enterThorns(walking) else {
        ...walking, phase: Offer, view: ask(scene.view, "opportunityAttack", "Ogre"),
      }
    )
  }

  action declineOpportunity = all {
    scene.opportunity == Declined, advance(Offer, enterThorns(scene)),
  }
  action takeOpportunity = all {
    scene.opportunity == Missed,
    advance(Offer, {
      ...scene, phase: OgreRoll,
      view: { ...ask(scene.view, "attackRoll", "Ogre"), ogreReaction: false },
    }),
  }
  action missMover = {
    nondet natural = ogreMisses.oneOf()
    advance(OgreRoll, enterThorns(scene))
  }

  // One step hurts both, so its cost is paid with whichever damage comes first.
  action orderDamage(first: str, second: str): bool = all {
    scene.phase == Order,
    val step = scene.owed.head()
    advance(Order, goOn({
      ...scene,
      owed: [{ ...step, target: first }, { ...step, target: second, cost: 0 }],
    })),
  }
  action orderMoverFirst = orderDamage("Mover", "Passenger")
  action orderPassengerFirst = orderDamage("Passenger", "Mover")

  action rollSpikes = {
    nondet first = 1.to(4).oneOf()
    nondet second = 1.to(4).oneOf()
    all {
      scene.phase == Spikes,
      val hazard = scene.owed.head()
      val amount = persistentAreaMovementDamageAmount(first + second, stepFeet, 5)
      val damaged = {
        ...scene.view,
        moverHp: scene.view.moverHp - (if (hazard.target == "Mover") amount else 0),
        passengerHp: scene.view.passengerHp - (if (hazard.target == "Passenger") amount else 0),
        movementSpent: scene.view.movementSpent + hazard.cost,
      }
      val settled = {
        ...scene, owed: scene.owed.tail(), view: damaged,
        dealt: scene.dealt.append({ target: hazard.target, amount: amount }),
      }
      advance(Spikes,
        if (scene.view.rayHeld) {
          ...settled, phase: Response, windows: scene.windows + 1,
          view: ask(damaged, "afterDamage", "Ray wizard"),
        } else goOn(settled)
      ),
    }
  }

  action ignoreDamage = advance(Response, goOn(scene))
  // The Ready Ray from its release to its damage. spells.md:4510: "On a hit, it takes
  // 1d8 Cold damage, and its Speed is reduced by 10 feet". A Speed of 20 still pays
  // for the whole walk.
  action releaseRay = advance(Response, {
    ...scene, phase: RayTarget,
    view: { ...ask(scene.view, "targetChoice", "Ray wizard"), rayReaction: false },
  })
  action aimRay = advance(RayTarget, {
    ...scene, phase: RayAttack, view: ask(scene.view, "attackRoll", "Ray wizard"),
  })
  action hitWithRay = {
    nondet natural = rayHits.oneOf()
    advance(RayAttack, {
      ...scene, phase: RayDice, view: ask(scene.view, "rolledDice", "Ray wizard"),
    })
  }
  action rollCold = {
    nondet cold = 1.to(8).oneOf()
    advance(RayDice, goOn({
      ...scene, cold: cold,
      view: {
        ...scene.view, moverHp: scene.view.moverHp - cold, speed: scene.view.speed - 10,
        rayHeld: false,
      },
    }))
  }

  action endMover = advance(MoveDone, {
    ...scene, phase: TurnEnded, view: { ...scene.view, actor: "Passenger", movements: [] },
  })
  // Pads every walk to one length, so that short branches are replayed too.
  action rest = all { scene.phase == TurnEnded, scene' = scene }

  action restoreAt(pause: Phase): bool = all {
    scene.phase == pause, not(scene.restored),
    scene' = { ...scene, restored: true, view: { ...scene.view, refused: false } },
  }
  action restorePath = restoreAt(Path)
  action restoreOffer = restoreAt(Offer)
  action restoreOgreRoll = restoreAt(OgreRoll)
  action restoreOrder = restoreAt(Order)
  action restoreSpikes = restoreAt(Spikes)
  action restoreResponse = restoreAt(Response)
  action restoreRayTarget = restoreAt(RayTarget)
  action restoreRayAttack = restoreAt(RayAttack)
  action restoreRayDice = restoreAt(RayDice)

  action step = any {
    startMove, reportBothAreas, reportReversedAreas, walk,
    declineOpportunity, takeOpportunity, missMover, orderMoverFirst, orderPassengerFirst,
    rollSpikes, ignoreDamage, releaseRay, aimRay, hitWithRay, rollCold, endMover, rest,
    restorePath, restoreOffer, restoreOgreRoll, restoreOrder, restoreSpikes,
    restoreResponse, restoreRayTarget, restoreRayAttack, restoreRayDice,
  }

  def lost(target: str): int =
    scene.dealt.foldl(0, (sum, d) => sum + (if (d.target == target) d.amount else 0))
  val finished = scene.phase.in(Set(MoveDone, TurnEnded))
  val released = scene.phase.in(Set(RayTarget, RayAttack, RayDice)) or scene.cold > 0

  val nothingBeforeTheWalk =
    scene.phase.in(Set(MoverTurn, Path, Offer, OgreRoll, Order)) implies and {
      scene.view.moverHp == moverHpAtStart, scene.view.passengerHp == passengerHpAtStart,
      scene.view.movementSpent == 0, scene.view.movements == [],
      scene.view.rayReaction, scene.view.rayHeld,
    }
  val everyHazardOnce = and {
    scene.view.moverHp == moverHpAtStart - lost("Mover") - scene.cold,
    scene.view.passengerHp == passengerHpAtStart - lost("Passenger"),
    lost("Passenger") > 0 implies (takesPassenger(scene.shape) and scene.reading == Travels),
    finished implies scene.view.movementSpent == scene.cost,
    finished implies scene.dealt.length()
      == (if (scene.shape == Successive) 2
          else if (takesPassenger(scene.shape) and scene.reading == Travels) 2 else 1),
  }
  val oneWindowForEachDamage = and {
    scene.view.rayReaction == not(released), scene.view.rayHeld == (scene.cold == 0),
    scene.windows <= scene.dealt.length(),
    not(released) implies scene.windows == scene.dealt.length(),
  }
  val nativeAreasSafety = and {
    nothingBeforeTheWalk, everyHazardOnce, oneWindowForEachDamage,
  }
}
