// KERNEL-COVERAGE: parity-witness BATTLE.PROTOCOL.HOLE_FRONTIER_ORDERING

import { describe, it } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

import {
  createSpellAttackOrderingDriver,
  spellAttackOrderingStateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";

describe("spell attack ordering MBT", () => {
  it(
    "projects spell attack hole-frontier order and earlier-frontier requests",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-spell-attack-ordering.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createSpellAttackOrderingDriver(),
        maxSteps: 5,
        stateCheck: spellAttackOrderingStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
