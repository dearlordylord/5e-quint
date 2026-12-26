// -*- mode: Bluespec; -*-

// The Produce Flame row of the level 1 spatial witness table. The other rows
// are ordinary tests in src/level1-spatial-witness-selected-identity.test.ts.
//
// Issue #1328: qHurlCleanupClearedEmitter is wrong. Hurling the flame does not
// end the spell (.references/srd-5.2.1/spells.md:4386-4388), so the light must
// stay. Change it together with the engine.
module battleRuntimeLevel1SpatialWitnessSelectedIdentityMbt {
  import battleRuntimeWitnessProtocol.* from "./battle-runtime-witness-protocol"

  type WitnessHole = | WitnessProtocolHole

  type ProduceFlameScenarioOutcome =
    | Init
    | ProduceFlameHeldLightProjectionHurlCleanup

  type ProduceFlameWitnessState = {
    qLightEmitterCount: int,
    qDimLightEmitterCount: int,
    qOutlinedCreatureCount: int,
    qOutlinedObjectCount: int,
    qHeldLightInstalled: bool,
    qDurationTicks: int,
    qBrightProjectionIllumination: str,
    qHurlOffered: bool,
    qHurlTargetDamaged: bool,
    qHurlCleanupClearedEmitter: bool,
    qDurationCleanupClearedEmitter: bool,
    qProjectedIllumination: str,
    qOrdinarySightObscurement: str,
    qDarkvisionSightObscurement: str,
    qMismatchedWitnessIllumination: str,
    qObscurementZoneCount: int,
    qCasterConcentrating: bool,
    qMagicActionAvailable: bool,
    qBonusActionAvailable: bool,
    qScenarioOutcome: ProduceFlameScenarioOutcome,
    protocol: WitnessProtocol[WitnessHole],
  }

  var qState: ProduceFlameWitnessState

  pure val qProduceFlameTenMinuteDurationTicks: int = 100

  pure val initialState: ProduceFlameWitnessState = {
    qLightEmitterCount: 0,
    qDimLightEmitterCount: 0,
    qOutlinedCreatureCount: 0,
    qOutlinedObjectCount: 0,
    qHeldLightInstalled: false,
    qDurationTicks: 0,
    qBrightProjectionIllumination: "darkness",
    qHurlOffered: false,
    qHurlTargetDamaged: false,
    qHurlCleanupClearedEmitter: false,
    qDurationCleanupClearedEmitter: false,
    qProjectedIllumination: "darkness",
    qOrdinarySightObscurement: "heavilyObscured",
    qDarkvisionSightObscurement: "lightlyObscured",
    qMismatchedWitnessIllumination: "darkness",
    qObscurementZoneCount: 0,
    qCasterConcentrating: false,
    qMagicActionAvailable: true,
    qBonusActionAvailable: true,
    qScenarioOutcome: Init,
    protocol: witnessInit(WitnessProtocolHole),
  }

  action init = qState' = initialState

  action doProduceFlameHeldLightProjectionHurlCleanup = all {
    qState.qScenarioOutcome == Init,
    qState' = {
      ...initialState,
      qLightEmitterCount: 1,
      qHeldLightInstalled: true,
      qDurationTicks: qProduceFlameTenMinuteDurationTicks,
      qBrightProjectionIllumination: "brightLight",
      qHurlOffered: true,
      qHurlTargetDamaged: true,
      qHurlCleanupClearedEmitter: true,
      qDurationCleanupClearedEmitter: true,
      qProjectedIllumination: "dimLight",
      qOrdinarySightObscurement: "lightlyObscured",
      qDarkvisionSightObscurement: "unobscured",
      qBonusActionAvailable: false,
      qScenarioOutcome: ProduceFlameHeldLightProjectionHurlCleanup,
      protocol: witnessResolved(WitnessProtocolHole),
    },
  }

  action step = any {
    doProduceFlameHeldLightProjectionHurlCleanup,
  }
}
