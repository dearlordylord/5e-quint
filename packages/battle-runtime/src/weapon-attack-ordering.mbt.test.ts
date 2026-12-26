// KERNEL-COVERAGE: parity-witness BATTLE.PROTOCOL.HOLE_FRONTIER_ORDERING

import { describe, it } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

import {
  createWeaponAttackOrderingDriver,
  weaponAttackOrderingStateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";

describe("weapon attack ordering MBT", () => {
  it(
    "projects weapon Attack hole-frontier order and ordering rejections",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-weapon-attack-ordering.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createWeaponAttackOrderingDriver(),
        maxSteps: 4,
        stateCheck: weaponAttackOrderingStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
