// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.PERCEPTION.OBSERVER_SIGHT

// One observer-to-target sight decision: the observer's conditions, effects
// and senses, and the table's spatial facts when it gives them. It answers
// three questions, and each rule asks the one its text names:
//   - observerSight, observerSightBy: does the observer see the target, and
//     by which means (Blur asks about Blindsight and Truesight only);
//   - observerLineOfSight: is the target within the observer's line of sight;
//   - observerLocation: can the observer place the target.
//
// RAW anchors (SRD 5.2.1):
//   - rules-glossary.md, "Blindsight": "you can see within a specific range
//     without relying on physical sight"; Blinded, Darkness or Invisible
//     doesn't stop it, Total Cover does.
//   - rules-glossary.md, "Truesight": see in normal and magical Darkness, see
//     Invisible creatures and into the Ethereal Plane within range. It works
//     through the eyes, so Blinded still stops it.
//   - rules-glossary.md, "Darkvision": within range, Dim Light counts as
//     Bright Light and Darkness as Dim Light.
//   - classes.md, "Devil's Sight": "You can see normally in Dim Light and
//     Darkness—both magical and nonmagical—within 120 feet of yourself."
//   - spells.md, "See Invisibility": see Invisible creatures "as if they were
//     visible" and "into the Ethereal Plane".
//   - spells.md, "Blur": immune "if it perceives you with Blindsight or
//     Truesight".
//   - rules-glossary.md, "Tremorsense": pinpoints creatures touching the same
//     surface within range; it "can't detect creatures or objects in the air,
//     and it doesn't count as a form of sight".
//   - character-origins.md, "Stonecunning": "You must be on a stone surface or
//     touching a stone surface to use this Tremorsense."
//   - rules-glossary.md, "Unconscious": "You're unaware of your surroundings".
//   - playing-the-game.md, "Vision and Light": a Heavily Obscured area "is
//     opaque".
module observerSight {
  // The table's spatial facts.
  //   - illumination is the light at the target after every light source,
  //     before Darkvision. Nonmagical Darkness counts only there: a lit target
  //     is seen across a dark room.
  //   - obscuredBy is the worst obscurement anywhere on the line, both ends
  //     included: "none", "magicalDarkness" or "heavyObscurement" (fog,
  //     foliage), in that order.
  //   - hasSightLine is false when anything solid or opaque is in the way.
  //     Total Cover behind a transparent barrier leaves it true.
  type SightSpatialFacts = {
    distanceFeet: int,
    totalCover: bool,
    hasSightLine: bool,
    illumination: str,
    obscuredBy: str,
    sharedSurfaceContact: bool,
    observerTouchingStone: bool,
  }

  // A range of 0 means the observer lacks that sense. stoneTremorsenseRange is
  // that of a Tremorsense that works only on stone (Stonecunning).
  type ObserverSightFacts = {
    observerBlinded: bool,
    observerUnconscious: bool,
    targetHidden: bool,
    targetInvisible: bool,
    targetEthereal: bool,
    observerSeesInvisibleAndEthereal: bool,
    blindsightRange: int,
    truesightRange: int,
    darkvisionRange: int,
    darkvisionUnimpededByMagicalDarkness: bool,
    normalSightInTheDarkRange: int,
    tremorsenseRange: int,
    stoneTremorsenseRange: int,
    hasSpatialFacts: bool,
    spatial: SightSpatialFacts,
  }

  // Whether one means of sight works. A fact the table hasn't given is
  // unknown, not false.
  type MeansVerdict =
    | Succeeds
    | Fails
    | Undecided

  // Sees carries every means that succeeds.
  type SightDecision =
    | Sees(Set[str])
    | DoesNotSee
    | NeedsSpatialFacts

  type LineOfSightDecision =
    | WithinLineOfSight
    | OutOfLineOfSight
    | LineOfSightNeedsSpatialFacts

  type LocationDecision =
    | LocatedBySight(Set[str])
    | LocatedByTremorsense
    | NotLocated
    | LocationNeedsSpatialFacts

  // "darkvision" and "normalSightInTheDark" are named only where the target
  // is in Darkness, since elsewhere they add nothing to "vision".
  pure val SIGHT_MEANS: Set[str] =
    Set("vision", "darkvision", "normalSightInTheDark", "truesight", "blindsight")

  pure def within(senseRange: int, distanceFeet: int): bool =
    senseRange > 0 and distanceFeet <= senseRange

  pure def eyesWork(facts: ObserverSightFacts): bool =
    not(facts.observerBlinded) and not(facts.observerUnconscious)

  // Truesight and Blindsight have their own answer to concealment.
  pure def concealed(facts: ObserverSightFacts): bool =
    (facts.targetInvisible or facts.targetHidden or facts.targetEthereal) and
      not(facts.observerSeesInvisibleAndEthereal)

  // Nothing solid, opaque or foggy between the observer's eyes and the target.
  pure def eyesightLineOpen(spatial: SightSpatialFacts): bool =
    spatial.hasSightLine and spatial.obscuredBy != "heavyObscurement"

  pure def inDarkness(spatial: SightSpatialFacts): bool =
    spatial.illumination == "darkness" or spatial.obscuredBy == "magicalDarkness"

  pure def darkvisionPierces(facts: ObserverSightFacts): bool =
    within(facts.darkvisionRange, facts.spatial.distanceFeet) and
      (facts.spatial.obscuredBy != "magicalDarkness" or facts.darkvisionUnimpededByMagicalDarkness)

  pure def normalSightInTheDarkPierces(facts: ObserverSightFacts): bool =
    within(facts.normalSightInTheDarkRange, facts.spatial.distanceFeet)

  pure def truesightInRange(facts: ObserverSightFacts): bool =
    within(facts.truesightRange, facts.spatial.distanceFeet)

