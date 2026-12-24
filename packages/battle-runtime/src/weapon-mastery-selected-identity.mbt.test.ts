import {
  admittedWeaponMasterySupportProfile,
  battleResolutionHolesForTest,
  withHitOrder,
  withSimultaneousEffectOrder,
} from "./battle-runtime.test-support.ts";
import {
  unitId as parseSharedUnitId,
  type UnitId,
} from "@dnd/shared/game-facts";
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay weapon-mastery-properties mastery_sap mastery_topple mastery_cleave
// UNIT-IDENTITY-REPLAY: weapon-mastery-properties mastery_sap doResolveSapMasteryPropertyHit
// UNIT-IDENTITY-REPLAY: weapon-mastery-properties mastery_topple doResolveToppleMasteryPropertyFailedSavingThrow
// UNIT-IDENTITY-REPLAY: weapon-mastery-properties mastery_cleave doResolveCleaveMasteryPropertySecondTargetHit doResolveCleaveMasteryPropertyWithoutSecondTarget
// RAW trace:
// - .references/srd-5.2.1/equipment.md#Mastery Properties defines weapon
//   mastery properties as weapon-carried properties unlocked by a feature.
// - .references/srd-5.2.1/equipment.md#Sap defines the on-hit next attack-roll
//   Disadvantage rider.
// - .references/srd-5.2.1/equipment.md#Topple defines the on-hit Constitution
//   Saving Throw and Prone condition rider.
// - .references/srd-5.2.1/equipment.md#Cleave defines the on-hit optional
//   once-per-turn second melee attack and weapon-damage rider.
// - UBIQUITOUS_LANGUAGE.md: Mastery Property, Weapon Mastery, Attack Roll,
//   Saving Throw, Condition, Rider, and Hit Points.
import { expect, it } from "vitest";
import {
  resolveBattleSubject,
  characterAttackSubjectForTest,
  attackExecutionSelectionForSubjectForTest,
  attackTargetSpatialFact,
} from "./battle-runtime.test-support.ts";
import { admitResolvedCharacterWeaponAttackExecutionWeapon } from "./battle-runtime.test-support.ts";
import { battleObjectId } from "./identity.ts";

