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
    observerTouchingStone: false,
  }

  pure val plain: ObserverSightFacts = {
    observerBlinded: false,
    observerUnconscious: false,
    targetHidden: false,
    targetInvisible: false,
    targetEthereal: false,
    observerSeesInvisibleAndEthereal: false,
    blindsightRange: 0,
    truesightRange: 0,
    darkvisionRange: 0,
    darkvisionUnimpededByMagicalDarkness: false,
    normalSightInTheDarkRange: 0,
    tremorsenseRange: 0,
    stoneTremorsenseRange: 0,
    hasSpatialFacts: false,
    spatial: near,
  }

  pure def at(facts: ObserverSightFacts, spatial: SightSpatialFacts): ObserverSightFacts =
    { ...facts, hasSpatialFacts: true, spatial: spatial }

  // Without spatial facts, conditions and effects decide as before.
  run test_state_only_sight = all {
    assert(observerSight(plain) == Sees(Set("vision"))),
    assert(observerSight({ ...plain, observerBlinded: true }) == DoesNotSee),
    assert(observerSight({ ...plain, targetInvisible: true }) == DoesNotSee),
    assert(observerSight({ ...plain, targetInvisible: true, observerSeesInvisibleAndEthereal: true }) == Sees(Set("vision"))),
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
      assert(observerSight(at(blind, { ...near, distanceFeet: 30 })) == Sees(Set("blindsight"))),
      assert(observerSight(at(blind, { ...near, distanceFeet: 35 })) == DoesNotSee),
      assert(observerSight(at(blind, { ...near, totalCover: true })) == DoesNotSee),
    }
  }

  // Truesight sees the Invisible within range, but not while Blinded.
  run test_truesight = {
    val invisible = { ...plain, targetInvisible: true, truesightRange: 30 }
    all {
      assert(observerSight(at(invisible, { ...near, distanceFeet: 30 })) == Sees(Set("truesight"))),
      assert(observerSight(at(invisible, { ...near, distanceFeet: 35 })) == DoesNotSee),
      assert(observerSight(at({ ...invisible, observerBlinded: true }, near)) == DoesNotSee),
    }
  }

  // Darkvision against Darkness; magical Darkness needs Truesight.
  run test_darkness = {
    val dark = { ...near, illumination: "darkness" }
    all {
      assert(observerSight(at(plain, dark)) == DoesNotSee),
      assert(observerSight(at({ ...plain, darkvisionRange: 60 }, dark)) == Sees(Set("darkvision"))),
      assert(observerSight(at({ ...plain, darkvisionRange: 60 }, { ...dark, obscuredBy: "magicalDarkness" })) == DoesNotSee),
      assert(observerSight(at({ ...plain, truesightRange: 30 }, { ...dark, obscuredBy: "magicalDarkness" })) == Sees(Set("truesight"))),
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
      assert(observerSight(at({ ...hidden, truesightRange: 30 }, near)) == Sees(Set("truesight"))),
      assert(observerSight(at(hidden, near)) == DoesNotSee),
      assert(observerSight({ ...hidden, truesightRange: 30 }) == NeedsSpatialFacts),
    }
  }

  // The combined cases of issue 1017, section 5, by number.
  pure val fogged: SightSpatialFacts = { ...near, obscuredBy: "heavyObscurement" }
  pure val dark: SightSpatialFacts = { ...near, illumination: "darkness" }
  pure val magicallyDark: SightSpatialFacts = { ...dark, obscuredBy: "magicalDarkness" }

  pure def away(spatial: SightSpatialFacts, distanceFeet: int): SightSpatialFacts =
    { ...spatial, distanceFeet: distanceFeet }

  run test_combined_cases_blinded_observer = {
    val blind = { ...plain, observerBlinded: true }
    val blindsighted = { ...blind, blindsightRange: 30 }
    all {
      // 1: Truesight needs working eyes.
      assert(observerSight(at({ ...blind, truesightRange: 60 }, away(near, 30))) == DoesNotSee),
      // 2 and 3: Blindsight doesn't, and stops only at Total Cover.
      assert(observerSight(at(blindsighted, away(near, 20))) == Sees(Set("blindsight"))),
      assert(observerSight(at(blindsighted, { ...away(near, 20), totalCover: true })) == DoesNotSee),
    }
  }

  run test_combined_cases_darkness_and_fog = {
    val darkvision = { ...plain, darkvisionRange: 60 }
    val truesight = { ...plain, truesightRange: 60 }
    val devilsSight = { ...plain, normalSightInTheDarkRange: 120 }
    all {
      // 4 and 5
      assert(observerSight(at(darkvision, away(dark, 40))) == Sees(Set("darkvision"))),
      assert(observerSight(at(darkvision, away(magicallyDark, 40))) == DoesNotSee),
      // 6: Devil's Sight, to its range and not through fog.
      assert(observerSight(at(devilsSight, away(magicallyDark, 40))) == Sees(Set("normalSightInTheDark"))),
      assert(observerSight(at(devilsSight, away(dark, 120))) == Sees(Set("normalSightInTheDark"))),
      assert(observerSight(at(devilsSight, away(dark, 125))) == DoesNotSee),
      assert(observerSight(at(devilsSight, away(fogged, 40))) == DoesNotSee),
      // 7 and 8
      assert(observerSight(at(truesight, away(fogged, 40))) == DoesNotSee),
      assert(observerSight(at(truesight, away(magicallyDark, 40))) == Sees(Set("truesight"))),
      // 19: fog around the observer is on the line too.
      assert(observerSight(at(plain, fogged)) == DoesNotSee),
      // A Stat Block's Darkvision that magical Darkness doesn't impede.
      assert(observerSight(at({ ...darkvision, darkvisionUnimpededByMagicalDarkness: true },
        away(magicallyDark, 40))) == Sees(Set("darkvision"))),
    }
  }

  run test_combined_cases_concealed_target = {
    val invisible = { ...plain, targetInvisible: true }
    val hidden = { ...plain, targetHidden: true, targetInvisible: true }
    all {
      // 9
      assert(observerSight(at({ ...invisible, truesightRange: 60 }, away(near, 90))) == DoesNotSee),
      // 10: See Invisibility gives no light.
      assert(observerSight(at({ ...invisible, observerSeesInvisibleAndEthereal: true }, dark)) == DoesNotSee),
      // 11: Faerie Fire denies the benefit, and the table reports its light.
      assert(observerSight(at(plain, { ...near, illumination: "dimLight" })) == Sees(Set("vision"))),
      // 12 and 13
      assert(observerSight(at(hidden, away(near, 30))) == DoesNotSee),
      assert(observerSight(at({ ...hidden, truesightRange: 60 }, away(near, 30))) == Sees(Set("truesight"))),
    }
  }

  run test_combined_cases_ethereal_target = {
    val ethereal = { ...plain, targetEthereal: true }
    val spirit = { ...near, distanceFeet: 60, sharedSurfaceContact: true }
    all {
      assert(observerSight(ethereal) == DoesNotSee),
      // 14, 15 and 16
      assert(observerSight(at({ ...ethereal, observerSeesInvisibleAndEthereal: true }, spirit)) == Sees(Set("vision"))),
      assert(observerSight(at({ ...ethereal, truesightRange: 120 }, spirit)) == Sees(Set("truesight"))),
      assert(observerSight(at({ ...ethereal, blindsightRange: 60 }, spirit)) == DoesNotSee),
      assert(observerLocation(at({ ...ethereal, tremorsenseRange: 60 }, spirit)) == NotLocated),
    }
  }

  // 17 and 18: Tremorsense misses a flier, and locates without seeing.
  run test_combined_cases_tremorsense = {
    val sensing = { ...plain, observerBlinded: true, tremorsenseRange: 60 }
    all {
      assert(observerLocation(at(sensing, away(near, 20))) == NotLocated),
      assert(observerLocation(at(sensing, { ...away(near, 20), sharedSurfaceContact: true })) == LocatedByTremorsense),
      assert(observerSight(at(sensing, { ...away(near, 20), sharedSurfaceContact: true })) == DoesNotSee),
    }
  }

  // Stonecunning's Tremorsense needs the observer on or touching stone, beside
  // the surface both share. One that needs no stone isn't held back by it.
  run test_tremorsense_that_needs_stone = {
    val sensing = { ...plain, observerBlinded: true, stoneTremorsenseRange: 60 }
    val onStone = { ...away(near, 60), sharedSurfaceContact: true, observerTouchingStone: true }
    val offStone = { ...onStone, observerTouchingStone: false }
    all {
      assert(observerLocation(at(sensing, onStone)) == LocatedByTremorsense),
      assert(observerLocation(at(sensing, offStone)) == NotLocated),
      assert(observerLocation(at(sensing, { ...onStone, sharedSurfaceContact: false })) == NotLocated),
      assert(observerLocation(at(sensing, { ...onStone, distanceFeet: 65 })) == NotLocated),
      assert(observerLocation(at({ ...sensing, targetEthereal: true }, onStone)) == NotLocated),
      assert(observerLocation(sensing) == LocationNeedsSpatialFacts),
      assert(observerSight(at(sensing, onStone)) == DoesNotSee),
      assert(observerLocation(at({ ...sensing, tremorsenseRange: 60 }, offStone)) == LocatedByTremorsense),
    }
  }

  // 20: every means that succeeds is named, and a rule can ask about some.
  run test_sight_by_chosen_means = {
    val blurBypass = Set("blindsight", "truesight")
    val truesight = { ...plain, truesightRange: 60 }
    all {
      assert(observerSight(at(truesight, away(near, 40))) == Sees(Set("vision", "truesight"))),
      assert(observerSight(at({ ...truesight, blindsightRange: 60 }, away(near, 40))) ==
        Sees(Set("vision", "truesight", "blindsight"))),
      assert(observerSightBy(at(truesight, away(near, 40)), blurBypass) == Sees(Set("truesight"))),
      assert(observerSightBy(at(truesight, away(near, 65)), blurBypass) == DoesNotSee),
      assert(observerSightBy(at(plain, near), blurBypass) == DoesNotSee),
      // Vision needs no facts here, but this question does.
      assert(observerSight(truesight) == Sees(Set("vision"))),
      assert(observerSightBy(truesight, blurBypass) == NeedsSpatialFacts),
    }
  }

  // An Unconscious observer is unaware: no sense tells it anything.
  run test_unconscious_observer = {
    val unaware = {
      ...plain,
      observerUnconscious: true,
      blindsightRange: 60,
      truesightRange: 60,
      tremorsenseRange: 60,
    }
    all {
      assert(observerSight(unaware) == DoesNotSee),
      assert(observerLocation(unaware) == NotLocated),
      assert(observerLocation(at(unaware, { ...near, sharedSurfaceContact: true })) == NotLocated),
    }
  }

  // Line of sight: Darkness and fog break it as they do for these eyes, but
  // Blinded, Invisible and the other plane don't.
  run test_line_of_sight = all {
    assert(observerLineOfSight(plain) == LineOfSightNeedsSpatialFacts),
    assert(observerLineOfSight(at(plain, near)) == WithinLineOfSight),
    assert(observerLineOfSight(at({ ...plain, observerBlinded: true, targetInvisible: true }, near)) == WithinLineOfSight),
    assert(observerLineOfSight(at(plain, { ...near, hasSightLine: false })) == OutOfLineOfSight),
    assert(observerLineOfSight(at(plain, { ...near, totalCover: true })) == WithinLineOfSight),
    assert(observerLineOfSight(at(plain, dark)) == OutOfLineOfSight),
    assert(observerLineOfSight(at({ ...plain, darkvisionRange: 60 }, dark)) == WithinLineOfSight),
    assert(observerLineOfSight(at({ ...plain, darkvisionRange: 60 }, magicallyDark)) == OutOfLineOfSight),
    assert(observerLineOfSight(at({ ...plain, normalSightInTheDarkRange: 120 }, magicallyDark)) == WithinLineOfSight),
    assert(observerLineOfSight(at({ ...plain, truesightRange: 60 }, magicallyDark)) == WithinLineOfSight),
    assert(observerLineOfSight(at({ ...plain, truesightRange: 60 }, fogged)) == OutOfLineOfSight),
    // Blindsight sees without line of sight.
    assert(observerSight(at({ ...plain, blindsightRange: 60 }, fogged)) == Sees(Set("blindsight"))),
    assert(observerLineOfSight(at({ ...plain, blindsightRange: 60 }, fogged)) == OutOfLineOfSight),
  }

  // The laws below hold over every combination of these facts.
  pure val spatials: Set[SightSpatialFacts] =
    tuples(
      Set(5, 45),
      Set(false, true),
      Set(false, true),
      Set("brightLight", "dimLight", "darkness"),
      Set("none", "magicalDarkness", "heavyObscurement"),
    ).map(((distanceFeet, totalCover, hasSightLine, illumination, obscuredBy)) => {
      distanceFeet: distanceFeet,
      totalCover: totalCover,
      hasSightLine: hasSightLine,
      illumination: illumination,
      obscuredBy: obscuredBy,
      sharedSurfaceContact: true,
      observerTouchingStone: true,
    })

  pure val observers: Set[ObserverSightFacts] =
    tuples(
      Set("aware", "blinded", "unconscious"),
      Set("plain", "invisible", "ethereal"),
      Set(false, true),
      Set(
        "none",
        "blindsight",
        "truesight",
        "darkvision",
        "normalSightInTheDark",
        "tremorsense",
        "stoneTremorsense",
      ),
    ).map(((condition, target, seesInvisibleAndEthereal, sense)) => {
      ...plain,
      observerBlinded: condition == "blinded",
      observerUnconscious: condition == "unconscious",
      targetInvisible: target == "invisible",
      targetEthereal: target == "ethereal",
      observerSeesInvisibleAndEthereal: seesInvisibleAndEthereal,
      blindsightRange: if (sense == "blindsight") 30 else 0,
      truesightRange: if (sense == "truesight") 30 else 0,
      darkvisionRange: if (sense == "darkvision") 30 else 0,
      normalSightInTheDarkRange: if (sense == "normalSightInTheDark") 30 else 0,
      tremorsenseRange: if (sense == "tremorsense") 30 else 0,
      stoneTremorsenseRange: if (sense == "stoneTremorsense") 30 else 0,
    })

  // Seeing with the eyes needs line of sight.
  run test_eyesight_implies_line_of_sight =
    assert(observers.forall(o => spatials.forall(spatial => {
      val facts = at(o, spatial)
      val byEyes = observerSightBy(facts, SIGHT_MEANS.exclude(Set("blindsight")))
      byEyes == DoesNotSee or observerLineOfSight(facts) == WithinLineOfSight
    })))

  // Without facts, "doesn't see" is final: no geometry could change it. With
  // facts, nothing stays undecided.
  run test_missing_facts_are_unknown_not_false =
    assert(observers.forall(o => spatials.forall(spatial => {
      val facts = at(o, spatial)
      and {
        observerSight(o) != DoesNotSee or observerSight(facts) == DoesNotSee,
        observerLocation(o) != NotLocated or observerLocation(facts) == NotLocated,
        observerSight(facts) != NeedsSpatialFacts,
        observerLocation(facts) != LocationNeedsSpatialFacts,
        observerLineOfSight(facts) != LineOfSightNeedsSpatialFacts,
      }
    })))
}
