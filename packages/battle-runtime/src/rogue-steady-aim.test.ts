// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.rogue-steady-aim
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3PUTB-01-ROGUE-STEADY-AIM-RUNTIME rogue_steady_aim
// UNIT-IDENTITY-REPLAY: L3PUTB-01-ROGUE-STEADY-AIM-RUNTIME rogue_steady_aim doSteadyAim doRejectAfterMoved doRejectSecondAim
import { describe, expect, it } from "vitest";

import {
  createRogueSteadyAimDriver,
  runSelectedUnitIdentityReplay,
  type RogueSteadyAimMbtProjection,
  type RogueSteadyAimSelectedUnitIdentityReplay,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";

const rogueSteadyAimDriverSchema = {
  init: {},
  doSteadyAim: {},
  doRejectAfterMoved: {},
  doRejectSecondAim: {},
  doAttackConsumesAdvantage: {},
  doEndTurnCleanup: {},
} as const;

const selectedUnitIdentityReplays = [
  {
    taskId: "L3PUTB-01-ROGUE-STEADY-AIM-RUNTIME",
    unitId: "rogue_steady_aim",
    driver: "rogueSteadyAim",
    actions: ["doSteadyAim", "doRejectAfterMoved", "doRejectSecondAim"],
    sequences: [
      {
        name: "bonus-action-aim-projects-next-attack-and-speed-zero",
        actions: ["doSteadyAim"],
        expected: {
          bonusActionAvailable: false,
          actorSpeedFeet: 0,
          nextAttackAdvantageActive: true,
          speedZeroActive: true,
          attackRollMode: "advantage",
          lastResult: "resolved",
          lastInvalidReason: "",
          lastInvalidMessage: "",
        },
      },
      {
        name: "moved-this-turn-rejects",
        actions: ["doRejectAfterMoved"],
        expected: {
          bonusActionAvailable: true,
          actorSpeedFeet: 30,
          nextAttackAdvantageActive: false,
          speedZeroActive: false,
          attackRollMode: "normal",
          lastResult: "invalid",
          lastInvalidReason: "staleSubject",
          lastInvalidMessage:
            "Steady Aim is available only if the actor has not moved this turn.",
        },
      },
      {
        name: "spent-bonus-action-rejects-second-aim",
        actions: ["doSteadyAim", "doRejectSecondAim"],
        expected: {
          bonusActionAvailable: false,
          actorSpeedFeet: 0,
          nextAttackAdvantageActive: true,
          speedZeroActive: true,
          attackRollMode: "advantage",
          lastResult: "invalid",
          lastInvalidReason: "staleSubject",
          lastInvalidMessage: "Steady Aim Bonus Action is no longer available.",
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<RogueSteadyAimSelectedUnitIdentityReplay>;

function expectedSteadyAim(
  overrides: Partial<RogueSteadyAimMbtProjection> = {},
): RogueSteadyAimMbtProjection {
  return {
    ...{
      bonusActionAvailable: true,
      actorSpeedFeet: 30,
      nextAttackAdvantageActive: false,
      speedZeroActive: false,
      attackRollMode: "normal",
      lastResult: "init",
      lastInvalidReason: "",
      lastInvalidMessage: "",
    },
    ...overrides,
  };
}

// Each row: the actions from a fresh battle, then everything they leave behind.
const tableRows: ReadonlyArray<
  readonly [
    readonly (keyof typeof rogueSteadyAimDriverSchema)[],
    RogueSteadyAimMbtProjection,
  ]
> = [
  [[], expectedSteadyAim()],
  [
    ["doSteadyAim", "doAttackConsumesAdvantage"],
    expectedSteadyAim({
      bonusActionAvailable: false,
      actorSpeedFeet: 0,
      speedZeroActive: true,
      lastResult: "resolved",
    }),
  ],
  [
    ["doSteadyAim", "doEndTurnCleanup"],
    expectedSteadyAim({ lastResult: "resolved" }),
  ],
  [
    ["doRejectAfterMoved"],
    expectedSteadyAim({
      lastResult: "invalid",
      lastInvalidReason: "staleSubject",
      lastInvalidMessage:
        "Steady Aim is available only if the actor has not moved this turn.",
    }),
  ],
  [
    ["doSteadyAim", "doRejectSecondAim"],
    expectedSteadyAim({
      bonusActionAvailable: false,
      actorSpeedFeet: 0,
      nextAttackAdvantageActive: true,
      speedZeroActive: true,
      attackRollMode: "advantage",
      lastResult: "invalid",
      lastInvalidReason: "staleSubject",
      lastInvalidMessage: "Steady Aim Bonus Action is no longer available.",
    }),
  ],
  [
    ["doSteadyAim"],
    expectedSteadyAim({
      bonusActionAvailable: false,
      actorSpeedFeet: 0,
      nextAttackAdvantageActive: true,
      speedZeroActive: true,
      attackRollMode: "advantage",
      lastResult: "resolved",
    }),
  ],
];

describe("Rogue Steady Aim", () => {
  it("replays selected Unit identities deterministically", async () => {
    for (const replay of selectedUnitIdentityReplays) {
      for (const sequence of replay.sequences) {
        expect(sequence.actions.length).toBeGreaterThan(0);
      }
      // Checks that each action binds the Unit id.
      await runSelectedUnitIdentityReplay(replay);
      for (const sequence of replay.sequences) {
        const driver = createRogueSteadyAimDriver()();
        for (const actionName of sequence.actions) {
          await driver.actions[actionName]?.handler({});
        }
        expect(driver.getState?.(), sequence.name).toEqual(sequence.expected);
      }
    }
  });

  it.each(tableRows)("%j", async (actions, expected) => {
    const replay = createRogueSteadyAimDriver(rogueSteadyAimDriverSchema)();
    for (const actionName of actions) {
      const action = replay.actions[actionName];
      if (action === undefined) throw new Error(`Missing ${actionName}.`);
      await action.handler({});
    }
    expect(replay.getState?.()).toEqual(expected);
  });
});