import {
  defineDriver,
  focusedMbtMaxSteps,
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  reducerRoutedWeaponMasteryPropertyStateCheck,
  run,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { Result } from "effect";
import { battleReducerRouteEventsForDiscoveredAct } from "./battle-reducer/reducer-route.ts";
import {
  defaultArmorClassState,
  loadoutHandUses,
} from "@dnd/shared-algebras/armor-class-algebra";

import {
  abilityModifier,
  attackBonus,
  DieRollResult,
  Hp,
  movementFeet,
} from "@dnd/shared/types";
import {
  buildUnitCatalog,
  resolveWeaponMasteryReference,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";

import {
  WEAPON_MASTERY_SAP_SUPPORT_PROFILE,
  battleReducerStartRouteEvent,
  battleId,
  characterId,
  combatantId,
  discoverBattleActCandidates,
  initiativeScore,
  snapshotBattle,
  startBattle,
  type BattleCreatureInit,
  type CharacterBattleCreatureInit,
  type BattleFill,
  type BattleHole,
  type BattleReducerRouteEvent,
  type BattleResolutionResult,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { defineSelectedIdentityReplayAndQntReplay } from "./selected-identity-witness.test-support.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";

type WeaponMasteryProjection = {
  readonly primaryTargetHp: number;
  readonly secondTargetHp: number;
  readonly actionAvailable: boolean;
  readonly primaryTargetHasSapEffect: boolean;
  readonly primaryTargetProne: boolean;
  readonly cleaveUsed: boolean;
  readonly lastResult: "init" | "needsHoles" | "resolved";
};

const attackerId = combatantId("weapon-mastery-property-attacker");
const primaryTargetId = combatantId("weapon-mastery-property-primary-target");
const secondTargetId = combatantId("weapon-mastery-property-second-target");

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error("Weapon Mastery selected identity Unit catalog must build.");
}
const unitLibrary = unitCatalogResult.catalog;

const weaponMasteryPropertyScenarios = {
  mastery_sap: {
    attackName: "Longsword",
    weaponUnitId: "weapon_longsword",
    grip: "one_handed",
  },
  mastery_topple: {
    attackName: "Quarterstaff",
    weaponUnitId: "weapon_quarterstaff",
    grip: "one_handed",
  },
  mastery_cleave: {
    attackName: "Greataxe",
    weaponUnitId: "weapon_greataxe",
    grip: "two_handed",
  },
} as const;
type WeaponMasteryPropertyUnitId = keyof typeof weaponMasteryPropertyScenarios;

const weaponMasteryPropertyRouteReplayDriverSchema = {
  init: {},
  doRouteSapPropertyActiveEffectRider: {},
  doRouteTopplePropertySaveGate: {},
  doRouteTopplePropertyConditionRider: {},
  doRouteCleavePropertyDecision: {},
  doRouteCleavePropertySecondTarget: {},
  doRouteCleavePropertySecondAttack: {},
  doRouteCleavePropertySecondDamage: {},
  doRouteTopplePropertyConditionRiderReplay: {},
  doRouteCleavePropertySecondDamageReplay: {},
  stepRouteSapPropertyActiveEffectRider: {},
  stepRouteTopplePropertyConditionRider: {},
  stepRouteCleavePropertySecondDamage: {},
} as const;

type WeaponMasteryPropertyRouteReplayProjection = {
  readonly route: readonly BattleReducerRouteEvent[];
};

defineSelectedIdentityReplayAndQntReplay({
  describeLabel: "Weapon Mastery selected identity replay",
  taskId: "weapon-mastery-properties",
  specFile: mbtSpecPath(
    import.meta.dirname,
    "battle-runtime-weapon-mastery-selected-identity.mbt.qnt",
  ),
  projectionSchema: {
    primaryTargetHp: "int",
    secondTargetHp: "int",
    actionAvailable: "bool",
    primaryTargetHasSapEffect: "bool",
    primaryTargetProne: "bool",
    cleaveUsed: "bool",
    lastResult: "variant",
  },
  witnessProtocolField: "qProtocol",
  witnessDecodeHole: weaponMasteryWitnessHole,
  quintFieldNames: { lastResult: "qScenarioOutcome" },
  quintVariantFieldTags: {
    lastResult: {
      Init: "init",
      NeedsHoles: "needsHoles",
      Resolved: "resolved",
    },
  },
  initialProjection: initialProjection("mastery_sap"),
  units: [
    {
      unitId: "mastery_sap",
      procedures: [
        {
          actionName: "doResolveSapMasteryPropertyHit",
          discover: () => resolveSapMasteryPropertyHit(),
        },
      ],
    },
    {
      unitId: "mastery_topple",
      procedures: [
        {
          actionName: "doResolveToppleMasteryPropertyFailedSavingThrow",
          discover: () => resolveToppleMasteryPropertyFailedSavingThrow(),
        },
      ],
    },
    {
      unitId: "mastery_cleave",
      procedures: [
        {
          actionName: "doResolveCleaveMasteryPropertySecondTargetHit",
          discover: () => resolveCleaveMasteryPropertySecondTargetHit(),
        },
        {
          actionName: "doResolveCleaveMasteryPropertyWithoutSecondTarget",
          discover: () => resolveCleaveMasteryPropertyWithoutSecondTarget(),
        },
      ],
    },
  ],
});

it(
  "compares Weapon Mastery property public reducer routes to copied qRoute",
  async () => {
    await run({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-weapon-mastery-selected-identity.route.mbt.qnt",
      ),
      init: "init",
      step: "stepRouteSapPropertyActiveEffectRider",
      driver: createWeaponMasteryPropertyRouteReplayDriver(),
      backend: "typescript",
      nTraces: 1,
      maxSteps: focusedMbtMaxSteps(1),
      stateCheck: reducerRoutedWeaponMasteryPropertyStateCheck,
    });
    await run({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-weapon-mastery-selected-identity.route.mbt.qnt",
      ),
      init: "init",
      step: "stepRouteTopplePropertyConditionRider",
      driver: createWeaponMasteryPropertyRouteReplayDriver(),
      backend: "typescript",
      nTraces: 1,
      maxSteps: focusedMbtMaxSteps(1),
      stateCheck: reducerRoutedWeaponMasteryPropertyStateCheck,
    });
    await run({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-weapon-mastery-selected-identity.route.mbt.qnt",
      ),
      init: "init",
      step: "stepRouteCleavePropertySecondDamage",
      driver: createWeaponMasteryPropertyRouteReplayDriver(),
      backend: "typescript",
      nTraces: 1,
      maxSteps: focusedMbtMaxSteps(1),
      stateCheck: reducerRoutedWeaponMasteryPropertyStateCheck,
    });
  },
  MBT_TEST_TIMEOUT_MS,
);

