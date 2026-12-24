// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.PERCEPTION.OBSERVER_SIGHT

module battleRuntimeObserverSightDecisionMbt {
  import observerSight.* from "../shared-algebras/proofs/rule-core/observer-sight"

  // RAW anchors:
  // - .references/srd-5.2.1/rules-glossary.md: Blindsight, Truesight,
  //   Darkvision, Tremorsense, Blinded, Invisible, Unconscious.
  // - .references/srd-5.2.1/character-origins.md: Stonecunning.
  // - .references/srd-5.2.1/classes.md#Devil's Sight
  // - .references/srd-5.2.1/spells.md: See Invisibility; Blur, "perceives you
  //   with Blindsight or Truesight".
  // - .references/srd-5.2.1/playing-the-game.md#Vision and Light
  //
  // Each step picks one observer, target and set of table facts, some of which
  // no battle can set up yet (an Ethereal target, Devil's Sight), and records
  // the shared decision's answer to each of its questions.

  type SightAnswers =
    | Init
    | Answers({
        sight: SightDecision,
        sightByBlurBypass: SightDecision,
        lineOfSight: LineOfSightDecision,
        location: LocationDecision,
      })

  type ObserverSightWitnessState = {
    qAnswers: SightAnswers,
  }

  var qState: ObserverSightWitnessState

  action init = qState' = { qAnswers: Init }

  action doDecide = {
    nondet observerCondition = Set("none", "blinded", "unconscious").oneOf()
    nondet targetConcealment = Set("none", "hidden", "invisible", "ethereal").oneOf()
    nondet observerSeesInvisibleAndEthereal = Set(true, false).oneOf()
    nondet blindsightRange = Set(0, 30).oneOf()
    nondet truesightRange = Set(0, 30).oneOf()
    nondet darkvisionRange = Set(0, 60).oneOf()
    nondet darkvisionUnimpededByMagicalDarkness = Set(true, false).oneOf()
    nondet normalSightInTheDarkRange = Set(0, 120).oneOf()
    nondet tremorsenseRange = Set(0, 30).oneOf()
    nondet stoneTremorsenseRange = Set(0, 60).oneOf()
    nondet hasSpatialFacts = Set(true, false).oneOf()
    nondet distanceFeet = Set(5, 30, 35, 65, 125).oneOf()
    nondet totalCover = Set(true, false).oneOf()
    nondet hasSightLine = Set(true, false).oneOf()
    nondet illumination = Set("brightLight", "dimLight", "darkness").oneOf()
    nondet obscuredBy = Set("none", "magicalDarkness", "heavyObscurement").oneOf()
    nondet sharedSurfaceContact = Set(true, false).oneOf()
    nondet observerTouchingStone = Set(true, false).oneOf()
    val facts: ObserverSightFacts = {
      observerBlinded: observerCondition == "blinded",
      observerUnconscious: observerCondition == "unconscious",
      targetHidden: targetConcealment == "hidden",
      targetInvisible: targetConcealment == "invisible",
      targetEthereal: targetConcealment == "ethereal",
      observerSeesInvisibleAndEthereal: observerSeesInvisibleAndEthereal,
      blindsightRange: blindsightRange,
      truesightRange: truesightRange,
      darkvisionRange: darkvisionRange,
      darkvisionUnimpededByMagicalDarkness: darkvisionUnimpededByMagicalDarkness,
      normalSightInTheDarkRange: normalSightInTheDarkRange,
      tremorsenseRange: tremorsenseRange,
      stoneTremorsenseRange: stoneTremorsenseRange,
      hasSpatialFacts: hasSpatialFacts,
      spatial: {
        distanceFeet: distanceFeet,
        totalCover: totalCover,
        hasSightLine: hasSightLine,
        illumination: illumination,
        obscuredBy: obscuredBy,
        sharedSurfaceContact: sharedSurfaceContact,
        observerTouchingStone: observerTouchingStone,
      },
    }
    qState' = {
      qAnswers: Answers({
        sight: observerSight(facts),
        sightByBlurBypass: observerSightBy(facts, Set("blindsight", "truesight")),
        lineOfSight: observerLineOfSight(facts),
        location: observerLocation(facts),
      }),
    }
  }

  action step = any {
    doDecide,
  }
}
