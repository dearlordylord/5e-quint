import { type SimpleActionMap, type SimpleDriver } from "@firfi/quint-connect";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { withSimultaneousEffectOrder } from "./battle-runtime.test-support.ts";
import { it } from "vitest";
import {
  resolveBattleSubject,
  targetFill,
} from "./battle-runtime.test-support.ts";
import { reducerRoutedWeaponMasteryPropertyStateCheck } from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { battleReducerRouteEventsForDiscoveredAct } from "./battle-reducer/reducer-route.ts";
import {
  battleReducerStartRouteEvent,
  type BattleFill,
  type BattleReducerRouteEvent,
  type BattleResolutionResult,
  type BattleState,
  type BattleSubject,
} from "./index.ts";
import {
  weaponMasteryBattle,
  weaponMasteryPropertyScenarios,
  requireHole,
  attackRollFill,
  damageRollFill,
  savingThrowOutcomeFill,
  primaryTargetId,
  unitFeatureDecisionFill,
  secondTargetId,
  type WeaponMasteryPropertyUnitId,
  attackSubject,
  attackAct,
} from "./weapon-mastery-property.test-support.ts";

type Route = readonly BattleReducerRouteEvent[];
type WeaponMasteryRouteReplay = {
  readonly property: string;
  /** The spec's step, which allows only `action`. */
  readonly step: string;
  readonly action: string;
  readonly observeRoute: () => Route;
};

const weaponMasteryRouteReplays: readonly WeaponMasteryRouteReplay[] = [
  {
    property: "Sap",
    step: "stepRouteSapPropertyActiveEffectRider",
    action: "doRouteSapPropertyActiveEffectRider",
    observeRoute: observeSapMasteryPropertyRoute,
  },
  {
    property: "Topple",
    step: "stepRouteTopplePropertyConditionRider",
    action: "doRouteTopplePropertyConditionRiderReplay",
    observeRoute: observeToppleMasteryPropertyRoute,
  },
  {
    property: "Cleave",
    step: "stepRouteCleavePropertySecondDamage",
    action: "doRouteCleavePropertySecondDamageReplay",
    observeRoute: observeCleaveMasteryPropertyRoute,
  },
];

it.each(weaponMasteryRouteReplays)(
  "compares the $property property public reducer route to copied qRoute",
  async (replay) => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-weapon-mastery-selected-identity.route.mbt.qnt",
      ),
      init: "init",
      step: replay.step,
      driver: () => weaponMasteryRouteDriver(replay),
      maxSteps: 1,
      stateCheck: reducerRoutedWeaponMasteryPropertyStateCheck,
    });
  },
  MBT_TEST_TIMEOUT_MS,
);

function weaponMasteryRouteDriver({
  action,
  observeRoute,
}: WeaponMasteryRouteReplay): SimpleDriver<
  { readonly route: Route },
  SimpleActionMap
> {
  let route: Route = [];
  return {
    actions: {
      init: {
        picks: {},
        handler: () => {
          route = observeInitialWeaponMasteryPropertyRoute("mastery_sap");
        },
      },
      [action]: {
        picks: {},
        handler: () => {
          route = observeRoute();
        },
      },
    },
    getState: () => ({ route }),
  };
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

function observeToppleMasteryPropertyRoute(): Route {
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
  return routeEventsFromWalk(
    walk.route,
    awaitingOrder,
    awaitingDecision,
    awaitingSave,
    awaitingDamage,
  );
}

function observeCleaveMasteryPropertyRoute(): Route {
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
  const secondTarget = requireHole(awaitingSecondTarget, "targetChoice");
  const secondTargetFilled = targetFill(secondTarget, secondTargetId);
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
  return routeEventsFromWalk(
    walk.route,
    awaitingPrimaryDamage,
    awaitingDecision,
    awaitingSecondTarget,
    awaitingSecondAttack,
    awaitingSecondDamage,
    resolved,
  );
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
  readonly targetChoice: BattleFill;
  readonly awaitingAttackRoll: BattleResolutionResult;
  readonly route: readonly BattleReducerRouteEvent[];
} {
  const subject = attackSubject(state, attackName);
  const act = attackAct(state, subject);
  const target = requireHole(act.initialHoles, "targetChoice");
  const targetChoice = targetFill(target, primaryTargetId);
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