function createWeaponMasteryPropertyRouteReplayDriver() {
  return defineDriver(weaponMasteryPropertyRouteReplayDriverSchema, () => {
    let route: readonly BattleReducerRouteEvent[] =
      observeInitialWeaponMasteryPropertyRoute("mastery_sap");

    function reset(): void {
      route = observeInitialWeaponMasteryPropertyRoute("mastery_sap");
    }

    function recordSapRoute(): void {
      route = observeSapMasteryPropertyRoute();
    }

    function recordToppleSaveGateRoute(): void {
      route = observeToppleMasteryPropertySaveGateRoute();
    }

    function recordToppleConditionRoute(): void {
      route = observeToppleMasteryPropertyConditionRoute();
    }

    function recordCleaveDecisionRoute(): void {
      route = observeCleaveMasteryPropertyDecisionRoute();
    }

    function recordCleaveSecondTargetRoute(): void {
      route = observeCleaveMasteryPropertySecondTargetRoute();
    }

    function recordCleaveSecondAttackRoute(): void {
      route = observeCleaveMasteryPropertySecondAttackRoute();
    }

    function recordCleaveSecondDamageRoute(): void {
      route = observeCleaveMasteryPropertySecondDamageRoute();
    }

    reset();

    return {
      init: reset,
      doRouteSapPropertyActiveEffectRider: recordSapRoute,
      doRouteTopplePropertySaveGate: recordToppleSaveGateRoute,
      doRouteTopplePropertyConditionRider: recordToppleConditionRoute,
      doRouteCleavePropertyDecision: recordCleaveDecisionRoute,
      doRouteCleavePropertySecondTarget: recordCleaveSecondTargetRoute,
      doRouteCleavePropertySecondAttack: recordCleaveSecondAttackRoute,
      doRouteCleavePropertySecondDamage: recordCleaveSecondDamageRoute,
      doRouteTopplePropertyConditionRiderReplay: recordToppleConditionRoute,
      doRouteCleavePropertySecondDamageReplay: recordCleaveSecondDamageRoute,
      stepRouteSapPropertyActiveEffectRider: recordSapRoute,
      stepRouteTopplePropertyConditionRider: recordToppleConditionRoute,
      stepRouteCleavePropertySecondDamage: recordCleaveSecondDamageRoute,
      getState: (): WeaponMasteryPropertyRouteReplayProjection => ({ route }),
    };
  });
}

function observeSapMasteryPropertyRoute(): readonly BattleReducerRouteEvent[] {
  const state = weaponMasteryBattle("mastery_sap");
  const scenario = weaponMasteryPropertyScenarios.mastery_sap;
  const walk = initialWeaponMasteryRouteWalk(state, scenario.attackName);
  const attackRoll = requireHole(walk.awaitingAttackRoll, "attackRoll");
  const attackRollFilled = attackRollFill(attackRoll, {
    total: 15,
    naturalD20: 10,
  });
  const awaitingDamage = resolveBattleSubject({
    state,
    subject: walk.subject,
    fills: [walk.targetChoice, attackRollFilled],
  });
  const damage = requireHole(awaitingDamage, "rolledDice");
  const resolved = resolveBattleSubject({
    state,
    subject: walk.subject,
    fills: [walk.targetChoice, attackRollFilled, damageRollFill(damage, 1)],
  });
  return routeEventsFromWalk(walk.route, awaitingDamage, resolved);
}

function observeToppleMasteryPropertySaveGateRoute(): readonly BattleReducerRouteEvent[] {
  return toppleRouteWalk().routeAfterSaveGate;
}

function observeToppleMasteryPropertyConditionRoute(): readonly BattleReducerRouteEvent[] {
  return toppleRouteWalk().routeAfterCondition;
}

function toppleRouteWalk(): {
  readonly routeAfterSaveGate: readonly BattleReducerRouteEvent[];
  readonly routeAfterCondition: readonly BattleReducerRouteEvent[];
} {
  const state = weaponMasteryBattle("mastery_topple");
  const scenario = weaponMasteryPropertyScenarios.mastery_topple;
  const walk = initialWeaponMasteryRouteWalk(state, scenario.attackName);
  const attackRoll = requireHole(walk.awaitingAttackRoll, "attackRoll");
  const attackRollFilled = attackRollFill(attackRoll, {
    total: 15,
    naturalD20: 10,
  });
  const rolledFills = [walk.targetChoice, attackRollFilled];
  const awaitingOrder = resolveBattleSubject({
    state,
    subject: walk.subject,
    fills: rolledFills,
  });
  const hitFills = withSimultaneousEffectOrder(awaitingOrder, rolledFills);
  const awaitingDecision = resolveBattleSubject({
    state,
    subject: walk.subject,
    fills: hitFills,
  });
  const decision = requireHole(awaitingDecision, "triggeredUseDecision");
  const useTopple: BattleFill = {
    kind: "triggeredUseDecision",
    holeId: decision.holeId,
    value: "use",
  };
  const awaitingSave = resolveBattleSubject({
    state,
    subject: walk.subject,
    fills: [...hitFills, useTopple],
  });
  const savingThrow = requireHole(awaitingSave, "savingThrowOutcome");
  const awaitingDamage = resolveBattleSubject({
    state,
    subject: walk.subject,
    fills: [
      ...hitFills,
      useTopple,
      savingThrowOutcomeFill(savingThrow, primaryTargetId, false),
    ],
  });
  return {
    routeAfterSaveGate: routeEventsFromWalk(
      walk.route,
      awaitingOrder,
      awaitingDecision,
      awaitingSave,
    ),
    routeAfterCondition: routeEventsFromWalk(
      walk.route,
      awaitingOrder,
      awaitingDecision,
      awaitingSave,
      awaitingDamage,
    ),
  };
}

