// Moves whose damage falls on two creatures or in two Spike Growth areas, played
// natively and with a selected callee that covers only one damage application.
//
// SRD 5.2.1: spells.md:254,4510,5145; rules-glossary.md:725,832,1197,1203,1206;
// playing-the-game.md:943,1098,1100; classes.md:5224 (Step of the Wind).
//
// The table supplies the geometry. Both Druids concentrate on a Spike Growth. The
// Mover stands beside the thorns and next to the Ogre. A listed path leaves the
// Ogre's reach, so the Opportunity Attack comes before the first step
// (playing-the-game.md:1100). The Ray wizard's Ready trigger is any damage, and an
// ignored trigger may occur again (rules-glossary.md:1206).
//
// Two choices come from the BEDR decision and not from the SRD: a selection holds
// from the start of the Move until it settles, and a selected Move that the callee
// does not cover is refused at the movement answer, before any response or cost.
//
// The dice drop nobody: 22 - 8 - 8 - 5 leaves the Mover 1 HP, 12 - 8 the Passenger 4.
module battleRuntimeMoveCoverageMbt {
  import actionTurnProcedures.movementCostFeet from "../shared-algebras/proofs/rule-core/action-turn-procedures"
  import attackRollDamageDiceCore.* from "../shared-algebras/proofs/rule-core/attack-roll-damage-dice-core"
  import battleRuntimePersistentAreaCore.persistentAreaMovementDamageAmount from "./battle-runtime-persistent-area-core"

  // - Dragged: the Mover drags a Grappled Passenger through one area.
  // - Carried: the Mover's Step of the Wind takes the Passenger through one area.
  //   Its Disengage stops Opportunity Attacks, so this path lists none.
  // - Successive: 5 feet in the earlier area, then 5 feet in the later one.
  // - Overlapping: the same 5 feet lie in both areas.
  type Shape = Dragged | Carried | Successive | Overlapping
  type Opportunity = Unlisted | Declined | Missed

  // Core offers the response that damage allows. Quiet applies the damage and offers
  // none. That breaks the Ready rule on purpose: only a caller that keeps the
  // callee's own result shows the difference.
  type Implementation = Native | Core | Quiet
  // What the host sends once the Move has begun: the same deployment; none, so that
  // the step may be refused until the host sends it again; or one that names the
  // other implementation and can still find the first.
  type Hosting = Resent | Withdrawn | Replaced

  type Phase = MoverTurn | Path | Offer | OgreRoll | Spikes | Response | MoveDone | TurnEnded

  // One roll of the thorns' damage and the movement that the Mover pays with it.
  type Hazard = { source: str, target: str, cost: int }
  type Application = { by: str, source: str, target: str, amount: int }

  type View = {
    actor: str, question: str, owner: str, rollSource: str, rollTarget: str,
    // Whether the last answer or restore was refused.
    refused: bool,
    moverHp: int, passengerHp: int, speed: int,
    movementSpent: int, passengerSpent: int,
    movements: List[{ cost: int, carries: bool }],
    calleeAsked: Set[Application], calleeApplied: Set[Application],
    // Damage of the thorns written outside a selected callee.
    nativeWrites: int,
    ogreReaction: bool, rayReaction: bool, rayHeld: bool,
  }

  type Scene = {
    phase: Phase, shape: Shape, opportunity: Opportunity,
    selection: Implementation, hosting: Hosting,
    owed: List[Hazard], cost: int, ledger: List[Application], colds: List[int],
    windows: int, shapeRefused: bool, bothReported: bool, restored: bool, missing: bool,
    view: View,
  }

  var scene: Scene

  pure val stepFeet = 5
  pure val clearCost = movementCostFeet({ distanceFeet: stepFeet, extraCostFeet: 0 })
  pure val thornsCost = movementCostFeet({ distanceFeet: stepFeet, extraCostFeet: stepFeet })
  // rules-glossary.md:832: "every foot of movement costs it 1 extra foot".
  pure val dragCost = movementCostFeet({ distanceFeet: stepFeet, extraCostFeet: 2 * stepFeet })

