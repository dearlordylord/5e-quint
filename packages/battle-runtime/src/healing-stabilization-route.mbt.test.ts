import { resolveBattleSubject } from "./battle-runtime.test-support.ts";
import { expect, it } from "vitest";

import {
  deathSaveStateFailures,
  deathSaveStateIsDead,
  deathSaveStateIsStable,
  deathSaveStateSuccesses,
} from "@dnd/shared-algebras/death-saves-algebra";

import {
  booleanField,
  decodeReducerRoute,
  defineDriver,
  focusedMbtMaxSteps,
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  mbtTraceCount,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintStateRecord,
  quintVariantMappedValue,
  run,
  stateCheck,
  type ReducerRouteEvent,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  battleReducerStartRouteEvent,
  snapshotBattle,
  type BattleState,
} from "./index.ts";
import {
  casterId,
  dyingTargetTemporaryHp,
  recordResolvedState,
  spareTheDyingAct,
  spareTheDyingBattle,
  targetId,
} from "./healing-stabilization.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";

type ZeroHitPointStabilizationRouteProjection = {
  readonly targetHp: number;
  readonly targetTemporaryHp: number;
  readonly targetStable: boolean;
  readonly targetUnconscious: boolean;
  readonly targetDead: boolean;
  readonly targetDeathSuccesses: number;
  readonly targetDeathFailures: number;
  readonly actionAvailable: boolean;
  readonly lastResult: "init" | "resolved";
  readonly route: readonly ReducerRouteEvent[];
};

const zeroHitPointStabilizationRouteReplayDriverSchema = {
  init: {},
  doResolveSpareTheDyingStable: {},
  step: {},
} as const;

const HEALING_STABILIZATION_SELECTED_IDENTITY_SCENARIO_OUTCOME_BY_TAG = {
  Init: "init",
  Resolved: "resolved",
} as const satisfies Readonly<Record<string, "init" | "resolved">>;

it(
  "observes selected healing stabilization qRoute through public reducer events",
  async () => {
    await run({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-healing-stabilization-selected-identity.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createZeroHitPointStabilizationRouteReplayDriver(),
      backend: "typescript",
      nTraces: mbtTraceCount(),
      maxSteps: focusedMbtMaxSteps(2),
      stateCheck: zeroHitPointStabilizationRouteStateCheck,
    });
  },
  MBT_TEST_TIMEOUT_MS,
);

function createZeroHitPointStabilizationRouteReplayDriver() {
  return defineDriver(zeroHitPointStabilizationRouteReplayDriverSchema, () => {
    let projection = initialZeroHitPointStabilizationRouteProjection();

    function reset(): void {
      projection = initialZeroHitPointStabilizationRouteProjection();
    }

    return {
      init: reset,
      doResolveSpareTheDyingStable: () => {
        projection = observeSpareTheDyingResolvedRoute();
      },
      step: () => {},
      getState: (): ZeroHitPointStabilizationRouteProjection => projection,
    };
  });
}

const zeroHitPointStabilizationRouteStateCheck = stateCheck(
  normalizeZeroHitPointStabilizationRouteQuintState,
  (
    spec: ZeroHitPointStabilizationRouteProjection,
    impl: ZeroHitPointStabilizationRouteProjection,
  ) => {
    expect(impl).toEqual(spec);
    return true;
  },
);

function initialZeroHitPointStabilizationRouteProjection(): ZeroHitPointStabilizationRouteProjection {
  return {
    targetHp: 0,
    targetTemporaryHp: dyingTargetTemporaryHp,
    targetStable: false,
    targetUnconscious: true,
    targetDead: false,
    targetDeathSuccesses: 2,
    targetDeathFailures: 1,
    actionAvailable: true,
    lastResult: "init",
    route: [battleReducerStartRouteEvent()],
  };
}

function observeSpareTheDyingResolvedRoute(): ZeroHitPointStabilizationRouteProjection {
  const state = spareTheDyingBattle();
  const act = spareTheDyingAct(state);
  const target = requireHole(act.initialHoles, "targetChoice");
  const result = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [spellTargetFill(target, "spare_the_dying", casterId, targetId)],
  });
  return {
    ...projectZeroHitPointStabilizationRouteState(
      recordResolvedState(result),
      "resolved",
    ),
    route: [
      battleReducerStartRouteEvent(),
      ...routeEventsOf(act, "Spare the Dying discovery"),
      ...routeEventsOf(result, "Spare the Dying resolution"),
    ],
  };
}

function routeEventsOf(
  source: { readonly routeEvents?: readonly ReducerRouteEvent[] },
  label: string,
): readonly ReducerRouteEvent[] {
  if (source.routeEvents === undefined || source.routeEvents.length === 0) {
    throw new Error(`Expected ${label} route events.`);
  }
  return source.routeEvents;
}

function projectZeroHitPointStabilizationRouteState(
  state: BattleState,
  lastResult: ZeroHitPointStabilizationRouteProjection["lastResult"],
): Omit<ZeroHitPointStabilizationRouteProjection, "route"> {
  const snapshot = snapshotBattle(state);
  const target = snapshot.combatants.find(
    (combatant) => combatant.combatantId === targetId,
  );
  if (target === undefined) {
    throw new Error("Expected healing stabilization target.");
  }
  if (target.zeroHpLifecycle.policy !== "usesDeathSavingThrows") {
    throw new Error("Expected target with Death Saving Throw lifecycle.");
  }
  return {
    targetHp: target.hp,
    targetTemporaryHp: Number(target.tempHp),
    targetStable: deathSaveStateIsStable(target.zeroHpLifecycle.deathSaves),
    targetUnconscious: target.conditions.includes("unconscious"),
    targetDead: deathSaveStateIsDead(target.zeroHpLifecycle.deathSaves),
    targetDeathSuccesses: deathSaveStateSuccesses(
      target.zeroHpLifecycle.deathSaves,
    ),
    targetDeathFailures: deathSaveStateFailures(
      target.zeroHpLifecycle.deathSaves,
    ),
    actionAvailable: snapshot.turn.actionResources.some(
      (resource) => resource.source === "turn",
    ),
    lastResult,
  };
}

function normalizeZeroHitPointStabilizationRouteQuintState(
  raw: unknown,
): ZeroHitPointStabilizationRouteProjection {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  return {
    targetHp: numberFromQuintInt(quintField(state, "qTargetHp"), "qTargetHp"),
    targetTemporaryHp: numberFromQuintInt(
      quintField(state, "qTargetTemporaryHp"),
      "qTargetTemporaryHp",
    ),
    targetStable: booleanField(state, "qTargetStable"),
    targetUnconscious: booleanField(state, "qTargetUnconscious"),
    targetDead: booleanField(state, "qTargetDead"),
    targetDeathSuccesses: numberFromQuintInt(
      quintField(state, "qTargetDeathSuccesses"),
      "qTargetDeathSuccesses",
    ),
    targetDeathFailures: numberFromQuintInt(
      quintField(state, "qTargetDeathFailures"),
      "qTargetDeathFailures",
    ),
    actionAvailable: booleanField(state, "qActionAvailable"),
    lastResult: quintVariantMappedValue(
      quintField(state, "qScenarioOutcome"),
      "qScenarioOutcome",
      HEALING_STABILIZATION_SELECTED_IDENTITY_SCENARIO_OUTCOME_BY_TAG,
      "healing stabilization scenario outcome",
    ),
    route: decodeReducerRoute(quintField(state, "qRoute")),
  };
}