function observeCleaveMasteryPropertyDecisionRoute(): readonly BattleReducerRouteEvent[] {
  return cleaveRouteWalk().routeAfterDecision;
}

function observeCleaveMasteryPropertySecondTargetRoute(): readonly BattleReducerRouteEvent[] {
  return cleaveRouteWalk().routeAfterSecondTarget;
}

function observeCleaveMasteryPropertySecondAttackRoute(): readonly BattleReducerRouteEvent[] {
  return cleaveRouteWalk().routeAfterSecondAttack;
}

function observeCleaveMasteryPropertySecondDamageRoute(): readonly BattleReducerRouteEvent[] {
  return cleaveRouteWalk().routeAfterSecondDamage;
}

function cleaveRouteWalk(): {
  readonly routeAfterDecision: readonly BattleReducerRouteEvent[];
  readonly routeAfterSecondTarget: readonly BattleReducerRouteEvent[];
  readonly routeAfterSecondAttack: readonly BattleReducerRouteEvent[];
  readonly routeAfterSecondDamage: readonly BattleReducerRouteEvent[];
} {
  const state = weaponMasteryBattle("mastery_cleave");
  const scenario = weaponMasteryPropertyScenarios.mastery_cleave;
  const walk = initialWeaponMasteryRouteWalk(state, scenario.attackName);
  const primaryAttackRoll = requireHole(walk.awaitingAttackRoll, "attackRoll");
  const primaryAttackRollFilled = attackRollFill(primaryAttackRoll, {
    total: 15,
    naturalD20: 10,
  });
  const awaitingPrimaryDamage = resolveBattleSubject({
    state,
    subject: walk.subject,
    fills: [walk.targetChoice, primaryAttackRollFilled],
  });
  const primaryDamage = requireHole(awaitingPrimaryDamage, "rolledDice");
  const awaitingDecision = resolveBattleSubject({
    state,
    subject: walk.subject,
    fills: [
      walk.targetChoice,
      primaryAttackRollFilled,
      damageRollFill(primaryDamage, 1),
    ],
  });
  const routeAfterDecision = routeEventsFromWalk(
    walk.route,
    awaitingPrimaryDamage,
    awaitingDecision,
  );
  const decision = requireHole(awaitingDecision, "unitFeatureDecision");
  const decisionFilled = unitFeatureDecisionFill(decision, "use");
  const awaitingSecondTarget = resolveBattleSubject({
    state,
    subject: walk.subject,
    fills: [
      walk.targetChoice,
      primaryAttackRollFilled,
      damageRollFill(primaryDamage, 1),
      decisionFilled,
    ],
  });
  const routeAfterSecondTarget = routeEventsFromWalk(
    routeAfterDecision,
    awaitingSecondTarget,
  );
  const secondTarget = requireHole(awaitingSecondTarget, "targetChoice");
  const secondTargetFilled = targetFill({
    hole: secondTarget,
    targetId: secondTargetId,
    attackName: scenario.attackName,
    spatialFacts: [
      attackTargetSpatialFact(
        attackerId,
        secondTargetId,
        attackExecutionSelectionForSubjectForTest(walk.subject),
      ),
      {
        kind: "cleaveSecondTargetWithin5FeetOfFirstTarget",
        attackerId,
        firstTargetId: primaryTargetId,
        secondTargetId,
      },
    ],
  });
  const awaitingSecondAttack = resolveBattleSubject({
    state,
    subject: walk.subject,
    fills: [
      walk.targetChoice,
      primaryAttackRollFilled,
      damageRollFill(primaryDamage, 1),
      decisionFilled,
      secondTargetFilled,
    ],
  });
  const routeAfterSecondAttack = routeEventsFromWalk(
    routeAfterSecondTarget,
    awaitingSecondAttack,
  );
  const secondAttackRoll = requireHole(awaitingSecondAttack, "attackRoll");
  const secondAttackRollFilled = attackRollFill(secondAttackRoll, {
    total: 15,
    naturalD20: 10,
  });
  const awaitingSecondDamage = resolveBattleSubject({
    state,
    subject: walk.subject,
    fills: [
      walk.targetChoice,
      primaryAttackRollFilled,
      damageRollFill(primaryDamage, 1),
      decisionFilled,
      secondTargetFilled,
      secondAttackRollFilled,
    ],
  });
  const secondDamage = requireHole(awaitingSecondDamage, "rolledDice");
  const resolved = resolveBattleSubject({
    state,
    subject: walk.subject,
    fills: [
      walk.targetChoice,
      primaryAttackRollFilled,
      damageRollFill(primaryDamage, 1),
      decisionFilled,
      secondTargetFilled,
      secondAttackRollFilled,
      damageRollFill(secondDamage, 4),
    ],
  });
  return {
    routeAfterDecision,
    routeAfterSecondTarget,
    routeAfterSecondAttack,
    routeAfterSecondDamage: routeEventsFromWalk(
      routeAfterSecondAttack,
      awaitingSecondDamage,
      resolved,
    ),
  };
}

