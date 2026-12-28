// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-attack-roll-advantage-save

module battleRuntimeFaerieFireVisibilityTests {
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeConcentration.* from "./battle-runtime-concentration"
  import battleRuntimeSpellCastResources.* from "./battle-runtime-spell-cast-resources"
  import battleRuntimeSpellAttackRollAndVisibilityFacts.* from "./battle-runtime-spell-attack-roll-and-visibility-facts"
  import battleRuntimeSaveConditionFaerieFire.* from "./battle-runtime-save-condition-faerie-fire"
  import battleRuntimeSaveGatedFacts.* from "./battle-runtime-save-gated-facts"
  import battleRuntimeCreatureTypeProtectionAttackRoll.* from "./battle-runtime-creature-type-protection-attack-roll"
  import battleRuntimeLightEmitters.* from "./battle-runtime-light-emitters"
  import battleRuntimeFaerieFireAttackerSight.* from "./battle-runtime-faerie-fire-attacker-sight"
  import observerSight as Sight from "../shared-algebras/proofs/rule-core/observer-sight"

  // An attacker with no special sense, 30 feet from an outlined target in good
  // light on an open line. The outline denies the target's concealment.
  pure val plainSight: Sight::ObserverSightFacts = {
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
    hasSpatialFacts: true,
    spatial: {
      distanceFeet: 30,
      totalCover: false,
      hasSightLine: true,
      illumination: "brightLight",
      obscuredBy: "none",
      sharedSurfaceContact: true,
      observerTouchingStone: true,
    },
  }

  pure def outlinedTargetRollMode(attackerSight: Sight::ObserverSightFacts): SpellAttackRollMode =
    spellAttackRollModeFromActiveEffects(
      Set(), Set(FaerieFireOutline), attackerSeesTarget(attackerSight))

  pure def outlinedObjectRollMode(
    tableSaysSeen: bool,
    attackerSight: Sight::ObserverSightFacts,
  ): SpellAttackRollMode =
    spellObjectAttackRollModeFromActiveEffects(
      Set(),
      Set(FaerieFireObjectOutline({ source: Fighter, object: FaerieFireObjectTarget })),
      FaerieFireObjectTarget,
      attackerSeesObject(tableSaysSeen, attackerSight),
    )

  // Only the outline's own Advantage: not seeing the target and Blinded give
  // their Disadvantage through their own sources.
  run test_faerie_fire_advantage_needs_an_attacker_that_sees_the_target = {
    val dark = { ...plainSight, spatial: { ...plainSight.spatial, illumination: "darkness" } }
    val magicalDark = { ...plainSight, spatial: { ...plainSight.spatial, obscuredBy: "magicalDarkness" } }
    val fog = { ...plainSight, spatial: { ...plainSight.spatial, obscuredBy: "heavyObscurement" } }
    val closed = { ...plainSight, spatial: { ...plainSight.spatial, hasSightLine: false } }
    val blinded = { ...plainSight, observerBlinded: true }
    all {
      assert(outlinedTargetRollMode(plainSight) == AdvantageSpellAttackRoll),
      assert(outlinedTargetRollMode({ ...plainSight, hasSpatialFacts: false }) == AdvantageSpellAttackRoll),
      assert(outlinedTargetRollMode(dark) == NormalSpellAttackRoll),
      assert(outlinedTargetRollMode({ ...dark, darkvisionRange: 30 }) == AdvantageSpellAttackRoll),
      assert(outlinedTargetRollMode({ ...dark, darkvisionRange: 29 }) == NormalSpellAttackRoll),
      assert(outlinedTargetRollMode({ ...magicalDark, darkvisionRange: 30 }) == NormalSpellAttackRoll),
      assert(outlinedTargetRollMode({ ...magicalDark, truesightRange: 30 }) == AdvantageSpellAttackRoll),
      assert(outlinedTargetRollMode({ ...fog, truesightRange: 30 }) == NormalSpellAttackRoll),
      assert(outlinedTargetRollMode({ ...fog, blindsightRange: 30 }) == AdvantageSpellAttackRoll),
      assert(outlinedTargetRollMode({ ...fog, tremorsenseRange: 30 }) == NormalSpellAttackRoll),
      assert(outlinedTargetRollMode(closed) == NormalSpellAttackRoll),
      assert(outlinedTargetRollMode({ ...closed, blindsightRange: 30 }) == AdvantageSpellAttackRoll),
      assert(outlinedTargetRollMode(blinded) == NormalSpellAttackRoll),
      assert(outlinedTargetRollMode({ ...blinded, truesightRange: 30 }) == NormalSpellAttackRoll),
      assert(outlinedTargetRollMode({ ...blinded, blindsightRange: 30 }) == AdvantageSpellAttackRoll),
      assert(outlinedTargetRollMode({ ...blinded, blindsightRange: 30, hasSpatialFacts: false }) == NormalSpellAttackRoll),
    }
  }

