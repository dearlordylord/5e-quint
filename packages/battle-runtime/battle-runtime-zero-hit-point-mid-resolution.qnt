// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.PROTOCOL.ZERO_HIT_POINT_MID_RESOLUTION
//
// What one beam of Eldritch Blast leaves for the next, when one of the two
// creatures it can strike concentrates on Shield of Faith on the other. The
// beams are attacks one after another, so each meets the Armor Class and the
// Hit Points that the beams before it left.
//
// RAW anchors, in .references/srd-5.2.1:
// - spells.md:2057: a separate attack roll for each beam, at the same target
//   or at different ones.
// - spells.md:4924-4926: Shield of Faith needs Concentration and gives a
//   creature +2 to AC.
// - rules-glossary.md:457: damage calls for a Concentration save.
// - rules-glossary.md:459: Concentration ends with the Incapacitated condition.
// - rules-glossary.md:1507-1511: an Unconscious creature is Incapacitated and
//   Prone, and stays Prone when it wakes. It drops whatever it is holding.
//   Attack rolls against it have Advantage.
// - rules-glossary.md:1189: an attack roll against a Prone creature has
//   Disadvantage unless the attacker is within 5 feet.
// - playing-the-game.md:1229: a creature at 0 Hit Points that doesn't die is
//   Unconscious.
//
// The attack roll and its mode, Armor Class, damage and Death Saving Throws come
// from their own cores. Out of scope: aiming the beams, Temporary Hit Points,
// Resistance, an attacker within 5 feet and a creature that rights itself.
module battleRuntimeZeroHitPointMidResolution {
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import zeroHitPointLifecycle.* from "../shared-algebras/proofs/rule-core/zero-hit-point-lifecycle"
  import coverDefenseCore.* from "../shared-algebras/proofs/rule-core/cover-defense-core"
  import armorClassCollectorCore.* from "../shared-algebras/proofs/rule-core/armor-class-collector-core"
  import attackRollDamageDiceCore.* from "../shared-algebras/proofs/rule-core/attack-roll-damage-dice-core"
  import d20TestCircumstanceCore.* from "../shared-algebras/proofs/rule-core/d20-test-circumstance-core"

  type BeamTarget =
    | ShieldSource
    | ShieldedAlly

  type BeamCreature = {
    vitals: CreatureVitals,
    deathSavingThrows: DeathSavingThrowLifecycle,
    prone: bool,
    weaponInHand: bool,
  }

  // shieldUp: the source concentrates on Shield of Faith on the ally.
  type BeamSequenceState = {
    source: BeamCreature,
    ally: BeamCreature,
    shieldUp: bool,
  }

  pure val shieldOfFaithArmorClassBonus: int = 2
  pure val beamCriticalThreshold: int = 20

  pure def standingBeamCreature(hitPoints: int, hitPointMaximum: int): BeamCreature = {
    vitals: {
      kind: PlayerCharacter,
      hitPoints: hitPoints,
      hitPointMaximum: hitPointMaximum,
      temporaryHitPoints: 0,
      dead: false,
      unconscious: false,
    },
    deathSavingThrows: resetDeathSavingThrowLifecycle,
    prone: false,
    weaponInHand: true,
  }

  pure def beamCreature(state: BeamSequenceState, target: BeamTarget): BeamCreature =
    match target {
      | ShieldSource => state.source
      | ShieldedAlly => state.ally
    }

  // What the creature has besides its own Armor Class.
  pure def beamArmorClassBonuses(state: BeamSequenceState, target: BeamTarget): List[int] =
    if (target == ShieldedAlly and state.shieldUp) [shieldOfFaithArmorClassBonus]
    else []

  pure def beamAttackRollMode(
    state: BeamSequenceState,
    target: BeamTarget,
    distanceFeet: int,
  ): AttackRollModeResult = {
    val creature = beamCreature(state, target)
    d20TestRollModeWithConditions(
      { advantage: creature.vitals.unconscious, disadvantage: false },
      noAttackerAttackRollConditions,
      { ...noTargetAttackRollConditions, prone: creature.prone },
      distanceFeet,
    )
  }

  pure def beamTargetArmorClass(
    state: BeamSequenceState,
    target: BeamTarget,
    ownArmorClass: int,
  ): int =
    collectedArmorClass({
      ownBaseCalculation: ownArmorClass,
      wearingArmor: false,
      spellBaseCalculations: [],
      modifiers: beamArmorClassBonuses(state, target),
      floors: [],
      cover: NoCover,
    })

  pure def beamAttackOutcome(
    state: BeamSequenceState,
    target: BeamTarget,
    ownArmorClass: int,
    naturalD20: int,
    total: int,
  ): AttackRollOutcome =
    resolveAttackRoll({
      naturalD20: naturalD20,
      total: total,
      armorClass: beamTargetArmorClass(state, target, ownArmorClass),
      criticalThreshold: beamCriticalThreshold,
    })

  // A source that drops is Incapacitated, so no save can keep the shield.
  pure def beamNeedsConcentrationSave(
    state: BeamSequenceState,
    target: BeamTarget,
    damage: int,
  ): bool =
    target == ShieldSource and state.shieldUp and
    damage < state.source.vitals.hitPoints

  pure def beamCreatureAfterDamage(
    creature: BeamCreature,
    damage: int,
    critical: bool,
  ): BeamCreature =
    if (creature.vitals.hitPoints > 0) {
      val result = applyResolvedDamageToPositiveHitPoints(creature.vitals, damage)
      {
        vitals: result.vitals,
        deathSavingThrows: deathSavingThrowLifecycleAfterPositiveHitPointDamage(
          creature.deathSavingThrows,
          result,
        ),
        prone: creature.prone or result.vitals.unconscious,
        weaponInHand: creature.weaponInHand and not(result.vitals.unconscious),
      }
    } else {
      val result = applyDamageToZeroHitPointCreature(
        creature.vitals,
        creature.deathSavingThrows,
        damage,
        critical,
      )
      {
        ...creature,
        vitals: result.vitals,
        deathSavingThrows: result.deathSavingThrows,
      }
    }

  // A successful save keeps the spell only for a source who stays conscious.
  // The save's result matters only when beamNeedsConcentrationSave.
  pure def resolveBeamDamage(
    state: BeamSequenceState,
    target: BeamTarget,
    damage: int,
    critical: bool,
    concentrationSaveSucceeded: bool,
  ): BeamSequenceState = {
    val damaged = beamCreatureAfterDamage(beamCreature(state, target), damage, critical)
    match target {
      | ShieldedAlly => { ...state, ally: damaged }
      | ShieldSource => {
          ...state,
          source: damaged,
          shieldUp:
            state.shieldUp and
            concentrationSaveSucceeded and
            not(damaged.vitals.unconscious) and
            not(damaged.vitals.dead),
        }
    }
  }
}
