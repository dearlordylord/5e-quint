// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.HASTE_LETHARGY_LIFECYCLE
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.HASTE_LETHARGY_LIFECYCLE
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-haste-positive
//
// RAW trace:
// - .references/srd-5.2.1/spells.md#Haste: when the spell
//   ends, the target is Incapacitated and has Speed 0 until the end of its next
//   turn.
// - .references/srd-5.2.1/rules-glossary.md#Concentration: a Concentration
//   effect ends when its creator loses Concentration.
// - .references/srd-5.2.1/playing-the-game.md#Dropping-to-0-Hit-Points: a
//   creature at 0 Hit Points has the Unconscious condition, and
//   rules-glossary.md#Concentration ends Concentration on Incapacitated; a
//   caster that hasted itself still gets the lethargy.
// - .references/srd-5.2.1/spells.md#Dispel-Magic: a level-3 Dispel Magic
//   ends an ongoing level-3 Haste on the chosen creature.
// - UBIQUITOUS_LANGUAGE.md: Concentration, Incapacitated, Speed, Spell Effect.
//
// Boundary: literal lifecycle projection witness. Haste positive-effect
// arithmetic is owned by BATTLE.SPELL.HASTE_POSITIVE_EFFECTS; this slice covers
// only promotion, target Concentration break from promoted Incapacitated,
// dispel, duration expiry, replacement, a self-hasted caster dropping to 0 Hit
// Points, and target-turn cleanup of the spell-end lethargy rider.
module battleRuntimeHasteLethargyLifecycleMbt {
  import battleRuntimeWitnessProtocol.* from "./battle-runtime-witness-protocol"

  type WitnessHole = | HasteLethargyLifecycle

  type HasteLethargyLifecycleScenario =
    | Init
    | ConcentrationEnded
    | DispelEnded
    | DurationExpired
    | RecastReplacement
    | TargetConcentrationBroken
    | TargetTurnCleanupPreserved
    | SelfDroppedToZero

  type WitnessState = {
    qScenario: HasteLethargyLifecycleScenario,
    qCasterConcentrating: bool,
    qPositiveEffectCount: int,
    qLethargyConditionActive: bool,
    qLethargySpeedZeroActive: bool,
    qTargetIncapacitated: bool,
    qTargetWalkSpeedFeet: int,
    qTargetConcentrating: bool,
    qTargetConcentrationEffectActive: bool,
    qSpellSlotExpended: int,
    qCurrentSpellActionResourceCount: int,
    qPreexistingIncapacitatedPreserved: bool,
    protocol: WitnessProtocol[WitnessHole],
  }

  var qState: WitnessState

  pure def qScenario: HasteLethargyLifecycleScenario = qState.qScenario
  pure def qCasterConcentrating: bool = qState.qCasterConcentrating
  pure def qPositiveEffectCount: int = qState.qPositiveEffectCount
  pure def qLethargyConditionActive: bool = qState.qLethargyConditionActive
  pure def qLethargySpeedZeroActive: bool = qState.qLethargySpeedZeroActive
  pure def qTargetIncapacitated: bool = qState.qTargetIncapacitated
  pure def qTargetWalkSpeedFeet: int = qState.qTargetWalkSpeedFeet
  pure def qTargetConcentrating: bool = qState.qTargetConcentrating
  pure def qTargetConcentrationEffectActive: bool = qState.qTargetConcentrationEffectActive
  pure def qSpellSlotExpended: int = qState.qSpellSlotExpended
  pure def qCurrentSpellActionResourceCount: int = qState.qCurrentSpellActionResourceCount
  pure def qPreexistingIncapacitatedPreserved: bool = qState.qPreexistingIncapacitatedPreserved

  action recordProjection(
    scenario: HasteLethargyLifecycleScenario,
    casterConcentrating: bool,
    positiveEffectCount: int,
    lethargyConditionActive: bool,
    lethargySpeedZeroActive: bool,
    targetIncapacitated: bool,
    targetWalkSpeedFeet: int,
    targetConcentrating: bool,
    targetConcentrationEffectActive: bool,
    spellSlotExpended: int,
    currentSpellActionResourceCount: int,
    preexistingIncapacitatedPreserved: bool,
    protocol: WitnessProtocol[WitnessHole],
  ): bool = all {
    qState' = {
      qScenario: scenario,
      qCasterConcentrating: casterConcentrating,
      qPositiveEffectCount: positiveEffectCount,
      qLethargyConditionActive: lethargyConditionActive,
      qLethargySpeedZeroActive: lethargySpeedZeroActive,
      qTargetIncapacitated: targetIncapacitated,
      qTargetWalkSpeedFeet: targetWalkSpeedFeet,
      qTargetConcentrating: targetConcentrating,
      qTargetConcentrationEffectActive: targetConcentrationEffectActive,
      qSpellSlotExpended: spellSlotExpended,
      qCurrentSpellActionResourceCount: currentSpellActionResourceCount,
      qPreexistingIncapacitatedPreserved: preexistingIncapacitatedPreserved,
      protocol: protocol,
    },
  }

  action init = recordProjection(
    Init,
    false,
    0,
    false,
    false,
    false,
    30,
    false,
    false,
    0,
    0,
    false,
    witnessInit(HasteLethargyLifecycle),
  )

  action doBreakConcentration = all {
    qScenario == Init,
    recordProjection(
      ConcentrationEnded,
      false,
      0,
      true,
      true,
      true,
      0,
      false,
      false,
      1,
      0,
      false,
      witnessResolved(HasteLethargyLifecycle),
    ),
  }

  action doDispelHaste = all {
    qScenario == Init,
    recordProjection(
      DispelEnded,
      false,
      0,
      true,
      true,
      true,
      0,
      false,
      false,
      2,
      0,
      false,
      witnessResolved(HasteLethargyLifecycle),
    ),
  }

  action doExpireDuration = all {
    qScenario == Init,
    recordProjection(
      DurationExpired,
      false,
      0,
      true,
      true,
      true,
      0,
      false,
      false,
      1,
      0,
      false,
      witnessResolved(HasteLethargyLifecycle),
    ),
  }

  action doRecastReplacement = all {
    qScenario == Init,
    recordProjection(
      RecastReplacement,
      true,
      5,
      true,
      true,
      true,
      0,
      false,
      false,
      2,
      0,
      false,
      witnessResolved(HasteLethargyLifecycle),
    ),
  }

  action doBreakTargetConcentration = all {
    qScenario == Init,
    recordProjection(
      TargetConcentrationBroken,
      false,
      0,
      true,
      true,
      true,
      0,
      false,
      false,
      1,
      0,
      false,
      witnessResolved(HasteLethargyLifecycle),
    ),
  }

  action doCleanupWithPreexistingIncapacitated = all {
    qScenario == Init,
    recordProjection(
      TargetTurnCleanupPreserved,
      false,
      0,
      false,
      false,
      true,
      30,
      false,
      false,
      1,
      0,
      true,
      witnessResolved(HasteLethargyLifecycle),
    ),
  }

  action doDropSelfHastedCasterToZero = all {
    qScenario == Init,
    recordProjection(
      SelfDroppedToZero,
      false,
      0,
      true,
      true,
      true,
      0,
      false,
      false,
      1,
      0,
      false,
      witnessResolved(HasteLethargyLifecycle),
    ),
  }

  action step = any {
    doBreakConcentration,
    doDispelHaste,
    doExpireDuration,
    doRecastReplacement,
    doBreakTargetConcentration,
    doCleanupWithPreexistingIncapacitated,
    doDropSelfHastedCasterToZero,
  }
}
