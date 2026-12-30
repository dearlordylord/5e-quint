// One Move through Spike Growth whose damage a selected callee owns.
//
// SRD 5.2.1: playing-the-game.md:693-697,943,953,1100,1255; spells.md:4510,5145;
// rules-glossary.md:725,909,1197,1201-1206; monsters-A-Z.md:12498-12590 (Ogre).
//
// The table supplies the geometry: the Mover stands beside Spike Growth, in the
// Ogre's reach. A listed path leaves that reach on its way into the thorns, so
// the Opportunity Attack comes first (playing-the-game.md:1100: "The attack
// occurs right before it leaves your reach."). The Ray wizard's Ready trigger is
// "the Mover takes damage", and a trigger may be ignored and occur again.
//
// The dice stop short of dropping the Mover: at worst 22 - 8 - 8 - 5 leaves 1 HP.
module battleRuntimeMoveSelectionMbt {
  import actionTurnProcedures.movementCostFeet from "../shared-algebras/proofs/rule-core/action-turn-procedures"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import attackRollDamageDiceCore.* from "../shared-algebras/proofs/rule-core/attack-roll-damage-dice-core"
  import damageComponentAdjustments.* from "../shared-algebras/proofs/rule-core/damage-component-adjustments"
  import battleRuntimePersistentAreaCore.persistentAreaMovementDamageAmount from "./battle-runtime-persistent-area-core"

  // What becomes of the Ogre's Opportunity Attack. A walk fixes this at the start,
  // so that each way is always replayed.
  // - Absent: the path does not leave the Ogre's reach.
  // - Spent: the Ogre used its Reaction before the Move, so the table cannot list it.
  // - Drawn: listed and offered; then a Runner who readied movement leaves the
  //   Ogre's reach, and the Ogre spends its Reaction on the Runner and misses.
  // - Declined, Missed, Hit: listed, offered and answered by the Ogre.
  type Opportunity = Absent | Spent | Drawn | Declined | Missed | Hit

  type Phase =
    | MoverTurn | Path | Offer | OgreRoll | OgreDice | OgreResponse
    | Spike | SpikeResponse | RayTarget | RayRoll | RayDice | MoveDone | TurnEnded

  type Application = { source: str, target: str, amount: int }
  type Movement = { mover: str, cost: int, spendsTurnMovement: bool }

  type View = {
    actor: str, question: str, owner: str,
    hp: int, tempHp: int, speed: int, movementSpent: int,
    movements: List[Movement],
    // The receipt of this Move's own damage. An attack's damage shows in the Hit Points.
    receiptSource: str, receiptAmount: int, receiptLoss: int,
    // Every request the callee received for this Move, and those it applied.
    calleeAsked: Set[Application], calleeApplied: Set[Application],
    // Writes of this Move's damage that did not come through the callee.
    nativeWrites: int,
    ogreReaction: bool,
    rayReaction: bool, rayCanRelease: bool, rayConcentrating: bool, raySlotsSpent: int,
    druidConcentrating: bool, druidSlotsSpent: int,
  }

  type Scene = {
    phase: Phase, opportunity: Opportunity, immune: bool, startingPool: int,
    // Where the Move continues after a released Ray.
    afterRay: Phase,
    restored: bool, listingRefused: bool,
    // The table before the callee's refusal; at most one refusal in a walk.
    refusedFrom: List[View],
    // Proof ledger: what each instance of damage took from the Mover's pool.
    spikeLedger: List[int], otherLedger: List[int],
    spikeResponses: int, responderAtSettlement: bool, rayReleases: int,
    view: View,
  }

  var scene: Scene

  pure val walk = 5
  pure val spikeCost = movementCostFeet({ distanceFeet: walk, extraCostFeet: walk })
  pure val rayAttackBonus = 5
  pure val ogreAttackBonus = 6
  pure val ogreDamageModifier = 4
  pure val hitPointMaximum = 22
  pure val movement = { mover: "Mover", cost: spikeCost, spendsTurnMovement: true }

