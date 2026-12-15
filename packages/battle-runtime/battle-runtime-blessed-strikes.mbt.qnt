// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.class-cantrip-damage-modifier
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt unit-feature.class-cantrip-damage-modifier

module battleRuntimeBlessedStrikesMbt {
  import battleRuntimeWitnessProtocol.* from "./battle-runtime-witness-protocol"
  import unitFeatureClassCantripDamageModifierCore.* from "../shared-algebras/proofs/rule-core/unit-feature-class-cantrip-damage-modifier-core"

  // RAW anchors:
  // - .references/srd-5.2.1/classes.md:2243: Divine Strike, once on each of
  //   your turns, a weapon hit on a creature can deal an extra 1d8 Necrotic or
  //   Radiant damage (your choice).
  // - .references/srd-5.2.1/classes.md:2245: Potent Spellcasting adds the
  //   Wisdom modifier to the damage you deal with any Cleric cantrip.

  type WitnessHole = | WitnessProtocolHole

  type BlessedStrikesScenarioOutcome =
    | Init
    | DivineStrikeRadiantHit
    | DivineStrikeDeclined
    | PotentSpellcastingCantrip

  type BlessedStrikesWitnessState = {
    qTargetHpLost: int,
    qRiderUsesThisTurn: int,
    qScenarioOutcome: BlessedStrikesScenarioOutcome,
    protocol: WitnessProtocol[WitnessHole],
  }

  var qState: BlessedStrikesWitnessState

  pure def scenarioOutcome: BlessedStrikesScenarioOutcome = qState.qScenarioOutcome

  // A longsword hit rolled as 2, plus the attack's ability modifier +3, on a
  // target with 10 Hit Points.
  pure val witnessedWeaponDamage: int = 2 + 3
  // The Divine Strike die rolled as 4.
  pure val witnessedDivineStrikeDamage: int = 4
  // Sacred Flame's 2d8 rolled as 4 + 4, cast with Wisdom 16.
  pure val witnessedCantripDamage: int =
    classCantripDamage({
      isCantrip: true,
      castThroughFeatureClass: true,
      abilityModifier: 3,
      rolledDamage: 8,
    })

  action recordProjection(
    targetHpLost: int,
    riderUsesThisTurn: int,
    lastResult: BlessedStrikesScenarioOutcome,
  ): bool = all {
    qState' = {
      qTargetHpLost: targetHpLost,
      qRiderUsesThisTurn: riderUsesThisTurn,
      qScenarioOutcome: lastResult,
      protocol:
        if (lastResult == Init) witnessInit(WitnessProtocolHole)
        else witnessResolved(WitnessProtocolHole),
    },
  }

  action init = recordProjection(0, 0, Init)

  action doDivineStrikeRadiantHit = all {
    scenarioOutcome == Init,
    recordProjection(
      witnessedWeaponDamage + witnessedDivineStrikeDamage,
      1,
      DivineStrikeRadiantHit,
    ),
  }

  action doDivineStrikeDeclined = all {
    scenarioOutcome == Init,
    recordProjection(witnessedWeaponDamage, 0, DivineStrikeDeclined),
  }

  action doPotentSpellcastingCantrip = all {
    scenarioOutcome == Init,
    recordProjection(witnessedCantripDamage, 0, PotentSpellcastingCantrip),
  }

  action step = any {
    doDivineStrikeRadiantHit,
    doDivineStrikeDeclined,
    doPotentSpellcastingCantrip,
  }
}
