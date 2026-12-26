import { unitId } from "@dnd/shared/game-facts";
import type { StatBlockProcedureEntry } from "@dnd/surface/surface/stat-block-types";
// RAW-COVERAGE: verification-owner:runtime-test RAW-STAT-BLOCK-SPELLCASTING-AT-WILL-GROUP-001
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test stat-block.spellcasting.at-will-group
// RAW-COVERAGE: verification-owner:runtime-test RAW-STAT-BLOCK-SPELLCASTING-LIMITED-GROUP-001
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test stat-block.spellcasting.limited-group
// RAW-COVERAGE: verification-owner:runtime-test RAW-STAT-BLOCK-SPELL-INVOCATION-UNRESTRICTED-001
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test stat-block.spell-invocation.unrestricted
// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.SPELLCASTING_AT_WILL_GROUP
// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.SPELLCASTING_LIMITED_GROUP

import { Result } from "effect";
import { describe, it, expect } from "vitest";

import { startBattle } from "./battle-start.ts";
import { discoverBattleActCandidates } from "./battle-execution-composition.ts";
import { resolveBattleSubject } from "./index.ts";
import {
  battleId,
  statBlockCreatureInit,
  statBlockRecord,
} from "./battle-runtime.test-support.ts";
import { combatantId } from "./identity.ts";
import { syntheticSpellcastingProcedureEntry } from "./stat-block-spellcasting-procedure.test-support.ts";
import {
  damageRollFillWithGroups,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { defineDriver } from "./battle-runtime-mbt-driver-kit.test-support.ts";

function execute(bonus: boolean, repeat: boolean) {
  const actorId = combatantId("synthetic-profiled-mbt-caster");
  const base = statBlockRecord();
  const entry = syntheticSpellcastingProcedureEntry({
    unrestrictedSpellId: "false_life",
  });
  if (entry.procedure.kind !== "spellcasting")
    throw new Error("Expected authored spellcasting fixture.");
  const group = entry.procedure.groups[0];
  if (group?.kind !== "at_will") throw new Error("Expected at-will group.");
  const selected: Extract<
    StatBlockProcedureEntry,
    { readonly procedure: { readonly kind: "spellcasting" } }
  > = {
    ...entry,
    procedure: {
      ...entry.procedure,
      groups: [{ ...group, spells: [{ spellId: unitId("false_life") }] }],
    },
  };
  const {
    actions: _actions,
    bonusActions: _bonusActions,
    ...baseFacts
  } = base.statBlock;
  const started = startBattle({
    battleId: battleId("synthetic-profiled-mbt"),
    combatants: [
      statBlockCreatureInit({
        combatantId: actorId,
        initiative: 20,
        statBlock: {
          ...base,
          statBlock: {
            ...baseFacts,
            ...(bonus ? { bonusActions: [selected] } : { actions: [selected] }),
          },
        },
      }),
    ],
  });
  if (Result.isFailure(started)) throw new Error("Expected admitted caster.");
  let state = started.success.state;
  const cast = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === (bonus ? "bonusActionSpell" : "actionSpell"),
  );
  if (cast === undefined)
    throw new Error("Expected production-discovered spell.");
  const fill = damageRollFillWithGroups(
    requireHole(cast.initialHoles, "rolledDice"),
    [[3, 4]],
  );
  const first = resolveBattleSubject({
    state,
    subject: cast.subject,
    fills: [fill],
  });
  if (first.tag !== "resolved")
    throw new Error(JSON.stringify({ bonus, first }));
  state = first.state;
  let admitted = true;
  let refusal = { reason: "", message: "" };
  if (repeat) {
    const second = resolveBattleSubject({
      state,
      subject: cast.subject,
      fills: [fill],
    });
    admitted = second.tag === "resolved";
    if (second.tag === "resolved") state = second.state;
    if (second.tag === "invalid")
      refusal = { reason: second.reason, message: second.message };
  }
  return {
    actionAvailable: state.currentTurnResources.actionResources.length > 0,
    bonusActionAvailable: state.currentTurnResources.currentHasBonusAction,
    temporaryHitPoints: Number(state.combatants.get(actorId)?.tempHp),
    admitted,
    refusal,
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
    temporaryHitPoints: 0,
    admitted: true,
    refusal: { reason: "", message: "" },
  };
  return {
    init: () => {
      state = {
        actionAvailable: true,
        bonusActionAvailable: true,
        temporaryHitPoints: 0,
        admitted: true,
        refusal: { reason: "", message: "" },
      };
    },
    doActionCast: () => {
      state = execute(false, false);
    },
    doBonusCast: () => {
      state = execute(true, false);
    },
    doRejectSpentAction: () => {
      state = execute(false, true);
    },
    doRejectSpentBonus: () => {
      state = execute(true, true);
    },
    getState: () => state,
  };
});
describe("profiled Stat Block production spell parity", () => {
  function expectedCast(
    overrides: Partial<ReturnType<typeof execute>> = {},
  ): ReturnType<typeof execute> {
    return {
      ...{
        actionAvailable: true,
        bonusActionAvailable: true,
        temporaryHitPoints: 0,
        admitted: true,
        refusal: { reason: "", message: "" },
      },
      ...overrides,
    };
  }

  // Each row: the actions from a fresh battle, then everything they leave behind.
  const tableRows: ReadonlyArray<
    readonly [readonly (keyof typeof schema)[], ReturnType<typeof execute>]
  > = [
    [[], expectedCast()],
    [
      ["doActionCast"],
      expectedCast({ actionAvailable: false, temporaryHitPoints: 11 }),
    ],
    [
      ["doBonusCast"],
      expectedCast({ bonusActionAvailable: false, temporaryHitPoints: 11 }),
    ],
    [
      ["doRejectSpentAction"],
      expectedCast({
        actionAvailable: false,
        temporaryHitPoints: 11,
        admitted: false,
        refusal: {
          reason: "staleSubject",
          message: "Magic action is no longer available for the current actor.",
        },
      }),
    ],
    [
      ["doRejectSpentBonus"],
      expectedCast({
        bonusActionAvailable: false,
        temporaryHitPoints: 11,
        admitted: false,
        refusal: {
          reason: "staleSubject",
          message:
            "Bonus Action spell is no longer available for the current actor.",
        },
      }),
    ],
  ];

  describe("profiled Stat Block production spell", () => {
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
