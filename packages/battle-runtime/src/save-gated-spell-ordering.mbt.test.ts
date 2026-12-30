// KERNEL-COVERAGE: parity-witness BATTLE.PROTOCOL.HOLE_FRONTIER_ORDERING

import { describe, it } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

import {
  createSaveGatedSpellOrderingDriver,
  saveGatedSpellOrderingStateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";

describe("save-gated spell ordering MBT", () => {
  it(
    "projects save-gated spell hole-frontier order and ordering labels",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-save-gated-spell-ordering.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createSaveGatedSpellOrderingDriver(),
        maxSteps: 5,
        stateCheck: saveGatedSpellOrderingStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
