// -*- mode: Bluespec; -*-

// Replays what the damage of a Dragonborn's Breath Weapon asks two creatures
// against production battles: an Orc whether it uses Relentless Endurance, and
// a caster whether it keeps its Concentration.
//
// RAW anchors, in .references/srd-5.2.1:
// - character-origins.md:152: the breath's damage, half on a successful save.
// - character-origins.md:323: an Orc reduced to 0 Hit Points but not killed
//   outright can drop to 1 instead, once until a Long Rest.
// - rules-glossary.md:457: damage calls for a Concentration save.
// - rules-glossary.md:1513: an Unconscious creature fails Dexterity saves.
//
// Every outcome comes from the imported cores. This module adds only the rounds
// and which question is open. The breath changes nothing until each creature
// has answered. Out of scope: Reactions to the damage, Resistance and Warding
// Bond, which breath-weapon-damage.test.ts plays.
module battleRuntimeBreathWeaponDamageMbt {
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import zeroHitPointLifecycle.* from "../shared-algebras/proofs/rule-core/zero-hit-point-lifecycle"
  import unitFeaturePoolCostCore.* from "../shared-algebras/proofs/rule-core/unit-feature-pool-cost-core"
  import unitFeatureZeroHitPointCore.* from "../shared-algebras/proofs/rule-core/unit-feature-zero-hit-point-core"
  import unitFeatureBreathWeaponCore.* from "../shared-algebras/proofs/rule-core/unit-feature-breath-weapon-core"

  type Orc = {
    vitals: CreatureVitals,
    deathSavingThrows: DeathSavingThrowLifecycle,
    pool: FeatureUsePool,
  }

  type Breath = { orcDamage: int, casterDamage: int }

  type Question =
    | NoQuestion
    | OrcDropsToZero(Breath)
    | CasterConcentrationSave({ breath: Breath, orcEndures: bool, dc: int })

  var qOrc: Orc
  var qCasterVitals: CreatureVitals
  var qCasterConcentrates: bool
  var qBreathsLeft: int
  // The Dragonborn has taken the Attack action this turn.
  var qHasBreathed: bool
  var qQuestion: Question

  pure val CHARACTER_LEVEL: int = 5
  pure val PROFICIENCY_BONUS: int = 3
  // More than every breath together deals, so the caster never drops.
  pure val CASTER_HIT_POINTS: int = 70

  pure def characterVitals(
    hitPoints: int,
    hitPointMaximum: int,
    temporaryHitPoints: int,
  ): CreatureVitals = {
    kind: PlayerCharacter,
    hitPoints: hitPoints,
    hitPointMaximum: hitPointMaximum,
    temporaryHitPoints: temporaryHitPoints,
    dead: false,
    unconscious: false,
  }

  pure def orcAfterDamage(orc: Orc, damage: int, endures: bool): Orc =
    if (orc.vitals.dead) orc
    else if (orc.vitals.hitPoints > 0) {
      val result = resolveZeroHitPointReplacement(
        orc.vitals,
        orc.deathSavingThrows,
        orc.pool,
        { incomingDamage: damage, choosesFeature: endures },
      )
      {
        vitals: result.vitals,
        deathSavingThrows: result.deathSavingThrows,
        pool: result.pool,
      }
    } else {
      val result = applyDamageToZeroHitPointCreature(
        orc.vitals,
        orc.deathSavingThrows,
        damage,
        false,
      )
      { ...orc, vitals: result.vitals, deathSavingThrows: result.deathSavingThrows }
    }

  // The choice is there exactly when choosing it would change what happens.
  pure def orcHasTheChoice(orc: Orc, damage: int): bool =
    orc.vitals.hitPoints > 0 and
    resolveZeroHitPointReplacement(
      orc.vitals,
      orc.deathSavingThrows,
      orc.pool,
      { incomingDamage: damage, choosesFeature: true },
    ).admitted

