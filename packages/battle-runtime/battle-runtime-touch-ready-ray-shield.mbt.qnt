// A Sage Wizard's initial Vampiric Touch interrupted by a readied Ray of Frost.
// SRD 5.2.1: spells.md:95,167,4501–4512,4905–4915,5744–5757;
// feats.md:31–43; rules-glossary.md:451–459,1195–1208,1228–1230;
// playing-the-game.md:338–385,887–899. The table observes a visible Touch
// attack hit, reach to the Bandit and no nearby enemies or cover for Ray.
module battleRuntimeTouchReadyRayShieldMbt {
  import attackRollDamageDiceCore.* from "../shared-algebras/proofs/rule-core/attack-roll-damage-dice-core"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import spellSlotExpenditure.* from "../shared-algebras/proofs/rule-core/spell-slot-expenditure"
  import battleRuntimeSiphoningSpellAttack.* from "./battle-runtime-siphoning-spell-attack"

  type Phase =
    | BeforeReady | RayHeld | BeforeTouch | TouchTarget | TouchAttack
    | RayOffer | RayTarget | RayAttack | ShieldOffer | RestoredShield | ShieldRetry
    | TouchDamage | TouchComplete | BanditTurn
  type View = {
    actor: str,
    question: str,
    owner: str,
    shieldPayments: str,
    triggeringRoll: int,
    actionSpent: bool,
    touchHp: int,
    banditHp: int,
    touchAC: int,
    raySpeedEffects: int,
    touchLevelOneSpent: int,
    touchLevelThreeSpent: int,
    touchTotalSlotsSpent: int,
    raySlotsSpent: int,
    magicInitiateUses: int,
    touchReaction: bool,
    rayReaction: bool,
    touchConcentrating: bool,
    rayCanRelease: bool,
    rayFinishedHolding: bool,
  }

  var scene: { phase: Phase, rayRoll: int, view: View }

  pure val baseTouchAC = 10
  pure val shieldACBonus = 5

