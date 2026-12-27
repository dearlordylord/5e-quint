// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt unit-feature.attack-action-attack-count-scaling
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
import { describe, it } from "vitest";

import {
  createExtraAttackDriver,
  extraAttackMbtAdditionalAttackCounts,
  extraAttackMbtInitAction,
  extraAttackStateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

const extraAttackDriverSchema = {
  init: {},
  initOneAdditionalAttack: {},
  initTwoAdditionalAttacks: {},
  initThreeAdditionalAttacks: {},
  doResolveFirstExtraAttackMiss: {},
  doMoveBetweenExtraAttackSlots: {},
  doResolveSecondExtraAttackMiss: {},
  doRejectThirdExtraAttack: {},
  doEndTurnClosesExtraAttackSlot: {},
} as const;

describe("Extra Attack count MBT", () => {
  it.each(extraAttackMbtAdditionalAttackCounts)(
    "replays Extra Attack count %i slot spending",
    async (additionalAttacks) => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-extra-attack.mbt.qnt",
        ),
        init: extraAttackMbtInitAction(additionalAttacks),
        step: "stepSpendAllSlots",
        driver: createExtraAttackDriver(
          "fighter_extra_attack",
          extraAttackDriverSchema,
        ),
        maxSteps: additionalAttacks + 3,
        stateCheck: extraAttackStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it.each(extraAttackMbtAdditionalAttackCounts)(
    "replays Extra Attack count %i end-turn slot closure",
    async (additionalAttacks) => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-extra-attack.mbt.qnt",
        ),
        init: extraAttackMbtInitAction(additionalAttacks),
        step: "stepEndTurnAfterOpeningSlots",
        driver: createExtraAttackDriver(
          "fighter_extra_attack",
          extraAttackDriverSchema,
        ),
        maxSteps: 2,
        stateCheck: extraAttackStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
