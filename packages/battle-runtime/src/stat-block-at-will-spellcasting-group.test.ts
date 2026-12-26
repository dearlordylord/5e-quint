// RAW-COVERAGE: verification-owner:runtime-test RAW-STAT-BLOCK-SPELLCASTING-AT-WILL-GROUP-001
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test stat-block.spellcasting.at-will-group
// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.SPELLCASTING_AT_WILL_GROUP

import { Result } from "effect";
import {
  resetTurnActionEconomy,
  type ActionEconomyState,
} from "@dnd/shared-algebras/action-economy-algebra";
import { describe, it, expect } from "vitest";

import { defineDriver } from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { spendSpellCastAction } from "./battle-reducer/spellcasting-action-cost.ts";

function ready(): ActionEconomyState {
  return resetTurnActionEconomy({
    actionResources: [],
    actionTakenThisTurn: false,
    currentHasBonusAction: false,
    bonusActionsBarred: false,
    actionAndBonusActionBarred: false,
    actionOrBonusActionExclusion: { kind: "notRestricted" },
    movementActionBonusActionExclusion: { kind: "notRestricted" },
    objectInteraction: "available",
  });
}

function projection(cost: "magicAction" | "bonusAction", repeat: boolean) {
  const first = spendSpellCastAction(ready(), cost);
  if (Result.isFailure(first)) throw new Error(first.failure);
  const final = repeat ? spendSpellCastAction(first.success, cost) : first;
  const resources = Result.isFailure(final) ? first.success : final.success;
  return {
    actionAvailable: resources.actionResources.length > 0,
    bonusActionAvailable: resources.currentHasBonusAction,
    admitted: Result.isSuccess(final),
    refusal: Result.isFailure(final) ? final.failure : "",
  };
}

const schema = {
  init: {},
  doActionCast: {},
  doBonusCast: {},
  doRejectSpentAction: {},
  doRejectSpentBonus: {},
} as const;
const driver = defineDriver(schema, () => {
  let state = {
    actionAvailable: true,
    bonusActionAvailable: true,
    admitted: true,
    refusal: "",
  };
  return {
    init: () => {
      state = {
        actionAvailable: true,
        bonusActionAvailable: true,
        admitted: true,
        refusal: "",
      };
    },
    doActionCast: () => {
      state = projection("magicAction", false);
    },
    doBonusCast: () => {
      state = projection("bonusAction", false);
    },
    doRejectSpentAction: () => {
      state = projection("magicAction", true);
    },
    doRejectSpentBonus: () => {
      state = projection("bonusAction", true);
    },
    getState: () => state,
  };
});

describe("at-will Stat Block spellcasting action-cost parity", () => {
  function expectedCast(
    overrides: Partial<ReturnType<typeof projection>> = {},
  ): ReturnType<typeof projection> {
    return {
      ...{
        actionAvailable: true,
        bonusActionAvailable: true,
        admitted: true,
        refusal: "",
      },
      ...overrides,
    };
  }

  // Each row: the actions from a fresh battle, then everything they leave behind.
  const tableRows: ReadonlyArray<
    readonly [readonly (keyof typeof schema)[], ReturnType<typeof projection>]
  > = [
    [[], expectedCast()],
    [["doActionCast"], expectedCast({ actionAvailable: false })],
    [["doBonusCast"], expectedCast({ bonusActionAvailable: false })],
    [
      ["doRejectSpentAction"],
      expectedCast({
        actionAvailable: false,
        admitted: false,
        refusal: "Magic action is no longer available for the current actor.",
      }),
    ],
    [
      ["doRejectSpentBonus"],
      expectedCast({
        bonusActionAvailable: false,
        admitted: false,
        refusal:
          "Bonus Action spell is no longer available for the current actor.",
      }),
    ],
  ];

  describe("at-will Stat Block spellcasting action cost", () => {
    it.each(tableRows)("%j", async (actions, expected) => {
      const replay = driver();
      for (const actionName of actions) {
        const action = replay.actions[actionName];
        if (action === undefined) throw new Error(`Missing ${actionName}.`);
        await action.handler({});
      }
      expect(replay.getState?.()).toEqual(expected);
    });
  });
});
