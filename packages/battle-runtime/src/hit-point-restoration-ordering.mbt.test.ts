// KERNEL-COVERAGE: parity-witness BATTLE.PROTOCOL.HOLE_FRONTIER_ORDERING

import { describe, it } from "vitest";

import {
  createHitPointRestorationOrderingDriver,
  hitPointRestorationOrderingStateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

describe("Hit Point restoration ordering MBT", () => {
  it(
    "projects healing hole-frontier order and restored-HP lifecycle cleanup",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-hit-point-restoration-ordering.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createHitPointRestorationOrderingDriver(),
        maxSteps: 4,
        stateCheck: hitPointRestorationOrderingStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
