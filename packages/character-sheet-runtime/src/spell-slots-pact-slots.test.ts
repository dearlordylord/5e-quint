// UNIT-IDENTITY-EVIDENCE: selected-identity-replay B6-CLASS-FEATURE-IDENTITY-BATCH-3 warlock_magical_cunning
// UNIT-IDENTITY-REPLAY: B6-CLASS-FEATURE-IDENTITY-BATCH-3 warlock_magical_cunning doMagicalCunningRecoversPactSlots doRejectMagicalCunningWithoutExpendedPactSlots
// KERNEL-COVERAGE: parity-witness SHEET.SPELL_SLOTS_PACT_SLOTS.TRANSITIONS
// KERNEL-COVERAGE: parity-witness SHEET.SPELL_SLOTS.TABLE_DERIVATION
import { describe, expect, it } from "vitest";
import {
  type SlotProjection,
  driverSchema,
  createSlotDriver,
} from "./spell-slots-pact-slots.test-support.ts";

type SlotDriverAction = Exclude<keyof typeof driverSchema, "init">;

type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly SlotDriverAction[];
  readonly expected: SlotProjection;
};

type SelectedUnitIdentityReplay = {
  readonly taskId: "B6-CLASS-FEATURE-IDENTITY-BATCH-3";
  readonly unitId: "warlock_magical_cunning";
  readonly actions: readonly SlotDriverAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const selectedUnitIdentityReplays = [
  {
    taskId: "B6-CLASS-FEATURE-IDENTITY-BATCH-3",
    unitId: "warlock_magical_cunning",
    actions: [
      "doMagicalCunningRecoversPactSlots",
      "doRejectMagicalCunningWithoutExpendedPactSlots",
    ],
    sequences: [
      {
        name: "selected-warlock-magical-cunning-recovers-pact-slots",
        actions: ["doMagicalCunningRecoversPactSlots"],
        expected: {
          outcome: "magical-cunning-recovers-pact-slots",
          accepted: true,
          message: "none",
          ordinaryLevel1Capacity: 0,
          ordinaryLevel1Expended: 0,
          ordinaryLevel2Capacity: 0,
          ordinaryLevel2Expended: 0,
          createdLevel1Capacity: 0,
          createdLevel1Expended: 0,
          pactSlotLevel: 1,
          pactSlotCapacity: 2,
          pactSlotExpended: 1,
          arcaneRecoveryUsedSinceLongRest: false,
          magicalCunningUsedSinceLongRest: true,
          replayIndex: 9,
        },
      },
      {
        name: "selected-warlock-magical-cunning-rejects-fresh-pact-slots",
        actions: ["doRejectMagicalCunningWithoutExpendedPactSlots"],
        expected: {
          outcome: "magical-cunning-no-expended-pact-slots-rejected",
          accepted: false,
          message: "Magical Cunning must recover expended Pact Slots.",
          ordinaryLevel1Capacity: 0,
          ordinaryLevel1Expended: 0,
          ordinaryLevel2Capacity: 0,
          ordinaryLevel2Expended: 0,
          createdLevel1Capacity: 0,
          createdLevel1Expended: 0,
          pactSlotLevel: 1,
          pactSlotCapacity: 2,
          pactSlotExpended: 0,
          arcaneRecoveryUsedSinceLongRest: false,
          magicalCunningUsedSinceLongRest: false,
          replayIndex: 10,
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

describe("Character Sheet Spell Slot/Pact Slot", () => {
  it("replays selected Unit identities deterministically", async () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions = new Set<SlotDriverAction>();

      for (const sequence of replay.sequences) {
        const driver = createSlotDriver()();

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          const action = driver.actions[actionName];
          if (action === undefined) {
            throw new Error(
              `Missing Character Sheet Spell Slot/Pact Slot action ${actionName}.`,
            );
          }
          await action.handler({});
        }

        const runtime = driver.getState?.();
        if (runtime === undefined) {
          throw new Error(
            "Character Sheet Spell Slot/Pact Slot driver must expose getState.",
          );
        }
        expect(runtime, `${replay.unitId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });
});