  pure def armorClass(immune: bool): int = if (immune) 11 else 13

  pure def attackHits(natural: int, bonus: int, immune: bool): bool =
    attackRollOutcomeHits(resolveAttackRoll({
      naturalD20: natural, total: natural + bonus,
      armorClass: armorClass(immune), criticalThreshold: 20,
    }))

  // rules-glossary.md:909: "If you have Immunity to a damage type or a condition,
  // it doesn't affect you in any way."
  pure def spikeDamage(first: int, second: int, immune: bool): int =
    damageAmountAfterTargetAdjustments(
      persistentAreaMovementDamageAmount(first + second, walk, 5),
      PiercingDamage,
      {
        immunities: if (immune) Set(PiercingDamage) else Set(),
        resistances: Set(), vulnerabilities: Set(),
      },
    )

  pure def damageMover(view: View, amount: int): View = {
    val damage = applyResolvedDamageToPositiveHitPoints({
      kind: PlayerCharacter, hitPoints: view.hp, hitPointMaximum: hitPointMaximum,
      temporaryHitPoints: view.tempHp, dead: false, unconscious: false,
    }, amount)
    { ...view, hp: damage.vitals.hitPoints, tempHp: damage.vitals.temporaryHitPoints }
  }

  pure def poolLoss(before: View, after: View): int =
    before.hp + before.tempHp - after.hp - after.tempHp

  pure def ask(view: View, question: str, owner: str): View = {
    ...view, question: question, owner: owner,
    receiptSource: "", receiptAmount: 0, receiptLoss: 0,
  }

  pure def offerRay(before: View, damaged: View, source: str, amount: int): View = {
    ...damaged, question: "afterDamage", owner: "Ray wizard",
    receiptSource: source, receiptAmount: amount,
    receiptLoss: before.hp - damaged.hp,
  }

  // Actual movement in its order: a Runner who drew the attack stepped first, on
  // clear ground and outside its own turn.
  pure def finishMove(view: View, opportunity: Opportunity): View = {
    val runner = {
      mover: "Runner", spendsTurnMovement: false,
      cost: movementCostFeet({ distanceFeet: walk, extraCostFeet: 0 }),
    }
    {
      ...ask(view, "acts", ""),
      movements: if (opportunity == Drawn) [runner, movement] else [movement],
    }
  }

  // The Move's next stop after an interruption.
  pure def continueAt(view: View, phase: Phase, opportunity: Opportunity): View =
    if (phase == Spike) ask(view, "spikeDice", "Move") else finishMove(view, opportunity)