  // spells.md:5145: a creature "takes 2d4 Piercing damage for every 5 feet it
  // travels". spells.md:254: "The most recent effect applies if the castings are
  // equally potent and their durations overlap."
  pure def hazards(shape: Shape): List[Hazard] =
    match shape {
      | Dragged => [
          { source: "Earlier Druid", target: "Mover", cost: dragCost },
          { source: "Earlier Druid", target: "Passenger", cost: 0 },
        ]
      | Carried => [
          { source: "Earlier Druid", target: "Mover", cost: thornsCost },
          { source: "Earlier Druid", target: "Passenger", cost: 0 },
        ]
      | Successive => [
          { source: "Earlier Druid", target: "Mover", cost: thornsCost },
          { source: "Later Druid", target: "Mover", cost: thornsCost },
        ]
      | Overlapping => [{ source: "Later Druid", target: "Mover", cost: thornsCost }]
    }
  pure val oneArea = [{ source: "Earlier Druid", target: "Mover", cost: thornsCost }]
  pure def totalCost(owed: List[Hazard]): int = owed.foldl(0, (sum, h) => sum + h.cost)

  pure def covered(owed: List[Hazard]): bool = owed.length() <= 1

  pure def implementationName(selection: Implementation): str =
    match selection { | Native => "" | Core => "Core" | Quiet => "Quiet" }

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
        ...ask(current.view, "spikeDice", "Move"),
        rollSource: current.owed.head().source, rollTarget: current.owed.head().target,
      },
    }

  action begin(shape: Shape, listed: bool, selected: bool, hosting: Hosting): bool = {
    nondet misses = (if (listed) Set(false, true) else Set(false)).oneOf()
    nondet quiet = (if (selected) Set(false, true) else Set(false)).oneOf()
    scene' = {
      phase: MoverTurn, shape: shape, hosting: hosting,
      opportunity: if (not(listed)) Unlisted else if (misses) Missed else Declined,
      selection: if (not(selected)) Native else if (quiet) Quiet else Core,
      owed: [], cost: 0, ledger: [], colds: [], windows: 0,
      shapeRefused: false, bothReported: false, restored: false, missing: false,
      view: {
        actor: "Mover", question: "acts", owner: "", rollSource: "", rollTarget: "",
        refused: false, moverHp: 22, passengerHp: 12, speed: 30,
        movementSpent: 0, passengerSpent: 0, movements: [],
        calleeAsked: Set(), calleeApplied: Set(), nativeWrites: 0,
        ogreReaction: true, rayReaction: true, rayHeld: true,
      },
    }
  }
  action initNativeDragged = begin(Dragged, false, false, Withdrawn)
  action initNativeDraggedListed = begin(Dragged, true, false, Withdrawn)
  action initNativeCarried = begin(Carried, false, false, Withdrawn)
  action initNativeSuccessive = begin(Successive, false, false, Withdrawn)
  action initNativeSuccessiveListed = begin(Successive, true, false, Withdrawn)
  action initNativeOverlapping = begin(Overlapping, false, false, Withdrawn)
  action initNativeOverlappingListed = begin(Overlapping, true, false, Withdrawn)
  action initSelectedDragged = begin(Dragged, false, true, Resent)
  action initSelectedDraggedListed = begin(Dragged, true, true, Resent)
  action initSelectedCarried = begin(Carried, false, true, Resent)
  action initSelectedSuccessive = begin(Successive, false, true, Resent)
  action initSelectedSuccessiveListed = begin(Successive, true, true, Resent)
  action initResent = begin(Overlapping, false, true, Resent)
  action initResentListed = begin(Overlapping, true, true, Resent)
  action initWithdrawn = begin(Overlapping, false, true, Withdrawn)
  action initWithdrawnListed = begin(Overlapping, true, true, Withdrawn)
  action initReplaced = begin(Overlapping, false, true, Replaced)
  action initReplacedListed = begin(Overlapping, true, true, Replaced)

  action advance(before: Phase, after: Scene): bool = all {
    scene.phase == before,
    scene' = { ...after, restored: false, missing: false },
  }
  val isSelected = scene.selection != Native
  val refusesShape = isSelected and not(covered(hazards(scene.shape)))

  action startMove = advance(MoverTurn, {
    ...scene, phase: Path, view: ask(scene.view, "movement", "Move"),
  })

  // The selected callee cannot take the whole Move. The question stays open and the
  // table is as it was.
  action refuseShape = all {
    refusesShape, not(scene.shapeRefused),
    advance(Path, { ...scene, shapeRefused: true, view: { ...scene.view, refused: true } }),
  }
  // One stretch of ground cannot hurt the Mover twice.
  action reportBothAreas = all {
    scene.shape == Overlapping, not(scene.bothReported),
    advance(Path, { ...scene, bothReported: true, view: { ...scene.view, refused: true } }),
  }

  pure def enter(current: Scene, owed: List[Hazard]): Scene =
    { ...current, owed: owed, cost: totalCost(owed) }

  action walkUnlisted = all {
    not(refusesShape), scene.opportunity == Unlisted,
    advance(Path, goOn(enter(scene, hazards(scene.shape)))),
  }
  action walkPastOgre = all {
    not(refusesShape), scene.opportunity != Unlisted,
    advance(Path, {
      ...enter(scene, hazards(scene.shape)), phase: Offer,
      view: ask(scene.view, "opportunityAttack", "Ogre"),
    }),
  }
  // Another lawful Move after the refusal: alone through one area, or on clear ground.
  action walkOneArea = all {
    scene.shapeRefused, scene.shape != Carried,
    advance(Path, goOn(enter(scene, oneArea))),
  }
  action walkClear = all {
    scene.shapeRefused,
    advance(Path, goOn({
      ...scene, owed: [], cost: clearCost,
      view: { ...scene.view, movementSpent: scene.view.movementSpent + clearCost },
    })),
  }

  action declineOpportunity = all {
    scene.opportunity == Declined, advance(Offer, goOn(scene)),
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
    advance(OgreRoll, goOn(scene))
  }

  action rollSpikes = {
    nondet first = 1.to(4).oneOf()
    nondet second = 1.to(4).oneOf()
    all {
      scene.phase == Spikes,
      val hazard = scene.owed.head()
      val amount = persistentAreaMovementDamageAmount(first + second, stepFeet, 5)
      val application = {
        by: implementationName(scene.selection),
        source: hazard.source, target: hazard.target, amount: amount,
      }
      val calls = if (isSelected) Set(application) else Set()
      val damaged = {
        ...scene.view,
        moverHp: scene.view.moverHp - (if (hazard.target == "Mover") amount else 0),
        passengerHp: scene.view.passengerHp - (if (hazard.target == "Passenger") amount else 0),
        movementSpent: scene.view.movementSpent + hazard.cost,
        calleeAsked: scene.view.calleeAsked.union(calls),
        calleeApplied: scene.view.calleeApplied.union(calls),
      }
      val settled = {
        ...scene, owed: scene.owed.tail(), ledger: scene.ledger.append(application), view: damaged,
      }
      advance(Spikes,
        if (scene.view.rayHeld and scene.selection != Quiet) {
          ...settled, phase: Response, windows: scene.windows + 1,
          view: ask(damaged, "afterDamage", "Ray wizard"),
        } else goOn(settled)
      ),
    }
  }

  action ignoreDamage = advance(Response, goOn(scene))
  // The Ready Ray from its release to its damage. spells.md:4510: "On a hit, it takes
  // 1d8 Cold damage, and its Speed is reduced by 10 feet".
  action releaseRay = {
    nondet natural = rayHits.oneOf()
    nondet cold = 1.to(5).oneOf()
    advance(Response, goOn({
      ...scene, colds: scene.colds.append(cold),
      view: {
        ...scene.view, moverHp: scene.view.moverHp - cold, speed: scene.view.speed - 10,
        rayReaction: false, rayHeld: false,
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
  // A host without the implementation cannot open the save, whatever is left of the
  // Move. The save is unchanged, and the first host still opens it.
  action restoreMissingAt(pause: Phase): bool = all {
    scene.phase == pause, isSelected, not(scene.missing),
    scene' = { ...scene, missing: true, view: { ...scene.view, refused: true } },
  }
  action restorePath = restoreAt(Path)
  action restoreOffer = restoreAt(Offer)
  action restoreOgreRoll = restoreAt(OgreRoll)
  action restoreSpikes = restoreAt(Spikes)
  action restoreResponse = restoreAt(Response)
  action restoreMissingPath = restoreMissingAt(Path)
  action restoreMissingOffer = restoreMissingAt(Offer)
  action restoreMissingOgreRoll = restoreMissingAt(OgreRoll)
  action restoreMissingSpikes = restoreMissingAt(Spikes)
  action restoreMissingResponse = restoreMissingAt(Response)

  action step = any {
    startMove, refuseShape, reportBothAreas, walkUnlisted, walkPastOgre, walkOneArea, walkClear,
    declineOpportunity, takeOpportunity, missMover, rollSpikes, ignoreDamage, releaseRay,
    endMover, rest,
    restorePath, restoreOffer, restoreOgreRoll, restoreSpikes, restoreResponse,
    restoreMissingPath, restoreMissingOffer, restoreMissingOgreRoll,
    restoreMissingSpikes, restoreMissingResponse,
  }

  def lost(target: str): int =
    scene.ledger.foldl(0, (sum, a) => sum + (if (a.target == target) a.amount else 0))
  val finished = scene.phase.in(Set(MoveDone, TurnEnded))

  val noNativeWriteUnderSelection = isSelected implies and {
    scene.view.nativeWrites == 0,
    scene.view.calleeApplied == scene.ledger.foldl(Set(), (seen, a) => seen.union(Set(a))),
    scene.view.calleeAsked == scene.view.calleeApplied,
  }
  val nothingBeforeTheWalk = scene.phase.in(Set(MoverTurn, Path, Offer, OgreRoll)) implies and {
    scene.view.moverHp == 22, scene.view.passengerHp == 12,
    scene.view.movementSpent == 0, scene.view.movements == [],
    scene.view.calleeAsked == Set(), scene.view.rayReaction, scene.view.rayHeld,
    scene.view.ogreReaction == (scene.phase != OgreRoll),
  }
  // A refused shape reaches no roll of its own and spends no Reaction of the Ogre.
  val refusedShapeLeavesNoTrace = refusesShape implies and {
    scene.ledger.length() <= 1, scene.view.ogreReaction, scene.view.passengerHp == 12,
    not(scene.phase.in(Set(Offer, OgreRoll))),
  }
  val everyHazardOnce = and {
    scene.view.moverHp
      == 22 - lost("Mover") - scene.colds.foldl(0, (sum, cold) => sum + cold),
    scene.view.passengerHp == 12 - lost("Passenger"),
    (finished and not(refusesShape)) implies
      scene.ledger.length() == hazards(scene.shape).length(),
    finished implies scene.view.movementSpent == scene.cost,
  }
  val oneWindowForEachDamage = and {
    scene.colds.length() <= 1,
    scene.view.rayReaction == (scene.colds == []),
    scene.windows <= scene.ledger.length(),
    (scene.selection == Quiet) implies scene.windows == 0,
    (scene.selection != Quiet and scene.colds == []) implies
      scene.windows == scene.ledger.length(),
  }
  val coverageSafety = and {
    noNativeWriteUnderSelection, nothingBeforeTheWalk, refusedShapeLeavesNoTrace,
    everyHazardOnce, oneWindowForEachDamage,
  }
}
