// Action Vampiric Touch interrupted by a legal release of readied Ray of Frost.
// SRD 5.2.1 rules-glossary.md:451–459 (Concentration), 1199–1212 (Ready).
// spells.md:4501–4514 (Ray of Frost), 5744–5757 (Vampiric Touch).
// ASSUMPTIONS.md A190: a paid hit continues after Concentration ends.
// The fixture has no resistance, cover, critical hit, lethal damage or extra Reaction.
// Saves are table outcomes. Rejecting and restoring answers are driver operations.

module battleRuntimeTouchRayTouchMbt {
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import battleRuntimeSiphoningSpellAttack.* from "./battle-runtime-siphoning-spell-attack"

  type Actor = RayCaster | TouchCaster | Fighter
  type Phase =
    | BeforeReady | RayHeld | BeforeTouch
    | TouchTarget | TouchAttack
    | RayOffer | RayTarget | RayAttack | RayDamage | RaySave({ damage: int, dc: int })
    | TouchDamage | TouchComplete | FighterTurn | RayTurn | NextTouchTurn

  type Scene = {
    phase: Phase,
    acting: Actor,
    actionSpent: bool,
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

  pure def standing(hp: int, maximum: int): CreatureVitals = {
    kind: PlayerCharacter,
    hitPoints: hp,
    hitPointMaximum: maximum,
    temporaryHitPoints: 0,
    dead: false,
    unconscious: false,
  }

  action initial(succeeds: bool): bool = all {
    saveSucceeds' = succeeds,
    scene' = {
      phase: BeforeReady,
      acting: RayCaster,
      actionSpent: false,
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
  action initFailed = initial(false)
  action initHeld = initial(true)

  action progress(nextScene: Scene): bool = all {
    scene' = nextScene,
    saveSucceeds' = saveSucceeds,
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

  // The bounded first attack is a legal hit. A190 retains that hit through the Ray.
  action doTouchAttack = all {
    scene.phase == TouchAttack,
    progress({
      ...scene, phase: RayOffer, actionSpent: true, touchSlotsSpent: scene.touchSlotsSpent + 1,
      touchConcentrating: true,
    }),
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
        ...scene, phase: TouchDamage, touch: harmed.vitals,
        touchConcentrating: succeeds, rayReady: false,
        rayConcentrating: false, touchSpeedDelta: -10,
      }),
    }
  }

  action doTouchDamage = {
    nondet first = 1.to(6).oneOf()
    nondet second = 1.to(6).oneOf()
    nondet third = 1.to(6).oneOf()
    val harmed = applyResolvedDamageToPositiveHitPoints(scene.fighter, first + second + third)
    val healed = siphoningRepeatSettlement(true, harmed.damageToHitPoints, scene.touch.hitPoints, scene.touch.hitPointMaximum)
    all {
      scene.phase == TouchDamage,
      progress({
        ...scene, phase: TouchComplete, fighter: harmed.vitals,
        touch: { ...scene.touch, hitPoints: healed.casterHitPoints },
      }),
    }
  }

  action doEndTouchTurn = all {
    scene.phase == TouchComplete,
    progress({ ...scene, phase: FighterTurn, acting: Fighter, actionSpent: false }),
  }

  action doEndFighterTurn = all {
    scene.phase == FighterTurn,
    progress({
      ...scene, phase: RayTurn, acting: RayCaster, actionSpent: false,
      rayReactionAvailable: true, touchSpeedDelta: 0,
    }),
  }

  pure def repeatOnNextTouchTurn(concentrating: bool): bool =
    siphoningRepeatAdmitted({
      occurrence: { caster: 0, slotLevel: 3 },
      actionActor: 0, activeActor: 0, witnessedTurn: 2, activeTurn: 2,
      concentrating: concentrating,
      durationRemaining: true, magicActionAvailable: true, targetInReach: true,
    })

  action doEndRayTurn = all {
    scene.phase == RayTurn,
    progress({
      ...scene, phase: NextTouchTurn, acting: TouchCaster, actionSpent: false,
      repeatOffered: repeatOnNextTouchTurn(scene.touchConcentrating),
    }),
  }

  val terminalWitness = scene.phase == NextTouchTurn

  val safety = all {
    scene.touch.hitPoints > 0,
    scene.touch.hitPoints <= scene.touch.hitPointMaximum,
    scene.fighter.hitPoints > 0,
    scene.fighter.hitPoints <= scene.fighter.hitPointMaximum,
    0 <= scene.touchSlotsSpent and scene.touchSlotsSpent <= 1,
    scene.repeatOffered == (terminalWitness and scene.touchConcentrating),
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
    doReleaseRay, doRayTarget, doRayAttack, doRayDamage, doRaySave,
    doTouchDamage, doEndTouchTurn, doEndFighterTurn, doEndRayTurn,
  }
}
