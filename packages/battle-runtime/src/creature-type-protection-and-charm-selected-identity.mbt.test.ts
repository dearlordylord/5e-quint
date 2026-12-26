// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1H-ANIMAL-FRIENDSHIP animal_friendship
// UNIT-IDENTITY-REPLAY: L1H-ANIMAL-FRIENDSHIP animal_friendship doDiscoverAnimalFriendshipBeastTargetAdmission doResolveAnimalFriendshipFailedSaveCharmed doResolveAnimalFriendshipCasterDamageBreak
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_TYPE_PROTECTION_AND_CONDITION_PREVENTION
import { describe, it } from "vitest";
import { defineSelectedIdentityReplayAndQntReplay } from "./selected-identity-witness.test-support.ts";
import {
  defineDriver,
  reducerRoutedProtectionCharmStateCheck,
  type ReducerRouteEvent,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import {
  type CreatureTypeProtectionAndCharmSelectedIdentityAction,
  type SelectedUnitIdentityReplay,
  type SelectedCreatureTypeProtectionAndCharmSpellUnitId,
  creatureTypeProtectionAndCharmDiscoveries,
  expectedProjection,
  animalFriendshipBattle,
  animalFriendshipSpellAct,
  initialProtectionCharmRoute,
  publicAnimalFriendshipFailedSaveRoute,
  publicAnimalFriendshipCasterDamageBreakRoute,
  publicProtectionFromEvilAndGoodAttackRollModeRoute,
  publicProtectionFromEvilAndGoodPreventionRoute,
  publicProtectionFromEvilAndGoodRelevantSaveRoute,
  resolveProtectionFromEvilAndGoodWalk,
  routeEventsOf,
  routeEventsWithSubject,
} from "./creature-type-protection-and-charm-selected-identity.test-support.ts";

const CREATURE_TYPE_PROTECTION_AND_CHARM_SELECTED_IDENTITY_SCENARIO_OUTCOME_BY_TAG =
  {
    Init: "init",
    Discovered: "discovered",
    Resolved: "resolved",
    DamageBreakResolved: "damageBreakResolved",
    ProtectionResolved: "protectionResolved",
    ProtectionAttackProjected: "protectionAttackProjected",
    ProtectionCharmPrevented: "protectionCharmPrevented",
    ProtectionRelevantSaveResolved: "protectionRelevantSaveResolved",
  } as const;

const selectedUnitIdentityReplays = [
  {
    taskId: "L1H-ANIMAL-FRIENDSHIP",
    unitId: "animal_friendship",
    actions: [
      "doDiscoverAnimalFriendshipBeastTargetAdmission",
      "doResolveAnimalFriendshipFailedSaveCharmed",
      "doResolveAnimalFriendshipCasterDamageBreak",
    ],
    sequences: [
      {
        name: "beast-target-admitted-and-humanoid-excluded",
        actions: ["doDiscoverAnimalFriendshipBeastTargetAdmission"],
        expected: expectedProjection({
          beastTargetAdmitted: true,
          lastResult: "discovered",
        }),
      },
      {
        name: "failed-wisdom-saving-throw-applies-source-owned-charmed",
        actions: ["doResolveAnimalFriendshipFailedSaveCharmed"],
        expected: expectedProjection({
          beastTargetAdmitted: true,
          targetCharmed: true,
          animalFriendshipEffectPresent: true,
          actionAvailable: false,
          firstLevelSlotsExpended: 1,
          lastResult: "resolved",
        }),
      },
      {
        name: "caster-damage-break-clears-source-owned-charmed",
        actions: ["doResolveAnimalFriendshipCasterDamageBreak"],
        expected: expectedProjection({
          beastTargetAdmitted: true,
          actionAvailable: false,
          firstLevelSlotsExpended: 1,
          lastResult: "damageBreakResolved",
        }),
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

const protectionCharmRouteDriverSchema = {
  init: {},
  doDiscoverAnimalFriendshipBeastTargetAdmission: {},
  doResolveAnimalFriendshipFailedSaveCharmed: {},
  doResolveAnimalFriendshipCasterDamageBreak: {},
  doResolveProtectionFromEvilAndGoodKnownWillingTargetProtection: {},
  doProjectProtectionFromEvilAndGoodScopedAttackDisadvantage: {},
  doPreventProtectionFromEvilAndGoodScopedCharmAndPossession: {},
  doResolveProtectionFromEvilAndGoodRelevantCharmSaveAdvantage: {},
} as const;

function createPublicProtectionCharmRouteDriver() {
  return defineDriver(protectionCharmRouteDriverSchema, () => {
    let route: readonly ReducerRouteEvent[] = initialProtectionCharmRoute();
    return {
      init: () => {
        route = initialProtectionCharmRoute();
      },
      doDiscoverAnimalFriendshipBeastTargetAdmission: () => {
        route = publicAnimalFriendshipTargetAdmissionRoute();
      },
      doResolveAnimalFriendshipFailedSaveCharmed: () => {
        route = publicAnimalFriendshipFailedSaveRoute();
      },
      doResolveAnimalFriendshipCasterDamageBreak: () => {
        route = publicAnimalFriendshipCasterDamageBreakRoute();
      },
      doResolveProtectionFromEvilAndGoodKnownWillingTargetProtection: () => {
        route = publicProtectionFromEvilAndGoodResolvedRoute();
      },
      doProjectProtectionFromEvilAndGoodScopedAttackDisadvantage: () => {
        route = publicProtectionFromEvilAndGoodAttackRollModeRoute();
      },
      doPreventProtectionFromEvilAndGoodScopedCharmAndPossession: () => {
        route = publicProtectionFromEvilAndGoodPreventionRoute();
      },
      doResolveProtectionFromEvilAndGoodRelevantCharmSaveAdvantage: () => {
        route = publicProtectionFromEvilAndGoodRelevantSaveRoute();
      },
      getState: () => ({ route }),
    };
  });
}

describe("Creature Type Protection and Charm public reducer qRoute replay", () => {
  it(
    "observes copied protection/charm qRoute through public battle runtime entrypoints",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-creature-type-protection-and-charm-selected-identity.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createPublicProtectionCharmRouteDriver(),
        maxSteps: 1,
        stateCheck: reducerRoutedProtectionCharmStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

defineSelectedIdentityReplayAndQntReplay({
  describeLabel: "Creature Type Protection and Charm selected identity replay",
  taskId: "creature-type-protection-and-charm-selected-identity",
  specFile: mbtSpecPath(
    import.meta.dirname,
    "battle-runtime-creature-type-protection-and-charm-selected-identity.mbt.qnt",
  ),
  quintStateField: "qState",
  quintStateFieldPrefix: "q",
  witnessProtocolField: "protocol",
  quintFieldNames: { lastResult: "qScenarioOutcome" },
  quintVariantFieldTags: {
    lastResult:
      CREATURE_TYPE_PROTECTION_AND_CHARM_SELECTED_IDENTITY_SCENARIO_OUTCOME_BY_TAG,
  },
  projectionSchema: {
    beastTargetAdmitted: "bool",
    humanoidTargetAdmitted: "bool",
    knownWillingProtectionTargetAdmitted: "bool",
    plainProtectionTargetRejected: "bool",
    protectionEffectPresent: "bool",
    scopedAttackRollDisadvantage: "bool",
    unscopedAttackRollNormal: "bool",
    scopedCharmPrevented: "bool",
    unscopedCharmApplied: "bool",
    scopedPossessionPrevented: "bool",
    unscopedPossessionUnprevented: "bool",
    relevantCharmSaveHasAdvantage: "bool",
    relevantCharmSaveCleared: "bool",
    relevantCharmSiblingPreserved: "bool",
    targetCharmed: "bool",
    animalFriendshipEffectPresent: "bool",
    actionAvailable: "bool",
    firstLevelSlotsExpended: "int",
    lastResult: "variant",
  },
  initialProjection: expectedProjection(),
  units: selectedUnitIdentityReplays.map((replay) => ({
    unitId: replay.unitId,
    procedures: replay.sequences.map((sequence) => {
      const actionName = singleReplayAction(
        replay.unitId,
        sequence.name,
        sequence.actions,
      );
      return {
        actionName,
        discover: creatureTypeProtectionAndCharmDiscoveries[actionName],
      };
    }),
  })),
});

function singleReplayAction(
  unitId: SelectedCreatureTypeProtectionAndCharmSpellUnitId,
  sequenceName: string,
  actions: readonly CreatureTypeProtectionAndCharmSelectedIdentityAction[],
): CreatureTypeProtectionAndCharmSelectedIdentityAction {
  if (actions.length !== 1 || actions[0] === undefined) {
    throw new Error(
      `Expected single Creature Type Protection and Charm selected identity replay action for ${unitId}:${sequenceName}.`,
    );
  }
  return actions[0];
}

function publicAnimalFriendshipTargetAdmissionRoute(): readonly ReducerRouteEvent[] {
  const state = animalFriendshipBattle();
  const act = animalFriendshipSpellAct(state);
  return [
    ...initialProtectionCharmRoute(),
    ...routeEventsWithSubject(act, "creatureTypeTargetAdmission"),
  ];
}

function publicProtectionFromEvilAndGoodResolvedRoute(): readonly ReducerRouteEvent[] {
  const resolved = resolveProtectionFromEvilAndGoodWalk();
  return [
    ...initialProtectionCharmRoute(),
    ...routeEventsOf(resolved.act),
    ...routeEventsOf(resolved.resolved),
  ];
}
