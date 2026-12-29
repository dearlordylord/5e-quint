// SRD 5.2.1 spells.md:167 (one slotted spell per creature per turn),
// 977–981 (Orb), 2895–2902 (Grease), 4909–4915 (Shield),
// rules-glossary.md:1201–1208 (Ready) and feats.md:39 (free Magic Initiate cast).
module battleRuntimeSuspendedGreaseShieldMbt {
  import spellSlotExpenditure.* from "../shared-algebras/proofs/rule-core/spell-slot-expenditure"
  import attackRollDamageDiceCore.* from "../shared-algebras/proofs/rule-core/attack-roll-damage-dice-core"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"

  type ProcedureStep =
    | BeforeGrease | GreaseSave | ReadyChoice | OrbType | OrbTarget
    | OrbRoll | BeforeRestore | Restored | Refused | RestoredRetry
    | OrbDamage | GreaseComplete | NextTurn

  type View = {
    actor: str,
    frontier: str,
    shieldPayments: str,
    hpA: int,
    hpC: int,
    slotsA: int,
    slotsB: int,
    slotsC: int,
    magicInitiateUses: int,
    reactionA: bool,
    reactionB: bool,
    reactionC: bool,
    canReleaseOrb: bool,
    actionSpent: bool,
    greaseAreas: int,
    proneB: bool,
    shieldsA: int,
    shieldsC: int,
  }

  type Scene = {
    step: ProcedureStep,
    victim: str,
    accepts: bool,
    greaseUsesSlot: bool,
    greaseSlotDue: bool,
    view: View,
  }

  var scene: Scene

