// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.scalar-buff
import { describe, it } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

import {
  createScalarBuffDriver,
  createScalarBuffRouteDriver,
  reducerRoutedScalarBuffStateCheck,
  scalarBuffStateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";

describe("scalar buff MBT", () => {
  it(
    "replays Longstrider target-specific Speed increase",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-scalar-buff.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createScalarBuffDriver(),
        maxSteps: 2,
        stateCheck: scalarBuffStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "observes Longstrider qRoute through public reducer entrypoints",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-scalar-buff.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createScalarBuffRouteDriver(),
        maxSteps: 2,
        stateCheck: reducerRoutedScalarBuffStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
