// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.PERCEPTION.OBSERVER_SIGHT

module battleRuntimeSpellTargetSightMbt {
  import observerSight.* from "../shared-algebras/proofs/rule-core/observer-sight"

  // RAW anchors:
  // - .references/srd-5.2.1/spells.md#Magic Missile: each dart strikes "a
  //   creature of your choice that you can see within range", 120 feet.
  // - .references/srd-5.2.1/rules-glossary.md#Invisible [Condition]: no effect
  //   "that requires its target to be seen unless the effect's creator can
  //   somehow see you".
  // - .references/srd-5.2.1/rules-glossary.md: Blinded, Blindsight, Truesight,
  //   Darkvision, Heavily Obscured.
  // - .references/srd-5.2.1/rules-glossary.md#Cover: Total Cover "can't be
  //   targeted directly".
  //
  // Each step gives a caster and a target their conditions and senses, lets the
  // battle offer Magic Missile, and names the target with the table's facts.
  // The offer leaves out a creature that no place of the table could show; an
  // answer is taken exactly when the caster sees the target, in range and not
  // behind Total Cover.

  type TargetOffer =
    | NotOffered
    | OfferedFactsRequired
    | OfferedFactsOptional

  type TargetAnswer =
    | NotAsked
    | Accepted
    | AsksForFacts
    | NotSeen
    | OutOfReach

  type SpellTargetSightOutcome =
    | Init
    | Chosen({ offer: TargetOffer, answer: TargetAnswer })

  type SpellTargetSightWitnessState = {
    qOutcome: SpellTargetSightOutcome,
  }

  var qState: SpellTargetSightWitnessState

  pure val RANGE_FEET = 120

  pure def offerOf(facts: ObserverSightFacts): TargetOffer =
    match observerSight(facts.with("hasSpatialFacts", false)) {
      | Sees(_) => OfferedFactsOptional
      | DoesNotSee => NotOffered
      | NeedsSpatialFacts => OfferedFactsRequired
    }

  pure def reachable(spatial: SightSpatialFacts): bool =
    spatial.distanceFeet <= RANGE_FEET and not(spatial.totalCover)

  pure def answerOf(facts: ObserverSightFacts): TargetAnswer =
    if (offerOf(facts) == NotOffered) NotAsked
    else if (facts.hasSpatialFacts and not(reachable(facts.spatial))) OutOfReach
    else match observerSight(facts) {
      | Sees(_) => Accepted
      | DoesNotSee => NotSeen
      | NeedsSpatialFacts => AsksForFacts
    }

  action init = qState' = { qOutcome: Init }

  action doChooseTarget = {
    nondet casterBlinded = Set(true, false).oneOf()
    nondet targetInvisible = Set(true, false).oneOf()
    nondet casterSeesInvisible = Set(true, false).oneOf()
    nondet targetInvisibilityDenied = Set(true, false).oneOf()
    nondet blindsightRange = Set(0, 30).oneOf()
    nondet truesightRange = Set(0, 30).oneOf()
    nondet darkvisionRange = Set(0, 60).oneOf()
    nondet hasSpatialFacts = Set(true, false).oneOf()
    nondet distanceFeet = Set(5, 30, 35, 65, 125).oneOf()
    nondet totalCover = Set(true, false).oneOf()
    // What lies between the two, or the light at the target: one at a time, so
    // that short random traces reach a plain view at each distance too. The
    // combinations belong to battle-runtime-observer-sight-decision.mbt.qnt.
    nondet view = Set("plain", "wall", "dimLight", "darkness", "magicalDarkness", "heavyObscurement").oneOf()
    val facts: ObserverSightFacts = {
      observerBlinded: casterBlinded,
      observerUnconscious: false,
      targetHidden: false,
      targetInvisible: targetInvisible and not(targetInvisibilityDenied),
      targetEthereal: false,
      observerSeesInvisibleAndEthereal: casterSeesInvisible,
      blindsightRange: blindsightRange,
      truesightRange: truesightRange,
      darkvisionRange: darkvisionRange,
      darkvisionUnimpededByMagicalDarkness: false,
      normalSightInTheDarkRange: 0,
      tremorsenseRange: 0,
      stoneTremorsenseRange: 0,
      hasSpatialFacts: hasSpatialFacts,
      spatial: {
        distanceFeet: distanceFeet,
        totalCover: totalCover,
        hasSightLine: view != "wall",
        illumination: if (view == "dimLight" or view == "darkness") view else "brightLight",
        obscuredBy: if (view == "magicalDarkness" or view == "heavyObscurement") view else "none",
        sharedSurfaceContact: false,
        observerTouchingStone: false,
      },
    }
    qState' = { qOutcome: Chosen({ offer: offerOf(facts), answer: answerOf(facts) }) }
  }

  action step = any {
    doChooseTarget,
  }
}