function observeInitialWeaponMasteryPropertyRoute(
  unitId: WeaponMasteryPropertyUnitId,
): readonly BattleReducerRouteEvent[] {
  const state = weaponMasteryBattle(unitId);
  const scenario = weaponMasteryPropertyScenarios[unitId];
  return initialWeaponMasteryRouteWalk(state, scenario.attackName).route;
}

function initialWeaponMasteryRouteWalk(
  state: BattleState,
  attackName: string,
): {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "attack" }
  >;
  readonly targetChoice: Extract<BattleFill, { readonly kind: "targetChoice" }>;
  readonly awaitingAttackRoll: BattleResolutionResult;
  readonly route: readonly BattleReducerRouteEvent[];
} {
  const subject = attackSubject(state, attackName);
  const act = attackAct(state, subject);
  const target = requireHole(act.initialHoles, "targetChoice");
  const targetChoice = targetFill({
    hole: target,
    targetId: primaryTargetId,
    attackName,
  });
  const awaitingAttackRoll = resolveBattleSubject({
    state,
    subject,
    fills: [targetChoice],
  });
  return {
    subject,
    targetChoice,
    awaitingAttackRoll,
    route: [
      battleReducerStartRouteEvent(),
      ...(battleReducerRouteEventsForDiscoveredAct(state, act) ?? []),
      ...(awaitingAttackRoll.routeEvents ?? []),
    ],
  };
}

function routeEventsFromWalk(
  route: readonly BattleReducerRouteEvent[],
  ...results: readonly BattleResolutionResult[]
): readonly BattleReducerRouteEvent[] {
  return [...route, ...results.flatMap((result) => result.routeEvents ?? [])];
}

function weaponMasteryWitnessHole(raw: unknown): "witnessProtocolHole" {
  if (raw === "WitnessProtocolHole") return "witnessProtocolHole";
  if (
    typeof raw === "object" &&
    raw !== null &&
    "tag" in raw &&
    raw.tag === "WitnessProtocolHole"
  ) {
    return "witnessProtocolHole";
  }
  throw new Error(
    `Unexpected Weapon Mastery witness protocol hole ${String(raw)}.`,
  );
}

function initialProjection(
  unitId: WeaponMasteryPropertyUnitId,
): WeaponMasteryProjection {
  return projectWeaponMasteryState({
    state: weaponMasteryBattle(unitId),
    lastResult: "init",
  });
}

function resolveSapMasteryPropertyHit(): WeaponMasteryProjection {
  const state = weaponMasteryBattle("mastery_sap");
  const scenario = weaponMasteryPropertyScenarios.mastery_sap;
  const subject = attackSubject(state, scenario.attackName);
  return resultProjection(
    resolveBattleSubject({
      state,
      subject,
      fills: primaryHitFills({
        state,
        subject,
        attackName: scenario.attackName,
        damageRoll: 1,
      }),
    }),
  );
}

function resolveToppleMasteryPropertyFailedSavingThrow(): WeaponMasteryProjection {
  const state = weaponMasteryBattle("mastery_topple");
  const scenario = weaponMasteryPropertyScenarios.mastery_topple;
  const subject = attackSubject(state, scenario.attackName);
  const target = requireHole(
    discoverAttackHoles(state, subject),
    "targetChoice",
  );
  const targetChoice = targetFill({
    hole: target,
    targetId: primaryTargetId,
    attackName: scenario.attackName,
  });
  const attackRoll = requireHole(
    holesAfterFills(state, subject, [targetChoice]),
    "attackRoll",
  );
  const hitFills = withHitOrder({
    state,
    subject,
    fills: [
      targetChoice,
      attackRollFill(attackRoll, { total: 15, naturalD20: 10 }),
    ],
  }).fills;
  const decision = requireHole(
    holesAfterFills(state, subject, hitFills),
    "triggeredUseDecision",
  );
  const useTopple: BattleFill = {
    kind: "triggeredUseDecision",
    holeId: decision.holeId,
    value: "use",
  };
  const savingThrow = requireHole(
    holesAfterFills(state, subject, [...hitFills, useTopple]),
    "savingThrowOutcome",
  );
  return resultProjection(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        ...hitFills,
        useTopple,
        savingThrowOutcomeFill(savingThrow, primaryTargetId, false),
      ],
    }),
  );
}

