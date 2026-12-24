// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.unarmed-strike-damage-type-choice
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt unit-feature.unarmed-strike-damage-type-choice

module battleRuntimeEmpoweredStrikesMbt {
  import battleRuntimeWitnessProtocol.* from "./battle-runtime-witness-protocol"
  import unitFeatureUnarmedStrikeDamageTypeCore.* from "../shared-algebras/proofs/rule-core/unit-feature-unarmed-strike-damage-type-core"

  // RAW anchors:
  // - .references/srd-5.2.1/classes.md:5204: Empowered Strikes. Whenever you
  //   deal damage with your Unarmed Strike, it can deal your choice of Force
  //   damage or its normal damage type.
  // - .references/srd-5.2.1/rules-glossary.md: Vulnerability doubles the
  //   damage of that type.

  type WitnessHole = | WitnessProtocolHole

  type EmpoweredStrikesScenarioOutcome =
    | Init
    | BludgeoningStrike
    | ForceStrike
    | ForgedFireStrikeRejected

  type EmpoweredStrikesWitnessState = {
    qTargetHpLost: int,
    qScenarioOutcome: EmpoweredStrikesScenarioOutcome,
    protocol: WitnessProtocol[WitnessHole],
  }

  var qState: EmpoweredStrikesWitnessState

  pure def scenarioOutcome: EmpoweredStrikesScenarioOutcome = qState.qScenarioOutcome

  pure val empoweredStrike = {
    normalDamageType: Bludgeoning,
    forceDamageTypeChoice: true,
  }

  // An Unarmed Strike hit deals 1 + Strength modifier 3 to a Skeleton, which
  // has Vulnerability to Bludgeoning damage.
  pure val witnessedStrikeDamage: int = 1 + 3

  pure def skeletonHpLost(damageType: UnarmedStrikeDamageType): int =
    if (not(unarmedStrikeDamageTypeAllowed(empoweredStrike, damageType))) 0
    else if (damageType == Bludgeoning) 2 * witnessedStrikeDamage
    else witnessedStrikeDamage

  action recordProjection(
    targetHpLost: int,
    lastResult: EmpoweredStrikesScenarioOutcome,
  ): bool = all {
    qState' = {
      qTargetHpLost: targetHpLost,
      qScenarioOutcome: lastResult,
      protocol:
        if (lastResult == Init) witnessInit(WitnessProtocolHole)
        else if (lastResult == ForgedFireStrikeRejected)
          witnessInvalid(WitnessProtocolHole, WUnsupportedActOption)
        else witnessResolved(WitnessProtocolHole),
    },
  }

  action init = recordProjection(0, Init)

  action doBludgeoningStrike = all {
    scenarioOutcome == Init,
    recordProjection(skeletonHpLost(Bludgeoning), BludgeoningStrike),
  }

  action doForceStrike = all {
    scenarioOutcome == Init,
    recordProjection(skeletonHpLost(Force), ForceStrike),
  }

  action doForgedFireStrikeRejected = all {
    scenarioOutcome == Init,
    recordProjection(skeletonHpLost(Fire), ForgedFireStrikeRejected),
  }

  action step = any {
    doBludgeoningStrike,
    doForceStrike,
    doForgedFireStrikeRejected,
  }
}
