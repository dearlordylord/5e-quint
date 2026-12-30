// KERNEL-COVERAGE: parity-witness BATTLE.PROTOCOL.HOLE_FRONTIER_ORDERING

import { describe, it } from "vitest";

import {
  commandOrderingStateCheck,
  createCommandOrderingDriver,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

describe("Command ordering MBT", () => {
  it(
    "projects Command cast and next-turn hole-frontier order",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-command-ordering.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createCommandOrderingDriver(),
        maxSteps: 5,
        stateCheck: commandOrderingStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