  pure def verdict(succeeds: bool): MeansVerdict =
    if (succeeds) Succeeds else Fails

  // With no spatial facts ordinary vision assumes an open line in good light.
  pure def visionVerdict(facts: ObserverSightFacts): MeansVerdict =
    if (not(eyesWork(facts)) or concealed(facts)) Fails
    else if (not(facts.hasSpatialFacts)) Succeeds
    else verdict(eyesightLineOpen(facts.spatial) and not(inDarkness(facts.spatial)))

  // Vision helped through Darkness by a sense that reaches the target.
  pure def visionInDarknessVerdict(
    facts: ObserverSightFacts,
    senseRange: int,
    pierces: bool,
  ): MeansVerdict =
    if (not(eyesWork(facts)) or concealed(facts) or senseRange <= 0) Fails
    else if (not(facts.hasSpatialFacts)) Undecided
    else verdict(eyesightLineOpen(facts.spatial) and inDarkness(facts.spatial) and pierces)

  pure def truesightVerdict(facts: ObserverSightFacts): MeansVerdict =
    if (not(eyesWork(facts)) or facts.truesightRange <= 0) Fails
    else if (not(facts.hasSpatialFacts)) Undecided
    else verdict(eyesightLineOpen(facts.spatial) and truesightInRange(facts))

  pure def blindsightVerdict(facts: ObserverSightFacts): MeansVerdict =
    if (facts.observerUnconscious or facts.targetEthereal or facts.blindsightRange <= 0) Fails
    else if (not(facts.hasSpatialFacts)) Undecided
    else verdict(not(facts.spatial.totalCover) and
      within(facts.blindsightRange, facts.spatial.distanceFeet))

  pure def meansVerdict(facts: ObserverSightFacts, means: str): MeansVerdict =
    if (means == "vision") visionVerdict(facts)
    else if (means == "darkvision")
      visionInDarknessVerdict(facts, facts.darkvisionRange, darkvisionPierces(facts))
    else if (means == "normalSightInTheDark")
      visionInDarknessVerdict(
        facts,
        facts.normalSightInTheDarkRange,
        normalSightInTheDarkPierces(facts),
      )
    else if (means == "truesight") truesightVerdict(facts)
    else blindsightVerdict(facts)

  // Whether the observer sees the target by at least one of the given means.
  pure def observerSightBy(facts: ObserverSightFacts, means: Set[str]): SightDecision = {
    val succeeding = means.filter(m => meansVerdict(facts, m) == Succeeds)
    if (succeeding != Set()) Sees(succeeding)
    else if (means.exists(m => meansVerdict(facts, m) == Undecided)) NeedsSpatialFacts
    else DoesNotSee
  }

  pure def observerSight(facts: ObserverSightFacts): SightDecision =
    observerSightBy(facts, SIGHT_MEANS)

  // The observer's line of sight: an open line with no Darkness its senses
  // can't see through. Neither Blinded nor an Invisible target breaks it.
  // Blindsight doesn't rely on it and can see without it.
  pure def observerLineOfSight(facts: ObserverSightFacts): LineOfSightDecision =
    if (not(facts.hasSpatialFacts)) LineOfSightNeedsSpatialFacts
    else if (
      eyesightLineOpen(facts.spatial) and
        (not(inDarkness(facts.spatial)) or
          darkvisionPierces(facts) or
          normalSightInTheDarkPierces(facts) or
          truesightInRange(facts))
    ) WithinLineOfSight
    else OutOfLineOfSight

  pure def hasTremorsense(facts: ObserverSightFacts): bool =
    facts.tremorsenseRange > 0 or facts.stoneTremorsenseRange > 0

  pure def tremorsenseInRange(facts: ObserverSightFacts): bool =
    within(facts.tremorsenseRange, facts.spatial.distanceFeet) or
      (facts.spatial.observerTouchingStone and
        within(facts.stoneTremorsenseRange, facts.spatial.distanceFeet))

  pure def tremorsenseVerdict(facts: ObserverSightFacts): MeansVerdict =
    if (facts.observerUnconscious or facts.targetEthereal or not(hasTremorsense(facts))) Fails
    else if (not(facts.hasSpatialFacts)) Undecided
    else verdict(facts.spatial.sharedSurfaceContact and tremorsenseInRange(facts))

  pure def observerLocation(facts: ObserverSightFacts): LocationDecision =
    match observerSight(facts) {
      | Sees(means) => LocatedBySight(means)
      | DoesNotSee =>
        match tremorsenseVerdict(facts) {
          | Succeeds => LocatedByTremorsense
          | Fails => NotLocated
          | Undecided => LocationNeedsSpatialFacts
        }
      // Sight is undecided only without spatial facts, and then Tremorsense
      // can't place the target either.
      | NeedsSpatialFacts => LocationNeedsSpatialFacts
    }

  // What the table said of the attack on the observer: nothing, or that it
  // can't see its attacker, with or without the attacker's cover from it.
  type AttackWord =
    | NothingSaid
    | AttackerUnseen({ coverStated: bool })

  // Whether an attacked creature sees its attacker, for a rule about "an
  // attacker that you can see". The table's word stands for the attack's hit
  // and damage. Blindsight alone sees past it, and only past a stated cover.
  // `facts.spatial` is the attack's own place. Without the word, the attack
  // says nothing of light or line, so the decision has no spatial facts.
  pure def attackedCreatureSight(facts: ObserverSightFacts, word: AttackWord): SightDecision =
    match word {
      | NothingSaid => observerSight({ ...facts, hasSpatialFacts: false })
      | AttackerUnseen(said) =>
        if (said.coverStated) observerSightBy({ ...facts, hasSpatialFacts: true }, Set("blindsight"))
        else DoesNotSee
    }
}
