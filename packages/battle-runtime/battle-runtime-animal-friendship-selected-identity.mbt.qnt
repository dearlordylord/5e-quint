// -*- mode: Bluespec; -*-

module battleRuntimeAnimalFriendshipSelectedIdentityMbt {
  import battleRuntimeWitnessProtocol.* from "./battle-runtime-witness-protocol"

  type WitnessHole = | CreatureTypeProtectionCharm

  type CreatureTypeProtectionAndCharmSelectedIdentityScenarioOutcome = | Init | Discovered | Resolved | DamageBreakResolved


  type WitnessState = {
    qBeastTargetAdmitted: bool,
    qHumanoidTargetAdmitted: bool,
    qTargetCharmed: bool,
    qAnimalFriendshipEffectPresent: bool,
    qActionAvailable: bool,
    qFirstLevelSlotsExpended: int,
    qScenarioOutcome: CreatureTypeProtectionAndCharmSelectedIdentityScenarioOutcome,
    protocol: WitnessProtocol[WitnessHole],
  }

  var qState: WitnessState

  pure def qBeastTargetAdmitted: bool = qState.qBeastTargetAdmitted
  pure def qHumanoidTargetAdmitted: bool = qState.qHumanoidTargetAdmitted
  pure def qTargetCharmed: bool = qState.qTargetCharmed
  pure def qAnimalFriendshipEffectPresent: bool = qState.qAnimalFriendshipEffectPresent
  pure def qActionAvailable: bool = qState.qActionAvailable
  pure def qFirstLevelSlotsExpended: int = qState.qFirstLevelSlotsExpended
  pure def qScenarioOutcome: CreatureTypeProtectionAndCharmSelectedIdentityScenarioOutcome = qState.qScenarioOutcome


  pure val initialProjection: WitnessState = {
    qBeastTargetAdmitted: false,
    qHumanoidTargetAdmitted: false,
    qTargetCharmed: false,
    qAnimalFriendshipEffectPresent: false,
    qActionAvailable: true,
    qFirstLevelSlotsExpended: 0,
    qScenarioOutcome: Init,
    protocol: witnessInit(CreatureTypeProtectionCharm),
  }

  action recordProjection(projection: WitnessState): bool = all {
    qState' = projection,
  }

  action init = recordProjection(initialProjection)

  action doDiscoverAnimalFriendshipBeastTargetAdmission = all {
    qScenarioOutcome == Init,
    recordProjection({
      ...initialProjection,
      qBeastTargetAdmitted: true,
      qScenarioOutcome: Discovered,
      protocol: witnessResolved(CreatureTypeProtectionCharm),
    }),
  }

  action doResolveAnimalFriendshipFailedSaveCharmed = all {
    qScenarioOutcome == Init,
    recordProjection({
      ...initialProjection,
      qBeastTargetAdmitted: true,
      qTargetCharmed: true,
      qAnimalFriendshipEffectPresent: true,
      qActionAvailable: false,
      qFirstLevelSlotsExpended: 1,
      qScenarioOutcome: Resolved,
      protocol: witnessResolved(CreatureTypeProtectionCharm),
    }),
  }

  action doResolveAnimalFriendshipCasterDamageBreak = all {
    qScenarioOutcome == Init,
    recordProjection({
      ...initialProjection,
      qBeastTargetAdmitted: true,
      qActionAvailable: false,
      qFirstLevelSlotsExpended: 1,
      qScenarioOutcome: DamageBreakResolved,
      protocol: witnessResolved(CreatureTypeProtectionCharm),
    }),
  }

  action step = any {
    doDiscoverAnimalFriendshipBeastTargetAdmission,
    doResolveAnimalFriendshipFailedSaveCharmed,
    doResolveAnimalFriendshipCasterDamageBreak,
  }
}
