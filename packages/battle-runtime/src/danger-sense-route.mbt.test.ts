import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { describe, expect, it } from "vitest";
import {
  decodeReducerRoute,
  defineDriver,
  quintField,
  quintStateRecord,
  stateCheck,
  type ReducerRouteEvent,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { passiveSavingThrowRollModeRouteEvents } from "./index.ts";
import type { BattleState } from "./unit-profile-admission.test-support.ts";
import {
  dangerSenseBattle,
  incapacitatedDangerSenseBattle,
} from "./danger-sense.test-support.ts";

type DangerSenseSubstrateRouteProjection = {
  readonly route: readonly ReducerRouteEvent[];
};

const dangerSenseSubstrateRouteDriverSchema = {
  init: {},
  doRouteDangerSenseDexterityAdvantage: {},
  doRouteDangerSenseIncapacitatedSuppression: {},
} as const;

describe("Danger Sense substrate route MBT", () => {
  it(
    "routes passive save roll mode and Incapacitated suppression through generic owners",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-danger-sense-substrates.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createDangerSenseSubstrateRouteDriver(),
        maxSteps: 1,
        stateCheck: dangerSenseSubstrateRouteStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function createDangerSenseSubstrateRouteDriver() {
  return defineDriver<
    typeof dangerSenseSubstrateRouteDriverSchema,
    DangerSenseSubstrateRouteProjection
  >(dangerSenseSubstrateRouteDriverSchema, () => {
    let route: readonly ReducerRouteEvent[] = [];

    function reset(): void {
      route = [{ kind: "startBattle", owner: "battleSavingThrowRollMode" }];
    }

    reset();

    return {
      init: reset,
      doRouteDangerSenseDexterityAdvantage: () => {
        route = requirePassiveSavingThrowRollModeRoute(
          dangerSenseBattle(),
          "dex",
        );
      },
      doRouteDangerSenseIncapacitatedSuppression: () => {
        route = requirePassiveSavingThrowRollModeRoute(
          incapacitatedDangerSenseBattle(),
          "dex",
        );
      },
      getState: () => ({ route }),
    };
  });
}

function requirePassiveSavingThrowRollModeRoute(
  state: BattleState,
  ability: "dex",
): readonly ReducerRouteEvent[] {
  const route = passiveSavingThrowRollModeRouteEvents({ state, ability });
  if (route === undefined) {
    throw new Error("Expected public passive Saving Throw roll-mode route.");
  }
  return route;
}

const dangerSenseSubstrateRouteStateCheck = stateCheck(
  normalizeDangerSenseSubstrateRouteQuintState,
  compareDangerSenseSubstrateRouteStates,
);

function normalizeDangerSenseSubstrateRouteQuintState(
  raw: unknown,
): DangerSenseSubstrateRouteProjection {
  const state = quintStateRecord(raw);
  return {
    route: decodeReducerRoute(quintField(state, "qRoute")),
  };
}

function compareDangerSenseSubstrateRouteStates(
  spec: DangerSenseSubstrateRouteProjection,
  impl: DangerSenseSubstrateRouteProjection,
): boolean {
  expect(impl).toEqual(spec);
  return true;
}
