// Moves with a selected callee that covers one damage application of one creature:
// covered Moves, and Moves that the callee cannot take.
//
// SRD 5.2.1: spells.md:254,4510,5145; rules-glossary.md:725,1203,1206;
// playing-the-game.md:943,1100; classes.md:5224 (Step of the Wind).
//
// The table supplies the geometry. Both Druids concentrate on a Spike Growth. The
// Mover stands beside the thorns and next to the Ogre. A listed path leaves the
// Ogre's reach, so the Opportunity Attack comes before the first step
// (playing-the-game.md:1100). The Ray wizard's Ready trigger is any damage, and the
// Reaction comes right after the trigger (rules-glossary.md:1206).
//
// Three choices come from the BEDR decision and not from the SRD:
// - A selection holds from the start of the Move until it settles. What the host
//   sends later changes nothing here, so only the initializers name it.
// - A Move that the callee does not cover is refused at the movement answer, before
//   any response or cost.
// - The callee deals the damage, or the step is refused.
//
// What a refused Move would do to a dragged or carried creature is not stated here:
// battle-runtime-move-native-areas.mbt.qnt plays those Moves.
module battleRuntimeMoveCoverageMbt {
  import actionTurnProcedures.movementCostFeet from "../shared-algebras/proofs/rule-core/action-turn-procedures"
  import attackRollDamageDiceCore.* from "../shared-algebras/proofs/rule-core/attack-roll-damage-dice-core"
  import battleRuntimePersistentAreaCore.persistentAreaMovementDamageAmount from "./battle-runtime-persistent-area-core"

  // - Covered: 5 feet where both areas lie, so the later one hurts the Mover once.
  //   spells.md:254: "The most recent effect applies if the castings are equally
  //   potent and their durations overlap."
  // - Dragged: the Mover drags a Grappled Passenger through one area.
  // - Carried: the Mover's Step of the Wind takes the Passenger through one area.
  //   Its Disengage stops Opportunity Attacks, so this path lists none.
  // - TwoAreas: 10 feet, of which each area hurts the Mover for 5.
  type Shape = Covered | Dragged | Carried | TwoAreas
  type Opportunity = Unlisted | Declined | Missed

  // Core offers the response that damage allows. Quiet applies the damage and offers
  // none. That breaks the Ready rule on purpose: only a caller that keeps the
  // callee's own result shows the difference.
  type Implementation = Core | Quiet

  type Phase =
    MoverTurn | Path | Offer | OgreRoll | Spikes
    | Response | RayTarget | RayAttack | RayDice | MoveDone | TurnEnded

  // One call of the callee. A call that did not apply its damage was turned down, and
  // the Runtime may repeat that one. Damage that lands is asked for once.
  type Call = { by: str, source: str, target: str, amount: int, applied: bool }

  type View = {
    actor: str, question: str, owner: str, rollSource: str, rollTarget: str,
    // Whether the last answer or restore was refused.
    refused: bool,
    moverHp: int, passengerHp: int, speed: int,
    movementSpent: int, passengerSpent: int,
    movements: List[{ cost: int, carries: bool }],
    calls: List[Call],
    // Damage of the thorns written outside the callee, and Hit Points that anyone
    // lost or regained beyond what the callee applied and the Ray rolled.
    nativeWrites: int, unexplainedHp: int,
    // The Reaction is spent as the Ray is released. The Runtime lists the spell as held
    // until the Ray is over, which no rule can tell from an earlier end.
    ogreReaction: bool, rayReaction: bool, rayHeld: bool,
  }

  type Scene = {
    phase: Phase, shape: Shape, opportunity: Opportunity, selection: Implementation,
    // The area that the walk enters, or "" on clear ground, and the cost of the walk.
    source: str, cost: int,
    shapeRefused: bool, reverseRefused: bool, damageRefused: bool,
    restored: bool, missing: bool,
    cold: int, view: View,
  }

  var scene: Scene

  pure val stepFeet = 5
  pure val clearCost = movementCostFeet({ distanceFeet: stepFeet, extraCostFeet: 0 })
  pure val thornsCost = movementCostFeet({ distanceFeet: stepFeet, extraCostFeet: stepFeet })
  // Nobody can drop: the thorns and the Ray deal at most 8 each.
  pure val moverHpAtStart = 22

  pure def implementationName(selection: Implementation): str =
    match selection { | Core => "Core" | Quiet => "Quiet" }

  pure def attackHits(natural: int, bonus: int): bool =
    attackRollOutcomeHits(resolveAttackRoll({
      naturalD20: natural, total: natural + bonus, armorClass: 13, criticalThreshold: 20,
    }))
  pure val ogreMisses = 2.to(19).filter(n => not(attackHits(n, 6)))
  pure val rayHits = 2.to(19).filter(n => attackHits(n, 5))

