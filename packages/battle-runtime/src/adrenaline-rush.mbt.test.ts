// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt unit-feature.bonus-action-dash-temporary-hit-points
import { describe, it } from "vitest";

import {
  adrenalineRushStateCheck,
  createAdrenalineRushDriver,
  createAdrenalineRushRouteDriver,
  reducerRoutedAdrenalineRushStateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

const adrenalineRushDriverSchema = {
  init: {},
  doAdrenalineRushDash: {},
  doRejectSecondDash: {},
} as const;

describe("Adrenaline Rush MBT", () => {
  it(
    "replays Orc Adrenaline Rush Bonus Action Dash and Temporary Hit Points",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-adrenaline-rush.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createAdrenalineRushDriver(adrenalineRushDriverSchema),
        maxSteps: 2,
        stateCheck: adrenalineRushStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes Orc Adrenaline Rush through reducer owners",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-adrenaline-rush.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createAdrenalineRushRouteDriver(adrenalineRushDriverSchema),
        maxSteps: 2,
        stateCheck: reducerRoutedAdrenalineRushStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