  action init = scene' = {
    phase: BeforeReady, rayRoll: 0,
    view: {
      actor: "Ray wizard", question: "acts", owner: "", shieldPayments: "",
      triggeringRoll: 0, actionSpent: false, touchHp: 16, banditHp: 11,
      touchAC: baseTouchAC, raySpeedEffects: 0, touchLevelOneSpent: 0,
      touchLevelThreeSpent: 0, touchTotalSlotsSpent: 0, raySlotsSpent: 0, magicInitiateUses: 1,
      touchReaction: true, rayReaction: true, touchConcentrating: false,
      rayCanRelease: false, rayFinishedHolding: true,
    },
  }

  action change(fromPhase: Phase, toPhase: Phase, nextView: View): bool = all {
    scene.phase == fromPhase,
    scene' = { ...scene, phase: toPhase, view: nextView },
  }

  action ask(fromPhase: Phase, toPhase: Phase, question: str, owner: str): bool =
    change(fromPhase, toPhase, { ...scene.view, question: question, owner: owner })

  action readyRay = change(BeforeReady, RayHeld, {
    ...scene.view, actionSpent: true, rayCanRelease: true, rayFinishedHolding: false,
  })
  action endRayTurn = change(RayHeld, BeforeTouch, {
    ...scene.view, actor: "Touch wizard", actionSpent: false,
  })
  action startTouch = ask(BeforeTouch, TouchTarget, "targetChoice", "Vampiric Touch")
  action targetTouch = ask(TouchTarget, TouchAttack, "attackRoll", "Vampiric Touch")

  action rollTouch = {
    nondet natural = Set(12).oneOf()
    val touch = {
      naturalD20: natural, total: natural + 6, armorClass: 12, criticalThreshold: 20,
    }
    all {
      attackRollOutcomeHits(resolveAttackRoll(touch)),
      change(TouchAttack, RayOffer, {
        ...scene.view, question: "attackHit", owner: "Ray wizard",
        triggeringRoll: touch.total, actionSpent: true,
        touchLevelThreeSpent: scene.view.touchLevelThreeSpent + 1,
        touchTotalSlotsSpent: scene.view.touchTotalSlotsSpent + 1,
        touchConcentrating: true,
      }),
    }
  }

  action releaseRay = all {
    scene.view.rayCanRelease and scene.view.rayReaction,
    change(RayOffer, RayTarget, {
      ...scene.view, question: "targetChoice", owner: "Ready Ray",
      triggeringRoll: 0, rayReaction: false, rayCanRelease: false,
    }),
  }
  action targetRay = ask(RayTarget, RayAttack, "attackRoll", "Ready Ray")

  pure def canUseSlotForShield(view: View): bool = canExpendSpellSlot(
    {
      slotLedger: { slotLevel: 1, slotsRemaining: 4 - view.touchLevelOneSpent },
      slotSpellCastThisTurn: view.touchLevelThreeSpent > 0,
    },
    SpellSlotExpenditureRequired({ slotLevel: 1 }),
  )

  pure def rayHits(natural: int, ac: int): bool =
    attackRollOutcomeHits(resolveAttackRoll({
      naturalD20: natural, total: natural + 4, armorClass: ac, criticalThreshold: 20,
    }))

  action rollRay = {
    nondet natural = Set(10).oneOf()
    all {
      scene.phase == RayAttack,
      rayHits(natural, scene.view.touchAC),
      not(canUseSlotForShield(scene.view)),
      scene.view.touchReaction and scene.view.magicInitiateUses > 0,
      scene' = {
        phase: ShieldOffer, rayRoll: natural,
        view: {
          ...scene.view, question: "attackHit", owner: "Touch wizard",
          shieldPayments: "spellAccessFreeCast", triggeringRoll: natural + 4,
        },
      },
    }
  }

  // Runtime transport actions preserve the current combat facts and question.
  action restoreShield = change(ShieldOffer, RestoredShield, scene.view)
  action refuseStaleRayRoll = change(RestoredShield, ShieldRetry, scene.view)

  action acceptFreeShield = {
    val ac = scene.view.touchAC + shieldACBonus
    all {
      not(rayHits(scene.rayRoll, ac)),
      change(ShieldRetry, TouchDamage, {
        ...scene.view, question: "rolledDice", owner: "Vampiric Touch",
        shieldPayments: "", triggeringRoll: 0, touchAC: ac,
        magicInitiateUses: scene.view.magicInitiateUses - 1, touchReaction: false,
        rayFinishedHolding: true,
      }),
    }
  }

  action rollTouchDamage = {
    nondet die = Set(2).oneOf()
    val damage = die * siphoningDamageDice({ caster: 0, slotLevel: 3 })
    val bandit: CreatureVitals = {
      kind: MonsterCreature, hitPoints: scene.view.banditHp, hitPointMaximum: 11,
      temporaryHitPoints: 0, dead: false, unconscious: false,
    }
    val harmed = applyResolvedDamageToPositiveHitPoints(bandit, damage)
    val healed = siphoningRepeatSettlement(true, harmed.damageToHitPoints, scene.view.touchHp, 28)
    change(TouchDamage, TouchComplete, {
      ...scene.view, question: "acts", owner: "",
      banditHp: harmed.vitals.hitPoints, touchHp: healed.casterHitPoints,
    })
  }

  action endTouchTurn = change(TouchComplete, BanditTurn, {
    ...scene.view, actor: "Bandit", actionSpent: false,
  })

  val terminalWitness = scene.phase == BanditTurn

  action step = any {
    readyRay, endRayTurn, startTouch, targetTouch, rollTouch, releaseRay, targetRay,
    rollRay, restoreShield, refuseStaleRayRoll, acceptFreeShield, rollTouchDamage, endTouchTurn,
  }
}