  pure def ask(view: View, question: str, owner: str): View =
    { ...view, question: question, owner: owner, rollSource: "", rollTarget: "", refused: false }

  pure def finish(current: Scene): Scene = {
    ...current, phase: MoveDone,
    view: {
      ...ask(current.view, "acts", ""),
      movementSpent: current.cost,
      movements: [{ cost: current.cost, carries: current.shape == Carried }],
    },
  }
  pure def enterThorns(current: Scene): Scene =
    if (current.source == "") finish(current) else {
      ...current, phase: Spikes,
      view: {
        ...ask(current.view, "rolledDice", "Mover"),
        rollSource: current.source, rollTarget: "Mover",
      },
    }
  pure def walk(current: Scene, source: str, cost: int): Scene = {
    val walking = { ...current, source: source, cost: cost }
    if (current.opportunity == Unlisted) enterThorns(walking) else {
      ...walking, phase: Offer, view: ask(current.view, "opportunityAttack", "Ogre"),
    }
  }

  action begin(shape: Shape, listed: bool): bool = {
    nondet misses = (if (listed) Set(false, true) else Set(false)).oneOf()
    nondet quiet = Set(false, true).oneOf()
    scene' = {
      phase: MoverTurn, shape: shape,
      opportunity: if (not(listed)) Unlisted else if (misses) Missed else Declined,
      selection: if (quiet) Quiet else Core,
      source: "", cost: 0, cold: 0,
      shapeRefused: false, reverseRefused: false, damageRefused: false,
      restored: false, missing: false,
      view: {
        actor: "Mover", question: "acts", owner: "", rollSource: "", rollTarget: "",
        refused: false, moverHp: moverHpAtStart, passengerHp: 12, speed: 30,
        movementSpent: 0, passengerSpent: 0, movements: [],
        calls: [], nativeWrites: 0, unexplainedHp: 0,
        ogreReaction: true, rayReaction: true, rayHeld: true,
      },
    }
  }
  action initSelectedDragged = begin(Dragged, false)
  action initSelectedDraggedListed = begin(Dragged, true)
  action initSelectedCarried = begin(Carried, false)
  action initSelectedTwoAreas = begin(TwoAreas, false)
  action initSelectedTwoAreasListed = begin(TwoAreas, true)
  // Once the Move has begun the host sends the same deployment; none, so that a step
  // may be refused until the host sends it again; or one that names the other
  // implementation and can still find the first.
  action initResent = begin(Covered, false)
  action initResentListed = begin(Covered, true)
  action initWithdrawn = begin(Covered, false)
  action initWithdrawnListed = begin(Covered, true)
  action initReplaced = begin(Covered, false)
  action initReplacedListed = begin(Covered, true)

  action advance(before: Phase, after: Scene): bool = all {
    scene.phase == before,
    scene' = { ...after, restored: false, missing: false },
  }

  action startMove = advance(MoverTurn, {
    ...scene, phase: Path, view: ask(scene.view, "movement", "Mover"),
  })

  // The question stays open and the table is as it was.
  action refuseShape = all {
    scene.shape != Covered, not(scene.shapeRefused),
    advance(Path, { ...scene, shapeRefused: true, view: { ...scene.view, refused: true } }),
  }
  // The table may name the two areas in either order.
  action refuseReversedAreas = all {
    scene.shape == TwoAreas, not(scene.reverseRefused),
    advance(Path, { ...scene, reverseRefused: true, view: { ...scene.view, refused: true } }),
  }
  action walkCovered = all {
    scene.shape == Covered, advance(Path, walk(scene, "Later Druid", thornsCost)),
  }
  // Another lawful Move after the refusal: alone through one area, or on clear
  // ground. The Mover of Step of the Wind cannot leave its passenger behind.
  action walkOneArea = all {
    scene.shapeRefused, scene.shape != Carried,
    advance(Path, walk(scene, "Earlier Druid", thornsCost)),
  }
  action walkClear = all {
    scene.shapeRefused, advance(Path, walk(scene, "", clearCost)),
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

  pure def call(current: Scene, dice: int, dealt: bool): Call = {
    by: implementationName(current.selection), source: current.source, target: "Mover",
    amount: persistentAreaMovementDamageAmount(dice, stepFeet, 5), applied: dealt,
  }
  // The callee turns the damage down. Nothing else may deal it: the dice stay open.
  action refuseDamage = {
    nondet first = 1.to(4).oneOf()
    nondet second = 1.to(4).oneOf()
    all {
      not(scene.damageRefused),
      advance(Spikes, {
        ...scene, damageRefused: true,
        view: {
          ...scene.view, refused: true,
          calls: scene.view.calls.append(call(scene, first + second, false)),
        },
      }),
    }
  }
  action rollSpikes = {
    nondet first = 1.to(4).oneOf()
    nondet second = 1.to(4).oneOf()
    val made = call(scene, first + second, true)
    val damaged = {
      ...scene.view, moverHp: scene.view.moverHp - made.amount,
      movementSpent: scene.cost, calls: scene.view.calls.append(made),
    }
    advance(Spikes,
      if (scene.selection == Core) {
        ...scene, phase: Response, view: ask(damaged, "afterDamage", "Ray wizard"),
      } else finish({ ...scene, view: damaged })
    )
  }

  action ignoreDamage = advance(Response, finish(scene))
  // The Ready Ray from its release to its damage. spells.md:4510: "On a hit, it takes
  // 1d8 Cold damage, and its Speed is reduced by 10 feet".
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
    advance(RayDice, finish({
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
  // A host without the implementation cannot open the save, whatever is left of the
  // Move. The save is unchanged, and the first host still opens it.
  action restoreMissingAt(pause: Phase): bool = all {
    scene.phase == pause, not(scene.missing),
    scene' = { ...scene, missing: true, view: { ...scene.view, refused: true } },
  }
  action restorePath = restoreAt(Path)
  action restoreOffer = restoreAt(Offer)
  action restoreOgreRoll = restoreAt(OgreRoll)
  action restoreSpikes = restoreAt(Spikes)
  action restoreResponse = restoreAt(Response)
  action restoreRayTarget = restoreAt(RayTarget)
  action restoreRayAttack = restoreAt(RayAttack)
  action restoreRayDice = restoreAt(RayDice)
  action restoreMissingPath = restoreMissingAt(Path)
  action restoreMissingOffer = restoreMissingAt(Offer)
  action restoreMissingOgreRoll = restoreMissingAt(OgreRoll)
  action restoreMissingSpikes = restoreMissingAt(Spikes)
  action restoreMissingResponse = restoreMissingAt(Response)
  action restoreMissingRayTarget = restoreMissingAt(RayTarget)
  action restoreMissingRayAttack = restoreMissingAt(RayAttack)
  action restoreMissingRayDice = restoreMissingAt(RayDice)

  action step = any {
    startMove, refuseShape, refuseReversedAreas, walkCovered, walkOneArea, walkClear,
    declineOpportunity, takeOpportunity, missMover, refuseDamage, rollSpikes,
    ignoreDamage, releaseRay, aimRay, hitWithRay, rollCold, endMover, rest,
    restorePath, restoreOffer, restoreOgreRoll, restoreSpikes,
    restoreResponse, restoreRayTarget, restoreRayAttack, restoreRayDice,
    restoreMissingPath, restoreMissingOffer, restoreMissingOgreRoll, restoreMissingSpikes,
    restoreMissingResponse, restoreMissingRayTarget, restoreMissingRayAttack,
    restoreMissingRayDice,
  }

  val applied = scene.view.calls.select(made => made.applied)
  val finished = scene.phase.in(Set(MoveDone, TurnEnded))
  val answered = scene.phase.in(Set(RayTarget, RayAttack, RayDice)) or scene.cold > 0

  val onlyTheCalleeDamages = and {
    scene.view.nativeWrites == 0, scene.view.unexplainedHp == 0,
    applied.length() <= 1,
    scene.view.moverHp
      == moverHpAtStart - scene.cold - applied.foldl(0, (sum, made) => sum + made.amount),
    finished implies applied.length() == (if (scene.source == "") 0 else 1),
  }
  val nothingBeforeTheWalk = scene.phase.in(Set(MoverTurn, Path, Offer, OgreRoll)) implies and {
    scene.view.moverHp == moverHpAtStart, scene.view.movementSpent == 0,
    scene.view.movements == [], scene.view.calls == [],
    scene.view.rayReaction, scene.view.rayHeld,
    scene.view.ogreReaction == (scene.phase != OgreRoll),
  }
  // An uncovered shape is only ever refused; the walk that settles is another one.
  val uncoveredNeverWalks = and {
    (scene.shape != Covered and scene.cost > 0) implies scene.shapeRefused,
    scene.shape == Carried implies scene.source == "",
    scene.view.passengerHp == 12, scene.view.passengerSpent == 0,
    finished implies scene.view.movementSpent == scene.cost,
  }
  val oneResponseToTheDamage = and {
    scene.view.rayReaction == not(answered), scene.view.rayHeld == (scene.cold == 0),
    answered implies (applied.length() == 1 and scene.selection == Core),
  }
  val coverageSafety = and {
    onlyTheCalleeDamages, nothingBeforeTheWalk, uncoveredNeverWalks, oneResponseToTheDamage,
  }
}