  // B used the Magic Action and expended the Orb's slot when Ready was taken
  // on B's turn. A now acts while B can release that held spell.
  action initial(victim: str, accepts: bool, freeUses: int, slottedGrease: bool): bool =
    scene' = {
      step: BeforeGrease,
      victim: victim,
      accepts: accepts,
      greaseUsesSlot: slottedGrease,
      greaseSlotDue: false,
      view: {
        actor: "A",
        frontier: "resolved",
        shieldPayments: "",
        hpA: 24,
        hpC: 24,
        slotsA: 0,
        slotsB: 1,
        slotsC: 0,
        magicInitiateUses: freeUses,
        reactionA: true,
        reactionB: true,
        reactionC: true,
        canReleaseOrb: true,
        actionSpent: false,
        greaseAreas: 0,
        proneB: false,
        shieldsA: 0,
        shieldsC: 0,
      },
    }

  action initFreeAccept = initial("A", true, 1, true)
  action initFreeDecline = initial("A", false, 1, true)
  action initFreeUnavailable = initial("A", false, 0, true)
  action initOtherAccept = initial("C", true, 1, true)
  action initOtherDecline = initial("C", false, 1, true)

  action initFreeGreaseSlottedShield = initial("A", true, 1, false)

  pure val firstLevelSlot: SpellSlotExpenditureRequest =
    SpellSlotExpenditureRequired({ slotLevel: 1 })

  pure def canUseSlotForShield(current: Scene): bool = {
    val targetsGreaseCaster = current.victim == "A"
    val capacity = if (targetsGreaseCaster) 2 else 1
    val expended = if (targetsGreaseCaster) current.view.slotsA else current.view.slotsC
    canExpendSpellSlot(
      {
        slotLedger: { slotLevel: 1, slotsRemaining: capacity - expended },
        slotSpellCastThisTurn: targetsGreaseCaster and current.greaseSlotDue,
      },
      firstLevelSlot
    )
  }

  pure def shieldPayment(current: Scene): str =
    if (canUseSlotForShield(current)) "spellSlot"
    else if (current.victim == "A" and current.greaseUsesSlot and current.view.magicInitiateUses > 0) "spellAccessFreeCast"
    else ""

  // The same normal roll totals 16, against each Wizard's AC 15. Shield adds
  // 5 against this attack. Orb's three different faces deal 6 and cannot leap.
  pure def orbHits(targetAC: int): bool =
    attackRollOutcomeHits(resolveAttackRoll({
      naturalD20: 11,
      total: 16,
      armorClass: targetAC,
      criticalThreshold: 20,
    }))

  pure def hpAfterOrb(hp: int): int =
    applyResolvedDamageToPositiveHitPoints({
      kind: PlayerCharacter,
      hitPoints: hp,
      hitPointMaximum: 24,
      temporaryHitPoints: 0,
      dead: false,
      unconscious: false,
    }, 1 + 2 + 3).vitals.hitPoints

  action ask(nextStep: ProcedureStep, question: str): bool =
    scene' = { ...scene, step: nextStep, view: { ...scene.view, frontier: question } }

  action doStartGrease = all {
    scene.step == BeforeGrease,
    scene' = {
      ...scene, step: GreaseSave, greaseSlotDue: scene.greaseUsesSlot,
      view: { ...scene.view, frontier: "savingThrowOutcome" },
    },
  }
  action doFailSave = all { scene.step == GreaseSave, ask(ReadyChoice, "saveFailed") }
  action doReleaseOrb = all {
    scene.step == ReadyChoice,
    scene' = {
      ...scene, step: OrbType,
      view: { ...scene.view, frontier: "damageTypeChoice", reactionB: false, canReleaseOrb: false },
    },
  }
  action doChooseOrbType = all { scene.step == OrbType, ask(OrbTarget, "targetChoice") }
  action doTargetOrb = all { scene.step == OrbTarget, ask(OrbRoll, "attackRoll") }
  action doHitWithOrb = {
    val payment = shieldPayment(scene)
    all {
      scene.step == OrbRoll,
      orbHits(15),
      scene' = {
        ...scene, step: BeforeRestore,
        view: {
          ...scene.view,
          frontier: if (payment == "") "rolledDice" else "attackHit",
          shieldPayments: payment,
        },
      },
    }
  }

  // Restoring and refusing an illegal second slot must preserve what the
  // table is waiting to answer and the game's charges and effects.
  action doRestore = all { scene.step == BeforeRestore, scene' = scene.with("step", Restored) }
  action doRejectSlottedShield = all {
    scene.step == Restored,
    scene.view.shieldPayments == "spellAccessFreeCast",
    not(canUseSlotForShield(scene)),
    scene' = scene.with("step", Refused),
  }
  action doRestoreRetry = all { scene.step == Refused, scene' = scene.with("step", RestoredRetry) }

  pure def mayAnswerShield(current: Scene): bool =
    (current.step == RestoredRetry and current.view.shieldPayments == "spellAccessFreeCast")
      or (current.step == Restored and current.view.shieldPayments == "spellSlot")

  pure def greased(view: View, slottedGrease: bool): View = {
    ...view,
    frontier: "resolved",
    shieldPayments: "",
    actionSpent: true,
    slotsA: if (slottedGrease) view.slotsA + 1 else view.slotsA,
    magicInitiateUses: if (slottedGrease) view.magicInitiateUses else view.magicInitiateUses - 1,
    greaseAreas: 1,
    proneB: true,
  }

  action doAcceptShield = {
    val free = scene.view.shieldPayments == "spellAccessFreeCast"
    val castByA = scene.victim == "A"
    all {
      scene.accepts,
      mayAnswerShield(scene),
      not(orbHits(15 + 5)),
      scene' = {
        ...scene, step: GreaseComplete, greaseSlotDue: false,
        view: greased({
          ...scene.view,
          reactionA: not(castByA),
          reactionC: castByA,
          magicInitiateUses: if (free) scene.view.magicInitiateUses - 1 else scene.view.magicInitiateUses,
          slotsA: if (castByA and not(free)) scene.view.slotsA + 1 else scene.view.slotsA,
          slotsC: if (castByA) scene.view.slotsC else scene.view.slotsC + 1,
          shieldsA: if (castByA) 1 else 0,
          shieldsC: if (castByA) 0 else 1,
        }, scene.greaseUsesSlot),
      },
    }
  }

  action doDeclineShield = all {
    not(scene.accepts),
    mayAnswerShield(scene),
    scene' = {
      ...scene, step: OrbDamage,
      view: { ...scene.view, frontier: "rolledDice", shieldPayments: "" },
    },
  }

  action doDamageWithOrb = all {
    scene.step == OrbDamage or (scene.step == Restored and scene.view.shieldPayments == ""),
    scene' = {
      ...scene, step: GreaseComplete, greaseSlotDue: false,
      view: greased({
        ...scene.view,
        hpA: if (scene.victim == "A") hpAfterOrb(scene.view.hpA) else scene.view.hpA,
        hpC: if (scene.victim == "C") hpAfterOrb(scene.view.hpC) else scene.view.hpC,
      }, scene.greaseUsesSlot),
    },
  }

  action doEndGreaseTurn = all {
    scene.step == GreaseComplete,
    scene' = {
      ...scene, step: NextTurn,
      view: { ...scene.view, actor: "B", actionSpent: false, reactionB: true },
    },
  }

  action step = any {
    doStartGrease, doFailSave, doReleaseOrb, doChooseOrbType, doTargetOrb,
    doHitWithOrb, doRestore, doRejectSlottedShield, doRestoreRetry,
    doAcceptShield, doDeclineShield, doDamageWithOrb, doEndGreaseTurn
  }
}
