// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.PERCEPTION.OBSERVER_SIGHT

module battleRuntimeCasterSightMbt {
  import observerSight.* from "../shared-algebras/proofs/rule-core/observer-sight"

  // RAW anchors:
  // - .references/srd-5.2.1/spells.md#Conjure Woodland Beings: a creature
  //   "you can see" in the Emanation makes the Wisdom save.
  // - .references/srd-5.2.1/rules-glossary.md: Blindsight, Truesight,
  //   Darkvision, Tremorsense, Blinded, Invisible, Heavily Obscured.
  // - .references/srd-5.2.1/classes.md: Devil's Sight.
  //
  // Each step casts Conjure Woodland Beings afresh with one combination of
  // the caster's senses and conditions, the target's Invisibility, See
  // Invisibility, Faerie Fire and the table's spatial facts, then triggers the
  // target's save. The runtime offers the save exactly when the shared sight
  // decision says the caster sees the target.

  type CasterSightOutcome =
    | Init
    | SaveOffered
    | NotSeen
    | NeedsCasterSightFacts
    | TremorsenseOnly

  type CasterSightWitnessState = {
    qOutcome: CasterSightOutcome,
  }

  var qState: CasterSightWitnessState

  // Without spatial facts the gate asks for them only when they could let
  // the caster see the target; Tremorsense alone never would.
  pure def triggerOutcome(facts: ObserverSightFacts): CasterSightOutcome =
    if (facts.hasSpatialFacts and (facts.spatial.distanceFeet > 10 or facts.spatial.totalCover)) NotSeen
    else if (not(facts.hasSpatialFacts))
      match observerSight(facts) {
        | Sees(_) => SaveOffered
        | DoesNotSee => NotSeen
        | NeedsSpatialFacts => NeedsCasterSightFacts
      }
    else
      match observerLocation(facts) {
        | LocatedBySight(_) => SaveOffered
        | LocatedByTremorsense => TremorsenseOnly
        | NotLocated => NotSeen
        | LocationNeedsSpatialFacts => NeedsCasterSightFacts
      }

  action init = qState' = { qOutcome: Init }

  action doTrigger = {
    nondet casterBlinded = Set(true, false).oneOf()
    nondet targetInvisible = Set(true, false).oneOf()
    nondet casterSeesInvisible = Set(true, false).oneOf()
    nondet targetInvisibilityDenied = Set(true, false).oneOf()
    nondet blindsightRange = Set(0, 30).oneOf()
    nondet truesightRange = Set(0, 30).oneOf()
    nondet darkvisionRange = Set(0, 60).oneOf()
    nondet normalSightInTheDarkRange = Set(0, 60).oneOf()
    nondet tremorsenseRange = Set(0, 30).oneOf()
    nondet hasSpatialFacts = Set(true, false).oneOf()
    nondet distanceFeet = Set(5, 30, 35, 65).oneOf()
    nondet totalCover = Set(true, false).oneOf()
    nondet hasSightLine = Set(true, false).oneOf()
    nondet illumination = Set("brightLight", "dimLight", "darkness").oneOf()
    nondet obscuredBy = Set("none", "magicalDarkness", "heavyObscurement").oneOf()
    nondet sharedSurfaceContact = Set(true, false).oneOf()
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
      normalSightInTheDarkRange: normalSightInTheDarkRange,
      tremorsenseRange: tremorsenseRange,
      stoneTremorsenseRange: 0,
      hasSpatialFacts: hasSpatialFacts,
      spatial: {
        distanceFeet: distanceFeet,
        totalCover: totalCover,
        hasSightLine: hasSightLine,
        illumination: illumination,
        obscuredBy: obscuredBy,
        sharedSurfaceContact: sharedSurfaceContact,
        observerTouchingStone: false,
      },
    }
    qState' = { qOutcome: triggerOutcome(facts) }
  }

  action step = any {
    doTrigger,
  }
}
