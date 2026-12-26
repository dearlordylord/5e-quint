// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.bonus-action-dash-temporary-hit-points
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1H-ORC-ADRENALINE-RUSH orc_adrenaline_rush
// UNIT-IDENTITY-REPLAY: L1H-ORC-ADRENALINE-RUSH orc_adrenaline_rush doAdrenalineRushDash doRejectSecondDash
import { describe, expect, it } from "vitest";

import {
  createAdrenalineRushDriver,
  runSelectedUnitIdentityReplay,
  type AdrenalineRushSelectedUnitIdentityReplay,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";

const selectedUnitIdentityReplays = [
  {
    taskId: "L1H-ORC-ADRENALINE-RUSH",
    unitId: "orc_adrenaline_rush",
    driver: "adrenalineRush",
    actions: ["doAdrenalineRushDash", "doRejectSecondDash"],
    sequences: [
      {
        name: "bonus-action-dash-grants-temporary-hit-points",
        actions: ["doAdrenalineRushDash"],
        expected: {
          actorTempHp: 3,
          bonusActionAvailable: false,
          dashBonusFeet: 30,
          featureUsesRemaining: 2,
          lastResult: "resolved",
          lastInvalidReason: "",
        },
      },
      {
        name: "spent-bonus-action-rejects-second-dash",
        actions: ["doAdrenalineRushDash", "doRejectSecondDash"],
        expected: {
          actorTempHp: 3,
          bonusActionAvailable: false,
          dashBonusFeet: 30,
          featureUsesRemaining: 2,
          lastResult: "invalid",
          lastInvalidReason: "staleSubject",
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<AdrenalineRushSelectedUnitIdentityReplay>;

describe("Adrenaline Rush", () => {
  it("replays selected Unit identities deterministically", async () => {
    expect(
      createAdrenalineRushDriver()().getState?.(),
      "initial projection",
    ).toMatchObject({
      actorTempHp: 1,
      bonusActionAvailable: true,
      dashBonusFeet: 0,
      featureUsesRemaining: 3,
    });

    for (const replay of selectedUnitIdentityReplays) {
      for (const sequence of replay.sequences) {
        expect(sequence.actions.length).toBeGreaterThan(0);
      }
      // Checks that each action binds the Unit id.
      await runSelectedUnitIdentityReplay(replay);
      for (const sequence of replay.sequences) {
        const driver = createAdrenalineRushDriver()();
        for (const actionName of sequence.actions) {
          await driver.actions[actionName]?.handler({});
        }
        expect(driver.getState?.(), sequence.name).toEqual(sequence.expected);
      }
    }
  });

  it("says why it refuses a second dash on the same Bonus Action", async () => {
    const refusals: unknown[] = [];
    const driver = createAdrenalineRushDriver(undefined, (refusal) => {
      refusals.push(refusal);
    })();

    await driver.actions.doAdrenalineRushDash.handler({});
    await driver.actions.doRejectSecondDash.handler({});

    expect(refusals).toEqual([
      {
        reason: "staleSubject",
        message: "Bonus Action is no longer available for the current actor.",
      },
    ]);
  });
});