function resolveCleaveMasteryPropertyWithoutSecondTarget(): WeaponMasteryProjection {
  const state = weaponMasteryBattle("mastery_cleave");
  const { attackName } = weaponMasteryPropertyScenarios.mastery_cleave;
  const subject = attackSubject(state, attackName);
  const primaryFills = primaryHitFills({
    state,
    subject,
    attackName,
    damageRoll: 1,
  });
  const decision = requireHole(
    resolveBattleSubject({ state, subject, fills: primaryFills }),
    "unitFeatureDecision",
  );
  const used = [...primaryFills, unitFeatureDecisionFill(decision, "use")];
  const secondTarget = requireHole(
    resolveBattleSubject({ state, subject, fills: used }),
    "targetChoice",
  );
  expect(secondTarget).toMatchObject({ acceptsDecline: true });
  return resultProjection(
    resolveBattleSubject({
      state,
      subject,
      fills: [...used, unitFeatureDecisionFill(secondTarget, "decline")],
    }),
  );
}

function resolveCleaveMasteryPropertySecondTargetHit(): WeaponMasteryProjection {
  const state = weaponMasteryBattle("mastery_cleave");
  const scenario = weaponMasteryPropertyScenarios.mastery_cleave;
  const subject = attackSubject(state, scenario.attackName);
  const primaryFills = primaryHitFills({
    state,
    subject,
    attackName: scenario.attackName,
    damageRoll: 1,
  });
  const decision = requireHole(
    resolveBattleSubject({ state, subject, fills: primaryFills }),
    "unitFeatureDecision",
  );
  const secondTarget = requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
    }),
    "targetChoice",
  );
  const secondTargetFill = targetFill({
    hole: secondTarget,
    targetId: secondTargetId,
    attackName: scenario.attackName,
    spatialFacts: [
      attackTargetSpatialFact(
        attackerId,
        secondTargetId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "cleaveSecondTargetWithin5FeetOfFirstTarget",
        attackerId,
        firstTargetId: primaryTargetId,
        secondTargetId,
      },
    ],
  });
  const cleaveAttackRoll = requireHole(
    holesAfterFills(state, subject, [
      ...primaryFills,
      unitFeatureDecisionFill(decision, "use"),
      secondTargetFill,
    ]),
    "attackRoll",
  );
  const cleaveDamage = requireHole(
    holesAfterFills(state, subject, [
      ...primaryFills,
      unitFeatureDecisionFill(decision, "use"),
      secondTargetFill,
      attackRollFill(cleaveAttackRoll, { total: 15, naturalD20: 10 }),
    ]),
    "rolledDice",
  );
  return resultProjection(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        ...primaryFills,
        unitFeatureDecisionFill(decision, "use"),
        secondTargetFill,
        attackRollFill(cleaveAttackRoll, { total: 15, naturalD20: 10 }),
        damageRollFill(cleaveDamage, 4),
      ],
    }),
  );
}

function resultProjection(
  result: BattleResolutionResult,
): WeaponMasteryProjection {
  if (result.tag !== "resolved" && result.tag !== "needsHoles") {
    throw new Error(`Unexpected Weapon Mastery resolution: ${result.reason}`);
  }
  return projectWeaponMasteryState({
    state: result.state,
    lastResult: result.tag,
  });
}

function primaryHitFills(input: {
  readonly state: BattleState;
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "attack" }
  >;
  readonly attackName: string;
  readonly damageRoll: number;
}): readonly BattleFill[] {
  const target = requireHole(
    discoverAttackHoles(input.state, input.subject),
    "targetChoice",
  );
  const targetChoice = targetFill({
    hole: target,
    targetId: primaryTargetId,
    attackName: input.attackName,
  });
  const attackRoll = requireHole(
    holesAfterFills(input.state, input.subject, [targetChoice]),
    "attackRoll",
  );
  const damageRoll = requireHole(
    holesAfterFills(input.state, input.subject, [
      targetChoice,
      attackRollFill(attackRoll, { total: 15, naturalD20: 10 }),
    ]),
    "rolledDice",
  );
  return [
    targetChoice,
    attackRollFill(attackRoll, { total: 15, naturalD20: 10 }),
    damageRollFill(damageRoll, input.damageRoll),
  ];
}

function weaponMasteryBattle(unitId: WeaponMasteryPropertyUnitId): BattleState {
  return startBattleRight({
    battleId: battleId(`battle-runtime-mbt-${unitId}`),
    combatants: [
      weaponMasteryAttackerInit(unitId),
      targetCreatureInit(primaryTargetId, "Primary Target", 10),
      targetCreatureInit(secondTargetId, "Second Target", 9),
    ],
  });
}

