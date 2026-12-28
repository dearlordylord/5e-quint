// Vampiric Touch interrupted by a legal release of readied Ray of Frost.
// SRD 5.2.1 rules-glossary.md:451–459 (Concentration), 1199–1212 (Ready).
// spells.md:4501–4514 (Ray of Frost), 5744–5757 (Vampiric Touch).
// ASSUMPTIONS.md A190: a paid hit continues after Concentration ends.
// SRD classes.md:7761–7773 (Quickened and Seeking Spell).
// The fixture has no resistance, cover, lethal damage or extra Reaction.
// Saves are table outcomes. Rejecting and restoring answers are driver operations.

module battleRuntimeTouchRayTouchMbt {
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import battleRuntimeSiphoningSpellAttack.* from "./battle-runtime-siphoning-spell-attack"

  import attackRollDamageDiceCore.* from "../shared-algebras/proofs/rule-core/attack-roll-damage-dice-core"
  import unitFeatureMetamagicOptionFactCore.* from "../shared-algebras/proofs/rule-core/unit-feature-metamagic-option-fact-core"
  import unitFeatureMetamagicSpellModificationAdmissionCore.* from "../shared-algebras/proofs/rule-core/unit-feature-metamagic-spell-modification-admission-core"
  import unitFeatureQuickenedActionSpellProcedureSupportCore.* from "../shared-algebras/proofs/rule-core/unit-feature-quickened-action-spell-procedure-support-core"
  import battleRuntimeMetamagicSeeking.* from "./battle-runtime-metamagic-seeking"

  type CastStyle = PlainAction | Quickened | SeekingHit | SeekingCritical
  type Actor = RayCaster | TouchCaster | Fighter
  type Phase =
    | BeforeReady | RayHeld | BeforeTouch
    | TouchTarget | TouchAttack | SeekingReroll(int)
    | RayOffer | RayTarget | RayAttack | RayDamage | RaySave({ damage: int, dc: int })
    | TouchDamage(int) | TouchComplete | FighterTurn | RayTurn | NextTouchTurn

  type QuickenedOffers = NoOfferCheck | AfterQuickened({ dodge: bool, cast: bool })

  type Scene = {
    phase: Phase,
    acting: Actor,
    actionSpent: bool,
    bonusActionSpent: bool,
    quickenedOffers: QuickenedOffers,
    sorceryPoints: int,
    touchCritical: bool,
    touchSlotsTotal: int,
    touchSlotsSpent: int,
    rayReady: bool,
    rayConcentrating: bool,
    rayReactionAvailable: bool,
    touchConcentrating: bool,
    touch: CreatureVitals,
    fighter: CreatureVitals,
    touchSpeedDelta: int,
    repeatOffered: bool,
  }

  var scene: Scene
  var saveSucceeds: bool
  var castStyle: CastStyle

  pure def usesSeeking(style: CastStyle): bool =
    style == SeekingHit or style == SeekingCritical

  pure def standing(hp: int, maximum: int): CreatureVitals = {
    kind: PlayerCharacter,
    hitPoints: hp,
    hitPointMaximum: maximum,
    temporaryHitPoints: 0,
    dead: false,
    unconscious: false,
  }

