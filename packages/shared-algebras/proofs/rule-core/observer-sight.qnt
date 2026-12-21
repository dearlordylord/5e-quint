// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.PERCEPTION.OBSERVER_SIGHT

// One observer-to-target sight decision: the observer's conditions, effects
// and senses, and the table's spatial facts when it gives them.
//
// RAW anchors (SRD 5.2.1):
//   - rules-glossary.md, "Blindsight": "you can see anything within a
//     specific range of you without relying on physical sight"; Blinded or
//     Invisible doesn't stop it, Total Cover does.
//   - rules-glossary.md, "Truesight": see in normal and magical Darkness and
//     see Invisible creatures within range. It works through the eyes, so
//     Blinded still stops it.
//   - rules-glossary.md, "Darkvision": within range, Dim Light counts as
//     Bright Light and Darkness as Dim Light.
//   - rules-glossary.md, "Tremorsense": pinpoints creatures touching the same
//     surface within range; "Tremorsense can't be used to detect flying or
//     incorporeal creatures", and it isn't sight.
//   - rules-glossary.md, "Heavily Obscured": you can't see into it.
module observerSight {
  // The table's spatial facts. Light is at the target, before Darkvision;
  // obscuredBy is "none", "magicalDarkness" or "heavyObscurement".
  type SightSpatialFacts = {
    distanceFeet: int,
    totalCover: bool,
    hasSightLine: bool,
    illumination: str,
    obscuredBy: str,
    sharedSurfaceContact: bool,
  }

  // A range of 0 means the observer lacks that sense.
  type ObserverSightFacts = {
    observerBlinded: bool,
    targetHidden: bool,
    targetInvisible: bool,
    observerSeesInvisible: bool,
    blindsightRange: int,
    truesightRange: int,
    darkvisionRange: int,
    darkvisionUnimpededByMagicalDarkness: bool,
    tremorsenseRange: int,
    hasSpatialFacts: bool,
    spatial: SightSpatialFacts,
  }

  type SightDecision =
    | Sees(str)
    | DoesNotSee
    | NeedsSpatialFacts

  type LocationDecision =
    | LocatedBySight(str)
    | LocatedByTremorsense
    | NotLocated
    | LocationNeedsSpatialFacts

  pure def within(senseRange: int, distanceFeet: int): bool =
    senseRange > 0 and distanceFeet <= senseRange

  // Darkvision raises the light one step within its range.
  pure def lightForObserver(facts: ObserverSightFacts): str =
    if (not(within(facts.darkvisionRange, facts.spatial.distanceFeet))) facts.spatial.illumination
    else if (facts.spatial.illumination == "darkness") "dimLight"
    else "brightLight"

  pure def truesightReaches(facts: ObserverSightFacts): bool =
    not(facts.observerBlinded) and within(facts.truesightRange, facts.spatial.distanceFeet)

  // What light and obscurement leave of eyesight, once the target is in view.
  pure def eyesightThroughLight(facts: ObserverSightFacts): SightDecision = {
    val spatial = facts.spatial
    val unimpeded =
      facts.darkvisionUnimpededByMagicalDarkness and
        within(facts.darkvisionRange, spatial.distanceFeet)
    val dark =
      (spatial.obscuredBy == "magicalDarkness" and not(unimpeded)) or
        lightForObserver(facts) == "darkness"
    if (not(spatial.hasSightLine) or spatial.obscuredBy == "heavyObscurement") DoesNotSee
    else if (not(dark))
      Sees(if (spatial.illumination == "darkness") "darkvision" else "vision")
    else if (truesightReaches(facts)) Sees("truesight")
    else DoesNotSee
  }

  pure def eyesight(facts: ObserverSightFacts): SightDecision = {
    val invisibleUnseen = (facts.targetInvisible or facts.targetHidden) and not(facts.observerSeesInvisible)
    if (facts.observerBlinded) DoesNotSee
    else if (not(facts.hasSpatialFacts))
      if (not(invisibleUnseen)) Sees("vision")
      else if (facts.truesightRange > 0) NeedsSpatialFacts
      else DoesNotSee
    else if (invisibleUnseen and not(truesightReaches(facts))) DoesNotSee
    else match eyesightThroughLight(facts) {
      | Sees(means) => Sees(if (invisibleUnseen) "truesight" else means)
      | DoesNotSee => DoesNotSee
      | NeedsSpatialFacts => NeedsSpatialFacts
    }
  }

  pure def blindsight(facts: ObserverSightFacts): SightDecision =
    if (facts.blindsightRange <= 0) DoesNotSee
    else if (not(facts.hasSpatialFacts)) NeedsSpatialFacts
    else if (not(facts.spatial.totalCover) and
      within(facts.blindsightRange, facts.spatial.distanceFeet)) Sees("blindsight")
    else DoesNotSee

  pure def isSighting(decision: SightDecision): bool = match decision {
    | Sees(_) => true
    | DoesNotSee => false
    | NeedsSpatialFacts => false
  }

  pure def needsFacts(decision: SightDecision): bool = match decision {
    | Sees(_) => false
    | DoesNotSee => false
    | NeedsSpatialFacts => true
  }

  pure def observerSight(facts: ObserverSightFacts): SightDecision = {
    val eyes = eyesight(facts)
    val withoutEyes = blindsight(facts)
    if (isSighting(eyes)) eyes
    else if (isSighting(withoutEyes)) withoutEyes
    else if (needsFacts(eyes) or needsFacts(withoutEyes)) NeedsSpatialFacts
    else DoesNotSee
  }

  pure def observerLocation(facts: ObserverSightFacts): LocationDecision = {
    val sight = observerSight(facts)
    val tremorsense =
      if (facts.tremorsenseRange <= 0) NotLocated
      else if (not(facts.hasSpatialFacts)) LocationNeedsSpatialFacts
      else if (facts.spatial.sharedSurfaceContact and
        within(facts.tremorsenseRange, facts.spatial.distanceFeet)) LocatedByTremorsense
      else NotLocated
    match sight {
      | Sees(means) => LocatedBySight(means)
      | DoesNotSee => tremorsense
      | NeedsSpatialFacts =>
        if (tremorsense == LocatedByTremorsense) LocatedByTremorsense
        else LocationNeedsSpatialFacts
    }
  }
}