  action init = {
    nondet orcHitPoints = Set(1, 4, 9, 15).oneOf()
    // With 15, some breaths kill the Orc outright.
    nondet orcHitPointMaximum = Set(15, 40).oneOf()
    nondet orcTemporaryHitPoints = Set(0, 3, 8).oneOf()
    nondet orcUses = Set(0, 1).oneOf()
    nondet casterConcentrates = Set(true, false).oneOf()
    all {
      qOrc' = {
        vitals: characterVitals(orcHitPoints, orcHitPointMaximum, orcTemporaryHitPoints),
        deathSavingThrows: resetDeathSavingThrowLifecycle,
        pool: { usesRemaining: orcUses, maximumUses: 1 },
      },
      qCasterVitals' = characterVitals(CASTER_HIT_POINTS, CASTER_HIT_POINTS, 0),
      qCasterConcentrates' = casterConcentrates,
      qBreathsLeft' = breathWeaponUsesPerLongRest(PROFICIENCY_BONUS),
      qHasBreathed' = false,
      qQuestion' = NoQuestion,
    }
  }

  action ask(question: Question): bool = all {
    qOrc' = qOrc,
    qCasterVitals' = qCasterVitals,
    qCasterConcentrates' = qCasterConcentrates,
    qBreathsLeft' = qBreathsLeft,
    qHasBreathed' = qHasBreathed,
    qQuestion' = question,
  }

  action settle(breath: Breath, orcEndures: bool, casterConcentrates: bool): bool = all {
    qOrc' = orcAfterDamage(qOrc, breath.orcDamage, orcEndures),
    qCasterVitals' =
      applyResolvedDamageToPositiveHitPoints(qCasterVitals, breath.casterDamage).vitals,
    qCasterConcentrates' = casterConcentrates,
    qBreathsLeft' = qBreathsLeft - 1,
    qHasBreathed' = true,
    qQuestion' = NoQuestion,
  }

  // The Orc has answered, or had nothing to answer.
  action damageCaster(breath: Breath, orcEndures: bool): bool =
    if (qCasterConcentrates)
      ask(CasterConcentrationSave({
        breath: breath,
        orcEndures: orcEndures,
        dc: concentrationSavingThrowDc(breath.casterDamage),
      }))
    else settle(breath, orcEndures, false)

  // Both dice of the 2d10 show the same face.
  action doBreathe = {
    nondet face = 1.to(10).oneOf()
    nondet orcSaves = Set(true, false).oneOf()
    nondet casterSaves = Set(true, false).oneOf()
    val rolled = breathWeaponDamageDice(CHARACTER_LEVEL) * face
    val breath = {
      orcDamage:
        if (orcSaves and not(qOrc.vitals.unconscious))
          breathWeaponSuccessfulSaveDamage(rolled)
        else rolled,
      casterDamage:
        if (casterSaves) breathWeaponSuccessfulSaveDamage(rolled) else rolled,
    }
    all {
      qQuestion == NoQuestion,
      not(qHasBreathed),
      qBreathsLeft > 0,
      if (orcHasTheChoice(qOrc, breath.orcDamage)) ask(OrcDropsToZero(breath))
      else damageCaster(breath, false),
    }
  }

  action doOrcChooses = {
    nondet endures = Set(true, false).oneOf()
    match qQuestion {
      | OrcDropsToZero(breath) => damageCaster(breath, endures)
      | _ => all { false, ask(NoQuestion) }
    }
  }

  action doSaveConcentration = {
    nondet succeeded = Set(true, false).oneOf()
    match qQuestion {
      | CasterConcentrationSave(asked) =>
          settle(asked.breath, asked.orcEndures, succeeded)
      | _ => all { false, ask(NoQuestion) }
    }
  }

  // Every creature has its turn. An Orc that is dying starts its own with a save.
  action doEndRound = {
    nondet deathSaveD20 = Set(1, 9, 10, 20).oneOf()
    val result = resolveStartTurnDeathSavingThrow(
      qOrc.vitals,
      qOrc.deathSavingThrows,
      unmodifiedDeathSavingThrowRoll(deathSaveD20),
    )
    all {
      qQuestion == NoQuestion,
      qHasBreathed,
      qOrc' = {
        ...qOrc,
        vitals: result.vitals,
        deathSavingThrows: result.deathSavingThrows,
      },
      qCasterVitals' = qCasterVitals,
      qCasterConcentrates' = qCasterConcentrates,
      qBreathsLeft' = qBreathsLeft,
      qHasBreathed' = false,
      qQuestion' = NoQuestion,
    }
  }

  action step = any {
    doBreathe,
    doOrcChooses,
    doSaveConcentration,
    doEndRound,
  }
}