function weaponMasteryAttackerInit(
  unitId: WeaponMasteryPropertyUnitId,
): BattleCreatureInit {
  const scenario = weaponMasteryPropertyScenarios[unitId];
  return {
    combatantId: attackerId,
    displayName: "Mastery Property Fighter",
    initiative: initiativeScore(20),
    creatureInit: {
      kind: "character",
      ammunitionStocks: [],
      characterId: characterId(`character:${unitId}`),
      characterUnitRefs: [
        {
          unit: unitLibrary.requireUnit(scenario.weaponUnitId),
          supportProfiles: [],
        },
        {
          unit: unitLibrary.requireUnit(unitId),
          supportProfiles: [admittedWeaponMasterySupportProfile(unitId)],
        },
      ],
      weaponMasteries: [
        { weaponUnitId: parseSharedUnitId(scenario.weaponUnitId) },
      ],
      classLevels: [{ className: "fighter", level: 1 }],
      knownLanguages: ["Common"],
      d20Statistics: testCharacterD20Statistics({ str: 16 }),
      armorClass: {
        ...defaultArmorClassState(),
        ...loadoutHandUses({
          holdsShield: false,
          holdsOffHandWeapon: false,
          mainWeaponGrip: scenario.grip,
        }),
      },
      size: "medium",
      speed: { walkFeet: movementFeet(30) },
      currentHp: Hp(12),
      maxHp: Hp(12),
      tempHp: Hp(0),
      selectedLoadout: {
        weapon: {
          itemId: battleObjectId(`main:${scenario.weaponUnitId}`),
          unitId: parseSharedUnitId(scenario.weaponUnitId),
          grip: scenario.grip,
        },
      },
      attack: weaponAttack(scenario.weaponUnitId, [
        { weaponUnitId: parseSharedUnitId(scenario.weaponUnitId) },
      ]),
      unarmedStrike: baseUnarmedStrike(),
    },
  };
}

function targetCreatureInit(
  combatantIdValue: CombatantId,
  displayName: string,
  initiative: number,
): BattleCreatureInit {
  return {
    combatantId: combatantIdValue,
    displayName,
    initiative: initiativeScore(initiative),
    creatureInit: {
      kind: "character",
      ammunitionStocks: [],
      characterId: characterId(`character:${combatantIdValue}`),
      characterUnitRefs: [],
      classLevels: [{ className: "fighter", level: 1 }],
      knownLanguages: ["Common"],
      d20Statistics: testCharacterD20Statistics({ str: 16 }),
      weaponMasteries: [],
      armorClass: defaultArmorClassState(),
      size: "medium",
      speed: { walkFeet: movementFeet(30) },
      currentHp: Hp(13),
      maxHp: Hp(13),
      tempHp: Hp(0),
      selectedLoadout: {},
      attack: null,
      unarmedStrike: baseUnarmedStrike(),
    },
  };
}

function weaponAttack(
  weaponUnitId: (typeof weaponMasteryPropertyScenarios)[WeaponMasteryPropertyUnitId]["weaponUnitId"],
  weaponMasteries: readonly { readonly weaponUnitId: UnitId }[],
): NonNullable<
  Extract<CharacterBattleCreatureInit, { readonly kind: "character" }>["attack"]
> {
  const weapon = unitLibrary.requireUnit(weaponUnitId);
  if (weapon.kind !== "weapon") {
    throw new Error(`Expected ${weaponUnitId} weapon Unit.`);
  }
  const resolution = Result.getOrThrow(
    resolveWeaponMasteryReference(weapon, unitLibrary),
  );
  return {
    kind: "weapon",
    ...Result.getOrThrow(
      admitResolvedCharacterWeaponAttackExecutionWeapon(
        resolution,
        battleObjectId(`main:${weapon.id}`),
        weaponMasteries,
      ),
    ),
    ability: "str",
    abilityModifier: abilityModifier(3),
  };
}

function baseUnarmedStrike(): Extract<
  CharacterBattleCreatureInit,
  { readonly kind: "character" }
>["unarmedStrike"] {
  return {
    kind: "unarmedStrike",
    effect: {
      kind: "damage",
      damage: { kind: "base", damageType: "bludgeoning", flat: 1 },
    },
    attackAbility: "str",
    attackAbilityModifier: abilityModifier(3),
    attackBonus: attackBonus(5),
    damageAbilityModifier: abilityModifier(3),
  };
}

function attackSubject(
  state: BattleState,
  attackName: string,
): Extract<
  BattleSubject,
  { readonly tag: "action"; readonly action: "attack" }
> {
  return characterAttackSubjectForTest(state, attackerId, attackName);
}

function discoverAttackHoles(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "attack" }
  >,
): readonly BattleHole[] {
  return attackAct(state, subject).initialHoles;
}

function attackAct(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "attack" }
  >,
): ReturnType<typeof discoverBattleActCandidates>[number] {
  const act = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "action" &&
      candidate.subject.action === "attack" &&
      candidate.subject.actorId === subject.actorId &&
      candidate.subject.procedureRef === subject.procedureRef,
  );
  if (act == null) {
    throw new Error("Expected attack act for admitted procedure reference.");
  }
  return act;
}

function holesAfterFills(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "attack" }
  >,
  fills: readonly BattleFill[],
): readonly BattleHole[] {
  const result = resolveBattleSubject({ state, subject, fills });
  if (result.tag !== "needsHoles") {
    throw new Error("Expected attack fills to request more holes.");
  }
  return battleResolutionHolesForTest(result);
}