  // The table answers for an object, but the battle owns the attacker's Blinded
  // condition and senses. With no distance the table's yes covers Blindsight's
  // range too.
  run test_faerie_fire_object_advantage_needs_an_attacker_that_can_see = {
    val blinded = { ...plainSight, observerBlinded: true }
    all {
      assert(outlinedObjectRollMode(true, plainSight) == AdvantageSpellAttackRoll),
      assert(outlinedObjectRollMode(false, plainSight) == NormalSpellAttackRoll),
      assert(outlinedObjectRollMode(true, blinded) == NormalSpellAttackRoll),
      assert(outlinedObjectRollMode(true, { ...blinded, truesightRange: 30 }) == NormalSpellAttackRoll),
      assert(outlinedObjectRollMode(true, { ...blinded, blindsightRange: 30 }) == AdvantageSpellAttackRoll),
      assert(outlinedObjectRollMode(true, { ...blinded, blindsightRange: 29 }) == NormalSpellAttackRoll),
      assert(outlinedObjectRollMode(true, { ...blinded, blindsightRange: 30, hasSpatialFacts: false }) == AdvantageSpellAttackRoll),
      assert(outlinedObjectRollMode(false, { ...blinded, blindsightRange: 30 }) == NormalSpellAttackRoll),
    }
  }

  run test_faerie_fire_applies_outline_until_concentration_break = {
    val lit = resolveFaerieFire(initialState, true, false)
    val broken = breakConcentrationSpellEffects(lit, Fighter)
    all {
      assert(not(lit.actionAvailable)),
      assert(battleActorHasCommittedSpellSlotUse(lit, Fighter)),
      assert(lit.fighter.concentrating),
      assert(not(lit.fighter.activeEffects.contains(FaerieFireOutline))),
      assert(lit.goblin.activeEffects.contains(FaerieFireOutline)),
      assert(faerieFireDimLightRadiusFeet == 10),
      assert(battleRuntimeLightEmitters(lit).contains(SpellLightEmitter({
        source: Fighter,
        sourceSpell: FaerieFire,
        attachment: CombatantLightEmitter({ actor: Goblin }),
        emission: DimLightEmission({ radiusFeet: faerieFireDimLightRadiusFeet }),
        opaqueCoverInteraction: LightEmitterDoesNotBlockOpaqueCover,
        ongoingSpellTracking: UntrackedSpellLightEmitter,
        expiresAt: ConcentrationLightEmitterExpiration({ actor: Fighter }),
      }))),
      assert(activeEffectsDenyInvisibleBenefit(lit.goblin.activeEffects)),
      assert(spellAttackRollModeFromActiveEffects(Set(), lit.goblin.activeEffects, true) == AdvantageSpellAttackRoll),
      assert(spellAttackRollModeFromActiveEffects(Set(), lit.goblin.activeEffects, false) == NormalSpellAttackRoll),
      assert(spellAttackRollModeFromActiveEffects(Set(ViciousMockeryNextAttackDisadvantage), lit.goblin.activeEffects, true) == NormalSpellAttackRoll),
      assert(spellAttackRollModeFromBlurredActiveEffects(Set(), Set(Blurred, FaerieFireOutline), true, false) == NormalSpellAttackRoll),
      assert(spellAttackRollModeFromCreatureTypeScopedActiveEffects(UndeadCreature, Set(), Set(FaerieFireOutline, ProtectionFromEvilAndGoodCreatureTypeProtection), true) == NormalSpellAttackRoll),
      assert(spellAttackRollModeFromCreatureTypeScopedActiveEffects(UndeadCreature, Set(), Set(FaerieFireOutline, ProtectionFromEvilAndGoodCreatureTypeProtection), false) == DisadvantageSpellAttackRoll),
      assert(saveGatedAttackRollAdvantageTargeting(FaerieFireSaveGate) == AreaSaveTargets),
      assert(saveGatedAttackRollAdvantageFailedSaveActiveEffects(FaerieFireSaveGate) == Set(FaerieFireOutline)),
      assert(not(broken.goblin.activeEffects.contains(FaerieFireOutline))),
      assert(not(battleRuntimeLightEmitters(broken).contains(SpellLightEmitter({
        source: Fighter,
        sourceSpell: FaerieFire,
        attachment: CombatantLightEmitter({ actor: Goblin }),
        emission: DimLightEmission({ radiusFeet: faerieFireDimLightRadiusFeet }),
        opaqueCoverInteraction: LightEmitterDoesNotBlockOpaqueCover,
        ongoingSpellTracking: UntrackedSpellLightEmitter,
        expiresAt: ConcentrationLightEmitterExpiration({ actor: Fighter }),
      })))),
      assert(not(activeEffectsDenyInvisibleBenefit(broken.goblin.activeEffects))),
    }
  }

