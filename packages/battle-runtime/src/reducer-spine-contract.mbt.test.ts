// KERNEL-COVERAGE: parity-witness BATTLE.COMPOSITION.REDUCER_SPINE_CONTRACT

import { describe, it } from "vitest";

import {
  createReducerSpineContractDriver,
  reducerSpineContractStateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

describe("battle reducer spine contract MBT", () => {
  it(
    "projects the reducer lifecycle from battle start through spell, turn, and weapon damage",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-reducer-spine-contract.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createReducerSpineContractDriver(),
        maxSteps: 9,
        stateCheck: reducerSpineContractStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