function requireHole(
  resultOrHoles: BattleResolutionResult | readonly BattleHole[],
  kind: BattleHole["kind"],
): BattleHole {
  const holes: readonly BattleHole[] =
    "tag" in resultOrHoles
      ? resultOrHoles.tag === "needsHoles"
        ? battleResolutionHolesForTest(resultOrHoles)
        : []
      : resultOrHoles;
  const hole = holes.find((candidate) => candidate.kind === kind);
  if (hole == null) {
    throw new Error(`Expected ${kind} hole.`);
  }
  return hole;
}

function targetFill(input: {
  readonly hole: BattleHole;
  readonly targetId: CombatantId;
  readonly attackName: string;
  readonly spatialFacts?: NonNullable<
    Extract<BattleFill, { readonly kind: "targetChoice" }>["spatialFacts"]
  >;
}): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  return {
    kind: "targetChoice",
    holeId: input.hole.holeId,
    value: input.targetId,
    spatialFacts: input.spatialFacts ?? [
      attackTargetDistanceFact(input.hole, input.targetId),
    ],
  };
}

function attackTargetDistanceFact(hole: BattleHole, targetId: CombatantId) {
  if (hole.kind !== "targetChoice" || hole.attack === undefined) {
    throw new Error("Expected bound Weapon Mastery attack selection.");
  }
  return {
    kind: "attackTargetDistance" as const,
    actorId: attackerId,
    targetId,
    distanceFeet: movementFeet(5),
    ...hole.attack.selection,
  };
}

function attackRollFill(
  hole: BattleHole,
  value: { readonly total: number; readonly naturalD20: number },
): Extract<BattleFill, { readonly kind: "attackRoll" }> {
  return {
    kind: "attackRoll",
    holeId: hole.holeId,
    value: {
      total: value.total,
      d20TestRoll: {
        tag: "single",
        naturalD20: DieRollResult(value.naturalD20),
      },
    },
  };
}

function damageRollFill(
  hole: BattleHole,
  value: number,
): Extract<BattleFill, { readonly kind: "rolledDice" }> {
  return {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: [{ results: [DieRollResult(value)] }],
  };
}

function savingThrowOutcomeFill(
  hole: BattleHole,
  targetId: CombatantId,
  succeeded: boolean,
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: { outcomes: [{ targetId, succeeded, withoutRoll: true as const }] },
  };
}

function unitFeatureDecisionFill(
  hole: BattleHole,
  value: "use" | "decline",
): Extract<BattleFill, { readonly kind: "unitFeatureDecision" }> {
  return {
    kind: "unitFeatureDecision",
    holeId: hole.holeId,
    value,
  };
}

function projectWeaponMasteryState(input: {
  readonly state: BattleState;
  readonly lastResult: WeaponMasteryProjection["lastResult"];
}): WeaponMasteryProjection {
  const snapshot = snapshotBattle(input.state);
  const primaryTarget = snapshot.combatants.find(
    (combatant) => combatant.combatantId === primaryTargetId,
  );
  const secondTarget = snapshot.combatants.find(
    (combatant) => combatant.combatantId === secondTargetId,
  );
  const primaryTargetState = input.state.combatants.get(primaryTargetId);
  const attacker = input.state.combatants.get(attackerId);
  const sapProcedureRef =
    attacker?.origin.kind === "character"
      ? attacker.origin.execution.procedureBindings.find(
          (binding) =>
            binding.procedure.kind === "unitSupportProfile" &&
            typeof binding.procedure.execution === "object" &&
            binding.procedure.execution.kind ===
              WEAPON_MASTERY_SAP_SUPPORT_PROFILE,
        )?.procedureRef
      : undefined;
  if (
    primaryTarget === undefined ||
    secondTarget === undefined ||
    primaryTargetState === undefined
  ) {
    throw new Error("Expected Weapon Mastery selected identity combatants.");
  }
  return {
    primaryTargetHp: primaryTarget.hp,
    secondTargetHp: secondTarget.hp,
    actionAvailable: snapshot.turn.actionResources.some(
      (resource) => resource.source === "turn",
    ),
    primaryTargetHasSapEffect: primaryTargetState.activeEffects.some(
      (effect) =>
        effect.kind === "nextAttackRollBySelf" &&
        "sourceProcedureRef" in effect &&
        effect.sourceProcedureRef === sapProcedureRef,
    ),
    primaryTargetProne: primaryTarget.conditions.includes("prone"),
    cleaveUsed:
      input.state.currentTurnResources.weaponMasteryCleaveAttackersUsedThisTurn.includes(
        attackerId,
      ),
    lastResult: input.lastResult,
  };
}

function startBattleRight(
  input: Parameters<typeof startBattle>[0],
): BattleState {
  const result = startBattle(input);
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success.state;
}
