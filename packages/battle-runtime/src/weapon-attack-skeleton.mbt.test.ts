// KERNEL-COVERAGE: parity-witness BATTLE.DAMAGE.ATTACK_BRANCHES
import { describe, it } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

import {
  battleRuntimeStateCheck,
  createBattleRuntimeDriver,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";

describe("weapon attack skeleton MBT", () => {
  it(
    "replays Rogue weapon Attack and Sneak Attack traces against a Skeleton target",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-weapon-attack-skeleton.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createBattleRuntimeDriver(),
        maxSteps: 4,
        stateCheck: battleRuntimeStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