  action begin(opportunity: Opportunity): bool = {
    nondet tempHp = Set(0, 4, 12).oneOf()
    nondet immune = Set(false, true).oneOf()
    scene' = {
      phase: MoverTurn, opportunity: opportunity, immune: immune,
      startingPool: hitPointMaximum + tempHp, afterRay: Spike,
      restored: false, listingRefused: false, refusedFrom: [],
      spikeLedger: [], otherLedger: [], spikeResponses: 0,
      responderAtSettlement: false, rayReleases: 0,
      view: {
        actor: "Mover", question: "acts", owner: "",
        hp: hitPointMaximum, tempHp: tempHp,
        speed: if (immune) 40 else 30, movementSpent: 0, movements: [],
        receiptSource: "", receiptAmount: 0, receiptLoss: 0,
        calleeAsked: Set(), calleeApplied: Set(), nativeWrites: 0,
        ogreReaction: opportunity != Spent,
        rayReaction: true, rayCanRelease: true, rayConcentrating: true, raySlotsSpent: 0,
        druidConcentrating: true, druidSlotsSpent: 1,
      },
    }
  }
  action initAbsent = begin(Absent)
  action initSpent = begin(Spent)
  action initDrawn = begin(Drawn)
  action initDeclined = begin(Declined)
  action initMissed = begin(Missed)
  action initHit = begin(Hit)

  action advance(before: Phase, after: Scene): bool = all {
    scene.phase == before,
    scene' = { ...after, restored: false },
  }

  action startMove = advance(MoverTurn, {
    ...scene, phase: Path, view: ask(scene.view, "movement", "Move"),
  })

  action enterUnlisted = all {
    scene.opportunity == Absent or scene.listingRefused,
    advance(Path, { ...scene, phase: Spike, view: ask(scene.view, "spikeDice", "Move") }),
  }
  // rules-glossary.md:1197: "Once you take a Reaction, you can't take another one
  // until the start of your next turn."
  action listSpentOgre = all {
    scene.opportunity == Spent, not(scene.view.ogreReaction), not(scene.listingRefused),
    advance(Path, { ...scene, listingRefused: true }),
  }
  action enterPastReadyOgre = all {
    scene.opportunity.in(Set(Drawn, Declined, Missed, Hit)), scene.view.ogreReaction,
    advance(Path, {
      ...scene, phase: Offer, view: ask(scene.view, "opportunityAttack", "Ogre"),
    }),
  }

  action declineOpportunity = all {
    scene.opportunity == Declined,
    advance(Offer, { ...scene, phase: Spike, view: ask(scene.view, "spikeDice", "Move") }),
  }
  // The Runner's step out of reach is a second trigger for the same one Reaction, so
  // the first offer closes unanswered.
  action drawOpportunity = all {
    scene.opportunity == Drawn,
    advance(Offer, {
      ...scene, phase: Spike,
      view: { ...ask(scene.view, "spikeDice", "Move"), ogreReaction: false },
    }),
  }
  action takeOpportunity = all {
    scene.opportunity.in(Set(Missed, Hit)),
    advance(Offer, {
      ...scene, phase: OgreRoll,
      view: { ...ask(scene.view, "attackRoll", "Ogre"), ogreReaction: false },
    }),
  }
  action missMover = {
    nondet natural = 2.to(19).filter(n => not(attackHits(n, ogreAttackBonus, scene.immune))).oneOf()
    all {
      scene.opportunity == Missed, not(attackHits(natural, ogreAttackBonus, scene.immune)),
      advance(OgreRoll, {
        ...scene, phase: Spike, view: ask(scene.view, "spikeDice", "Move"),
      }),
    }
  }
  action hitMover = {
    nondet natural = 2.to(19).filter(n => attackHits(n, ogreAttackBonus, scene.immune)).oneOf()
    all {
      scene.opportunity == Hit, attackHits(natural, ogreAttackBonus, scene.immune),
      advance(OgreRoll, {
        ...scene, phase: OgreDice, view: ask(scene.view, "attackDice", "Ogre"),
      }),
    }
  }
  action rollOgreDamage = {
    nondet first = Set(1, 2).oneOf()
    nondet second = Set(1, 2).oneOf()
    val amount = first + second + ogreDamageModifier
    val damaged = damageMover(scene.view, amount)
    advance(OgreDice, {
      ...scene, phase: OgreResponse,
      otherLedger: scene.otherLedger.append(poolLoss(scene.view, damaged)),
      view: ask(damaged, "afterDamage", "Ray wizard"),
    })
  }
  action declineAfterOgre = advance(OgreResponse, {
    ...scene, phase: Spike, view: ask(scene.view, "spikeDice", "Move"),
  })

  pure def release(current: Scene, returnTo: Phase): Scene = {
    ...current, phase: RayTarget, afterRay: returnTo,
    rayReleases: current.rayReleases + 1,
    view: {
      ...ask(current.view, "targetChoice", "Ready Ray"),
      rayCanRelease: false, rayReaction: false,
    },
  }
  action releaseAfterOgre = advance(OgreResponse, release(scene, Spike))

  // The callee refuses the application. The dice stay open, and nothing else moved.
  action refuseSpike = {
    nondet first = 1.to(4).oneOf()
    nondet second = 1.to(4).oneOf()
    val application = {
      source: "Druid", target: "Mover", amount: spikeDamage(first, second, scene.immune),
    }
    all {
      scene.refusedFrom == [],
      advance(Spike, {
        ...scene, refusedFrom: [scene.view],
        view: {
          ...scene.view, calleeAsked: scene.view.calleeAsked.union(Set(application)),
        },
      }),
    }
  }

  // The callee applies the damage. Taking any damage is the Ready trigger, even
  // when Temporary Hit Points absorb it; zero damage is no trigger.
  action settleSpike = {
    nondet first = 1.to(4).oneOf()
    nondet second = 1.to(4).oneOf()
    val amount = spikeDamage(first, second, scene.immune)
    val application = { source: "Druid", target: "Mover", amount: amount }
    val damaged = damageMover(scene.view, amount)
    val settled = {
      ...damaged, movementSpent: damaged.movementSpent + spikeCost,
      calleeAsked: damaged.calleeAsked.union(Set(application)),
      calleeApplied: damaged.calleeApplied.union(Set(application)),
    }
    val responds = amount > 0 and scene.view.rayCanRelease
    advance(Spike, {
      ...scene,
      phase: if (responds) SpikeResponse else MoveDone,
      spikeLedger: scene.spikeLedger.append(poolLoss(scene.view, damaged)),
      spikeResponses: if (responds) scene.spikeResponses + 1 else scene.spikeResponses,
      responderAtSettlement: scene.view.rayCanRelease,
      view:
        if (responds) offerRay(scene.view, settled, "Druid", amount)
        else finishMove(settled, scene.opportunity),
    })
  }
  action declineAfterSpike = advance(SpikeResponse, {
    ...scene, phase: MoveDone, view: finishMove(scene.view, scene.opportunity),
  })
  action releaseAfterSpike = advance(SpikeResponse, release(scene, MoveDone))

  action targetRay = advance(RayTarget, {
    ...scene, phase: RayRoll, view: ask(scene.view, "attackRoll", "Ready Ray"),
  })
  action missRay = {
    nondet natural = 2.to(19).filter(n => not(attackHits(n, rayAttackBonus, scene.immune))).oneOf()
    all {
      not(attackHits(natural, rayAttackBonus, scene.immune)),
      advance(RayRoll, {
        ...scene, phase: scene.afterRay,
        view: { ...continueAt(scene.view, scene.afterRay, scene.opportunity), rayConcentrating: false },
      }),
    }
  }
  action hitRay = {
    nondet natural = 2.to(19).filter(n => attackHits(n, rayAttackBonus, scene.immune)).oneOf()
    all {
      attackHits(natural, rayAttackBonus, scene.immune),
      advance(RayRoll, {
        ...scene, phase: RayDice, view: ask(scene.view, "coldDice", "Ready Ray"),
      }),
    }
  }
  // spells.md:4510: "On a hit, it takes 1d8 Cold damage, and its Speed is reduced
  // by 10 feet until the start of your next turn."
  action rollCold = {
    nondet cold = 1.to(5).oneOf()
    val damaged = damageMover(scene.view, cold)
    advance(RayDice, {
      ...scene, phase: scene.afterRay,
      otherLedger: scene.otherLedger.append(poolLoss(scene.view, damaged)),
      view: {
        ...continueAt(damaged, scene.afterRay, scene.opportunity),
        speed: damaged.speed - 10, rayConcentrating: false,
      },
    })
  }

  action endMover = advance(MoveDone, {
    ...scene, phase: TurnEnded, view: { ...scene.view, actor: "Druid", movements: [] },
  })
  // Pads every walk to one length, so that short branches are replayed too.
  action rest = all { scene.phase == TurnEnded, scene' = scene }

  // Save and restore at a pause: the table and the question are the same after it.
  action restoreAt(pause: Phase): bool = all {
    scene.phase == pause, not(scene.restored),
    scene' = { ...scene, restored: true },
  }
  action restorePath = restoreAt(Path)
  action restoreOpportunity = restoreAt(Offer)
  action restoreOgreRoll = restoreAt(OgreRoll)
  action restoreOgreDice = restoreAt(OgreDice)
  action restoreOgreResponse = restoreAt(OgreResponse)
  action restoreSpike = restoreAt(Spike)
  action restoreSpikeResponse = restoreAt(SpikeResponse)
  action restoreRayTarget = restoreAt(RayTarget)
  action restoreRayRoll = restoreAt(RayRoll)
  action restoreRayDice = restoreAt(RayDice)

  action step = any {
    startMove, enterUnlisted, listSpentOgre, enterPastReadyOgre,
    declineOpportunity, drawOpportunity, takeOpportunity, missMover, hitMover, rollOgreDamage,
    declineAfterOgre, releaseAfterOgre,
    refuseSpike, settleSpike, declineAfterSpike, releaseAfterSpike,
    targetRay, missRay, hitRay, rollCold, endMover, rest,
    restorePath, restoreOpportunity, restoreOgreRoll, restoreOgreDice, restoreOgreResponse,
    restoreSpike, restoreSpikeResponse, restoreRayTarget, restoreRayRoll, restoreRayDice,
  }

  def total(ledger: List[int]): int = ledger.foldl(0, (sum, loss) => sum + loss)
  val settledSpike = scene.view.calleeApplied.size() == 1

  val damageAppliedAtMostOnce = and {
    scene.spikeLedger.length() <= 1,
    scene.view.hp > 0,
    scene.view.hp + scene.view.tempHp
      == scene.startingPool - total(scene.spikeLedger) - total(scene.otherLedger),
  }
  val refusalChangesNothing =
    (scene.phase == Spike and scene.refusedFrom.length() == 1) implies {
      val before = scene.refusedFrom.head()
      and {
        scene.view.hp == before.hp, scene.view.tempHp == before.tempHp,
        scene.view.movementSpent == before.movementSpent, scene.view.movements == [],
        scene.view.ogreReaction == before.ogreReaction,
        scene.view.rayReaction == before.rayReaction,
        scene.view.calleeApplied == Set(),
      }
    }
  val responseOpensExactlyForPositiveDamage =
    settledSpike implies (
      scene.spikeResponses == (
        if (scene.responderAtSettlement and scene.view.calleeApplied.exists(a => a.amount > 0)) 1
        else 0
      )
    )
  val costsPaidOnce = and {
    scene.view.movementSpent == (if (settledSpike) spikeCost else 0),
    scene.rayReleases <= 1,
    scene.view.rayReaction == (scene.rayReleases == 0),
    scene.view.druidSlotsSpent == 1,
    scene.view.raySlotsSpent == 0,
    scene.view.rayCanRelease implies (scene.view.rayReaction and scene.view.rayConcentrating),
    not(scene.view.ogreReaction) iff or {
      scene.opportunity == Spent,
      scene.opportunity.in(Set(Drawn, Missed, Hit)) and not(scene.phase.in(Set(MoverTurn, Path, Offer))),
    },
  }
  val calleeOwnsEveryApplication = and {
    scene.view.nativeWrites == 0,
    scene.view.calleeApplied.subseteq(scene.view.calleeAsked),
    settledSpike iff scene.spikeLedger.length() == 1,
    scene.phase.in(Set(SpikeResponse, MoveDone, TurnEnded)) implies settledSpike,
  }
  val selectionSafety = and {
    damageAppliedAtMostOnce, refusalChangesNothing, responseOpensExactlyForPositiveDamage,
    costsPaidOnce, calleeOwnsEveryApplication,
  }
}
