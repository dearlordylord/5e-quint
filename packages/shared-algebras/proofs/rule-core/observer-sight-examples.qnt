// -*- mode: Bluespec; -*-

module observerSightExamples {
  import observerSight.* from "./observer-sight"

  pure val near: SightSpatialFacts = {
    distanceFeet: 5,
    totalCover: false,
    hasSightLine: true,
    illumination: "brightLight",
    obscuredBy: "none",
    sharedSurfaceContact: false,
  }

  pure val plain: ObserverSightFacts = {
    observerBlinded: false,
    targetHidden: false,
    targetInvisible: false,
    observerSeesInvisible: false,
    blindsightRange: 0,
    truesightRange: 0,
    darkvisionRange: 0,
    darkvisionUnimpededByMagicalDarkness: false,
    tremorsenseRange: 0,
    hasSpatialFacts: false,
    spatial: near,
  }

  pure def at(facts: ObserverSightFacts, spatial: SightSpatialFacts): ObserverSightFacts =
    { ...facts, hasSpatialFacts: true, spatial: spatial }

  // Without spatial facts, conditions and effects decide as before.
  run test_state_only_sight = all {
    assert(observerSight(plain) == Sees("vision")),
    assert(observerSight({ ...plain, observerBlinded: true }) == DoesNotSee),
    assert(observerSight({ ...plain, targetInvisible: true }) == DoesNotSee),
    assert(observerSight({ ...plain, targetInvisible: true, observerSeesInvisible: true }) == Sees("vision")),
  }

  // A special sense never turns missing geometry into a sighting.
  run test_missing_geometry_is_never_a_sighting = all {
    assert(observerSight({ ...plain, observerBlinded: true, blindsightRange: 30 }) == NeedsSpatialFacts),
    assert(observerSight({ ...plain, targetInvisible: true, truesightRange: 30 }) == NeedsSpatialFacts),
    assert(observerSight({ ...plain, observerBlinded: true, truesightRange: 30 }) == DoesNotSee),
  }

  // Blindsight: while Blinded, against Invisibility, up to its range, not
  // through Total Cover.
  run test_blindsight = {
    val blind = { ...plain, observerBlinded: true, targetInvisible: true, blindsightRange: 30 }
    all {
      assert(observerSight(at(blind, { ...near, distanceFeet: 30 })) == Sees("blindsight")),
      assert(observerSight(at(blind, { ...near, distanceFeet: 35 })) == DoesNotSee),
      assert(observerSight(at(blind, { ...near, totalCover: true })) == DoesNotSee),
    }
  }

  // Truesight sees the Invisible within range, but not while Blinded.
  run test_truesight = {
    val invisible = { ...plain, targetInvisible: true, truesightRange: 30 }
    all {
      assert(observerSight(at(invisible, { ...near, distanceFeet: 30 })) == Sees("truesight")),
      assert(observerSight(at(invisible, { ...near, distanceFeet: 35 })) == DoesNotSee),
      assert(observerSight(at({ ...invisible, observerBlinded: true }, near)) == DoesNotSee),
    }
  }

  // Darkvision against Darkness; magical Darkness needs Truesight.
  run test_darkness = {
    val dark = { ...near, illumination: "darkness" }
    all {
      assert(observerSight(at(plain, dark)) == DoesNotSee),
      assert(observerSight(at({ ...plain, darkvisionRange: 60 }, dark)) == Sees("darkvision")),
      assert(observerSight(at({ ...plain, darkvisionRange: 60 }, { ...dark, obscuredBy: "magicalDarkness" })) == DoesNotSee),
      assert(observerSight(at({ ...plain, truesightRange: 30 }, { ...dark, obscuredBy: "magicalDarkness" })) == Sees("truesight")),
      assert(observerSight(at({ ...plain, truesightRange: 30 }, { ...dark, obscuredBy: "heavyObscurement" })) == DoesNotSee),
    }
  }

  // Tremorsense locates but never sees.
  run test_tremorsense_is_not_sight = {
    val blind = { ...plain, observerBlinded: true, tremorsenseRange: 30 }
    val touching = { ...near, sharedSurfaceContact: true }
    all {
      assert(observerSight(at(blind, touching)) == DoesNotSee),
      assert(observerLocation(at(blind, touching)) == LocatedByTremorsense),
      assert(observerLocation(at(blind, near)) == NotLocated),
      assert(observerLocation(blind) == LocationNeedsSpatialFacts),
    }
  }
  run test_hidden_is_observer_specific = {
    val hidden = { ...plain, targetHidden: true, targetInvisible: true }
    all {
      assert(observerSight(at({ ...hidden, truesightRange: 30 }, near)) == Sees("truesight")),
      assert(observerSight(at(hidden, near)) == DoesNotSee),
      assert(observerSight({ ...hidden, truesightRange: 30 }) == NeedsSpatialFacts),
    }
  }

}