  run test_faerie_fire_object_outline_until_concentration_break = {
    val lit = resolveFaerieFireWithObjects(initialState, true, true, Set(FaerieFireObjectTarget))
    val broken = breakConcentrationSpellEffects(lit, Fighter)
    all {
      assert(lit.objectOutlines.contains(FaerieFireObjectOutline({ source: Fighter, object: FaerieFireObjectTarget }))),
      assert(battleRuntimeLightEmitters(lit).contains(SpellLightEmitter({
        source: Fighter,
        sourceSpell: FaerieFire,
        attachment: ObjectLightEmitter({ object: FaerieFireObjectTarget }),
        emission: DimLightEmission({ radiusFeet: faerieFireDimLightRadiusFeet }),
        opaqueCoverInteraction: LightEmitterDoesNotBlockOpaqueCover,
        ongoingSpellTracking: UntrackedSpellLightEmitter,
        expiresAt: ConcentrationLightEmitterExpiration({ actor: Fighter }),
      }))),
      assert(objectOutlinesDenyInvisibleBenefit(lit.objectOutlines, FaerieFireObjectTarget)),
      assert(battleIlluminationFromLightEmitters(
        battleRuntimeLightEmitters(lit),
        Set(ObjectLightEmitterProjectionFact({
          object: FaerieFireObjectTarget,
          distanceFeet: 10,
          opaqueCover: true,
        }))
      ) == DimLightIllumination),
      assert(spellObjectAttackRollModeFromActiveEffects(Set(), lit.objectOutlines, FaerieFireObjectTarget, true) == AdvantageSpellAttackRoll),
      assert(spellObjectAttackRollModeFromActiveEffects(Set(), lit.objectOutlines, FaerieFireObjectTarget, false) == NormalSpellAttackRoll),
      assert(spellObjectAttackRollModeFromActiveEffects(Set(ViciousMockeryNextAttackDisadvantage), lit.objectOutlines, FaerieFireObjectTarget, true) == NormalSpellAttackRoll),
      assert(not(broken.objectOutlines.contains(FaerieFireObjectOutline({ source: Fighter, object: FaerieFireObjectTarget })))),
      assert(not(battleRuntimeLightEmitters(broken).contains(SpellLightEmitter({
        source: Fighter,
        sourceSpell: FaerieFire,
        attachment: ObjectLightEmitter({ object: FaerieFireObjectTarget }),
        emission: DimLightEmission({ radiusFeet: faerieFireDimLightRadiusFeet }),
        opaqueCoverInteraction: LightEmitterDoesNotBlockOpaqueCover,
        ongoingSpellTracking: UntrackedSpellLightEmitter,
        expiresAt: ConcentrationLightEmitterExpiration({ actor: Fighter }),
      })))),
      assert(not(objectOutlinesDenyInvisibleBenefit(broken.objectOutlines, FaerieFireObjectTarget))),
    }
  }
}
