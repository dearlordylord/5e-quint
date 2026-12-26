import { describe, it } from "vitest";

import {
  battleRuntimeStateCheck,
  createMagicMissileDriver,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

describe("Magic Missile allocation MBT", () => {
  it(
    "replays target allocation against a Skeleton target",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-magic-missile.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createMagicMissileDriver(),
        maxSteps: 2,
        stateCheck: battleRuntimeStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