  action initial(style: CastStyle, succeeds: bool): bool = all {
    castStyle' = style,
    saveSucceeds' = succeeds,
    scene' = {
      phase: BeforeReady,
      acting: RayCaster,
      actionSpent: false,
      bonusActionSpent: false,
      quickenedOffers: NoOfferCheck,
      sorceryPoints: if (style == Quickened) 3 else if (usesSeeking(style)) 1 else 0,
      touchCritical: false,
      touchSlotsTotal: if (style == Quickened) 2 else 1,
      touchSlotsSpent: 0,
      rayReady: false,
      rayConcentrating: false,
      rayReactionAvailable: true,
      touchConcentrating: false,
      touch: standing(18, 24),
      fighter: standing(30, 30),
      touchSpeedDelta: 0,
      repeatOffered: false,
    },
  }
  action initFailed = initial(PlainAction, false)
  action initHeld = initial(PlainAction, true)
  action initQuickenedFailed = initial(Quickened, false)
  action initQuickenedHeld = initial(Quickened, true)
  action initSeekingFailed = initial(SeekingHit, false)
  action initSeekingHeld = initial(SeekingHit, true)
  action initSeekingCriticalFailed = initial(SeekingCritical, false)
  action initSeekingCriticalHeld = initial(SeekingCritical, true)

  action progress(nextScene: Scene): bool = all {
    scene' = nextScene,
    saveSucceeds' = saveSucceeds,
    castStyle' = castStyle,
  }

  action doReadyRay = all {
    scene.phase == BeforeReady,
    progress({
      ...scene, phase: RayHeld, actionSpent: true, rayReady: true, rayConcentrating: true,
    }),
  }

  action doEndReadyTurn = all {
    scene.phase == RayHeld,
    progress({ ...scene, phase: BeforeTouch, acting: TouchCaster, actionSpent: false }),
  }

  action doStartTouch = all {
    scene.phase == BeforeTouch,
    progress({ ...scene, phase: TouchTarget }),
  }

  action doTouchTarget = all {
    scene.phase == TouchTarget,
    progress({ ...scene, phase: TouchAttack }),
  }

  pure def paidTouch(before: Scene, style: CastStyle, points: int, critical: bool): Scene = {
    ...before,
    phase: RayOffer,
    actionSpent: style != Quickened,
    bonusActionSpent: style == Quickened,
    sorceryPoints: points,
    touchCritical: critical,
    touchSlotsSpent: before.touchSlotsSpent + 1,
    touchConcentrating: true,
  }

  // Fixed noncritical hit or initial miss, followed by the selected Seeking profile.
  // The unarmored target's AC is 10 and the Sorcerer's attack bonus is +6.
  action doTouchAttack = {
    val seeking = usesSeeking(castStyle)
    val quickened = castStyle == Quickened
    val quickenedOptions = Set(quickenedSpellMetamagicFact)
    val seekingOptions = Set(seekingSpellMetamagicFact)
    val cost = if (quickened) selectedMetamagicSorceryPointCost(quickenedOptions) else 0
    all {
      scene.phase == TouchAttack,
      not(quickened) or all {
        selectedMetamagicOptionAdmission(
          quickenedSpellMetamagicFact, quickenedOptions, quickenedOptions, scene.sorceryPoints, 1
        ),
        selectedMetamagicOptionsSupportedByQuickenedActionSpell(QuickenedSpellAttackProcedure, quickenedOptions),
      },
      not(seeking) or seekingSpellCanRerollMissedSpellAttack(
        SeekingSpellAttackDamageProcedure, 8, 2, 10, seekingOptions, Set(), scene.sorceryPoints
      ),
      progress(if (seeking)
        { ...scene, phase: SeekingReroll(selectedMetamagicSorceryPointCost(seekingOptions)) }
        else paidTouch(scene, castStyle, scene.sorceryPoints - cost, false)),
    }
  }

  action doSeekingReroll = {
    nondet replacementD20 = Set(if (castStyle == SeekingCritical) 20 else 15).oneOf()
    val rerolled = resolveSeekingSpellAttackReroll(
      SeekingSpellAttackDamageProcedure, 8, 2, replacementD20 + 6, replacementD20, 10,
      Set(seekingSpellMetamagicFact), Set(), scene.sorceryPoints,
    )
    all {
      scene.phase == SeekingReroll(selectedMetamagicSorceryPointCost(Set(seekingSpellMetamagicFact))),
      rerolled.hit,
      progress(paidTouch(scene, castStyle, rerolled.sorceryPointsRemaining, rerolled.critical)),
    }
  }

  action doReleaseRay = all {
    scene.phase == RayOffer,
    scene.rayReady,
    scene.rayReactionAvailable,
    progress({ ...scene, phase: RayTarget, rayReactionAvailable: false }),
  }

  action doRayTarget = all {
    scene.phase == RayTarget,
    progress({ ...scene, phase: RayAttack }),
  }

  action doRayAttack = all {
    scene.phase == RayAttack,
    progress({ ...scene, phase: RayDamage }),
  }

  action doRayDamage = {
    nondet cold = 1.to(8).oneOf()
    all {
      scene.phase == RayDamage,
      progress({ ...scene, phase: RaySave({ damage: cold, dc: concentrationSavingThrowDc(cold) }) }),
    }
  }

  action doRaySave = {
    nondet succeeds = Set(saveSucceeds).oneOf()
    val damage = match scene.phase {
      | RaySave(question) => question.damage
      | _ => 0
    }
    val harmed = applyResolvedDamageToPositiveHitPoints(scene.touch, damage)
    all {
      damage > 0,
      progress({
        ...scene, phase: TouchDamage(criticalDamageDiceCount(3, scene.touchCritical)), touch: harmed.vitals,
        touchConcentrating: succeeds, rayReady: false,
        rayConcentrating: false, touchSpeedDelta: -10,
      }),
    }
  }

  action doTouchDamage = {
    nondet first = 1.to(6).oneOf()
    nondet second = 1.to(6).oneOf()
    nondet third = 1.to(6).oneOf()
    // Critical fixtures add three ones. The total stays below the target's current HP.
    val extra = if (scene.touchCritical) 3 else 0
    val harmed = applyResolvedDamageToPositiveHitPoints(scene.fighter, first + second + third + extra)
    val healed = siphoningRepeatSettlement(true, harmed.damageToHitPoints, scene.touch.hitPoints, scene.touch.hitPointMaximum)
    all {
      scene.phase == TouchDamage(criticalDamageDiceCount(3, scene.touchCritical)),
      progress({
        ...scene, phase: TouchComplete, fighter: harmed.vitals,
        quickenedOffers: if (castStyle == Quickened) AfterQuickened({ dodge: not(scene.actionSpent), cast: false }) else NoOfferCheck,
        repeatOffered: repeatOnTouchTurn(scene.touchConcentrating, not(scene.actionSpent), 1),
        touch: { ...scene.touch, hitPoints: healed.casterHitPoints },
      }),
    }
  }

  action doEndTouchTurn = all {
    scene.phase == TouchComplete,
    progress({ ...scene, phase: FighterTurn, acting: Fighter, actionSpent: false, bonusActionSpent: false, quickenedOffers: NoOfferCheck, repeatOffered: false }),
  }

  action doEndFighterTurn = all {
    scene.phase == FighterTurn,
    progress({
      ...scene, phase: RayTurn, acting: RayCaster, actionSpent: false,
      rayReactionAvailable: true, touchSpeedDelta: 0,
    }),
  }

  pure def repeatOnTouchTurn(concentrating: bool, actionAvailable: bool, round: int): bool =
    siphoningRepeatAdmitted({
      occurrence: { caster: 0, slotLevel: 3 },
      actionActor: 0, activeActor: 0, witnessedTurn: round, activeTurn: round,
      concentrating: concentrating,
      durationRemaining: true, magicActionAvailable: actionAvailable, targetInReach: true,
    })

  action doEndRayTurn = all {
    scene.phase == RayTurn,
    progress({
      ...scene, phase: NextTouchTurn, acting: TouchCaster, actionSpent: false,
      repeatOffered: repeatOnTouchTurn(scene.touchConcentrating, true, 2),
    }),
  }

  val terminalWitness = scene.phase == NextTouchTurn

  val safety = all {
    scene.touch.hitPoints > 0,
    scene.touch.hitPoints <= scene.touch.hitPointMaximum,
    scene.fighter.hitPoints > 0,
    scene.fighter.hitPoints <= scene.fighter.hitPointMaximum,
    0 <= scene.touchSlotsSpent and scene.touchSlotsSpent <= 1,
    scene.touchSlotsSpent <= scene.touchSlotsTotal,
    scene.sorceryPoints >= 0,
    not(scene.bonusActionSpent) or (castStyle == Quickened and not(scene.actionSpent)),
    scene.repeatOffered == (
      scene.touchConcentrating and not(scene.actionSpent) and
      (scene.phase == TouchComplete or terminalWitness)
    ),
    scene.acting == (match scene.phase {
      | BeforeReady => RayCaster
      | RayHeld => RayCaster
      | RayTurn => RayCaster
      | FighterTurn => Fighter
      | _ => TouchCaster
    }),
  }

  action step = any {
    doReadyRay, doEndReadyTurn, doStartTouch, doTouchTarget, doTouchAttack,
    doSeekingReroll, doReleaseRay, doRayTarget, doRayAttack, doRayDamage, doRaySave,
    doTouchDamage, doEndTouchTurn, doEndFighterTurn, doEndRayTurn,
  }
}
