// UNIT-IDENTITY-EVIDENCE: selected-identity-replay B6-CLASS-FEATURE-IDENTITY-BATCH-3 warlock_magical_cunning
// UNIT-IDENTITY-REPLAY: B6-CLASS-FEATURE-IDENTITY-BATCH-3 warlock_magical_cunning doMagicalCunningRecoversPactSlots doRejectMagicalCunningWithoutExpendedPactSlots
// KERNEL-COVERAGE: parity-witness SHEET.SPELL_SLOTS_PACT_SLOTS.TRANSITIONS
// KERNEL-COVERAGE: parity-witness SHEET.SPELL_SLOTS.TABLE_DERIVATION
import { stateCheck } from "@firfi/quint-connect";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { describe, expect, it } from "vitest";
import {
  slotScenarios,
  type SlotProjection,
  createSlotDriver,
} from "./spell-slots-pact-slots.test-support.ts";

const slotReplayStepCount = slotScenarios.length - 1;

const slotStateCheck = stateCheck(normalizeSlotQuintState, compareSlotState);

describe("Character Sheet Spell Slot/Pact Slot deterministic QNT replay", () => {
  it(
    "replays slot capacity, current state, rest outcomes, and feature recovery",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "character-sheet-spell-slots-pact-slots.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createSlotDriver(),
        maxSteps: slotReplayStepCount,
        stateCheck: slotStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function normalizeSlotQuintState(raw: unknown): SlotProjection {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Expected Quint Spell Slot/Pact Slot state object.");
  }
  const root: Readonly<Record<string, unknown>> = Object.fromEntries(
    Object.entries(raw),
  );
  const state = recordField(root, "qState");
  return {
    outcome: outcomeField(state["outcome"]),
    accepted: booleanField(state["accepted"], "qState.accepted"),
    message: stringField(state["message"], "qState.message"),
    ordinaryLevel1Capacity: numberFromQuintInt(
      state["ordinaryLevel1Capacity"],
      "qState.ordinaryLevel1Capacity",
    ),
    ordinaryLevel1Expended: numberFromQuintInt(
      state["ordinaryLevel1Expended"],
      "qState.ordinaryLevel1Expended",
    ),
    ordinaryLevel2Capacity: numberFromQuintInt(
      state["ordinaryLevel2Capacity"],
      "qState.ordinaryLevel2Capacity",
    ),
    ordinaryLevel2Expended: numberFromQuintInt(
      state["ordinaryLevel2Expended"],
      "qState.ordinaryLevel2Expended",
    ),
    createdLevel1Capacity: numberFromQuintInt(
      state["createdLevel1Capacity"],
      "qState.createdLevel1Capacity",
    ),
    createdLevel1Expended: numberFromQuintInt(
      state["createdLevel1Expended"],
      "qState.createdLevel1Expended",
    ),
    pactSlotLevel: numberFromQuintInt(
      state["pactSlotLevel"],
      "qState.pactSlotLevel",
    ),
    pactSlotCapacity: numberFromQuintInt(
      state["pactSlotCapacity"],
      "qState.pactSlotCapacity",
    ),
    pactSlotExpended: numberFromQuintInt(
      state["pactSlotExpended"],
      "qState.pactSlotExpended",
    ),
    arcaneRecoveryUsedSinceLongRest: booleanField(
      state["arcaneRecoveryUsedSinceLongRest"],
      "qState.arcaneRecoveryUsedSinceLongRest",
    ),
    magicalCunningUsedSinceLongRest: booleanField(
      state["magicalCunningUsedSinceLongRest"],
      "qState.magicalCunningUsedSinceLongRest",
    ),
    replayIndex: numberFromQuintInt(state["replayIndex"], "qState.replayIndex"),
  };
}

function compareSlotState(
  runtime: SlotProjection,
  quint: SlotProjection,
): boolean {
  try {
    expect(runtime).toEqual(quint);
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(
        `${runtime.outcome}: ${error.message}\nruntime=${JSON.stringify(runtime)}\nquint=${JSON.stringify(quint)}`,
      );
    }
    throw error;
  }
  return true;
}

function numberFromQuintInt(raw: unknown, field: string): number {
  if (typeof raw === "number") return raw;
  if (typeof raw === "bigint") return Number(raw);
  throw new Error(`Expected Quint integer field ${field}.`);
}

function booleanField(raw: unknown, field: string): boolean {
  if (typeof raw === "boolean") return raw;
  throw new Error(`Expected Quint boolean field ${field}.`);
}

function stringField(raw: unknown, field: string): string {
  if (typeof raw === "string") return raw;
  throw new Error(`Expected Quint string field ${field}.`);
}

const qntOutcomeByVariant = {
  CharacterSheetSpellSlotsPactSlotsInit: "init",
  CharacterSheetSpellSlotsPactSlotsOrdinaryExpenditureOverCapacityRejected:
    "ordinary-expenditure-over-capacity-rejected",
  CharacterSheetSpellSlotsPactSlotsPactExpenditureOverCapacityRejected:
    "pact-expenditure-over-capacity-rejected",
  CharacterSheetSpellSlotsPactSlotsShortRestRestoresPactSlotsOnly:
    "short-rest-restores-pact-slots-only",
  CharacterSheetSpellSlotsPactSlotsShortRestArcaneRecoveryRefundsOrdinarySpellSlot:
    "short-rest-arcane-recovery-refunds-ordinary-spell-slot",
  CharacterSheetSpellSlotsPactSlotsLongRestRestoresOrdinaryPactAndClearsCreatedSlots:
    "long-rest-restores-ordinary-pact-and-clears-created-slots",
  CharacterSheetSpellSlotsPactSlotsShortRestInterruptedNoSlotBenefit:
    "short-rest-interrupted-no-slot-benefit",
  CharacterSheetSpellSlotsPactSlotsLongRestInterruptedBeforeOneHourNoSlotBenefit:
    "long-rest-interrupted-before-one-hour-no-slot-benefit",
  CharacterSheetSpellSlotsPactSlotsLongRestInterruptedWithShortRestSlotBenefits:
    "long-rest-interrupted-with-short-rest-slot-benefits",
  CharacterSheetSpellSlotsPactSlotsMagicalCunningRecoversPactSlots:
    "magical-cunning-recovers-pact-slots",
  CharacterSheetSpellSlotsPactSlotsMagicalCunningNoExpendedPactSlotsRejected:
    "magical-cunning-no-expended-pact-slots-rejected",
  CharacterSheetSpellSlotsPactSlotsArcaneRecoveryPactSlotRefundRejected:
    "arcane-recovery-pact-slot-refund-rejected",
  CharacterSheetSpellSlotsPactSlotsMagicalCunningWarlockNineteen:
    "magical-cunning-warlock-nineteen",
  CharacterSheetSpellSlotsPactSlotsMagicalCunningWarlockTwenty:
    "magical-cunning-warlock-twenty",
} as const;

function outcomeField(
  raw: unknown,
): (typeof qntOutcomeByVariant)[keyof typeof qntOutcomeByVariant] {
  const tag = nullaryVariantTag(raw, "qState.outcome");
  const outcome = Object.entries(qntOutcomeByVariant).find(
    ([variant]) => variant === tag,
  )?.[1];
  if (outcome !== undefined) return outcome;
  throw new Error(`Unknown Quint outcome variant ${tag}.`);
}

function nullaryVariantTag(raw: unknown, field: string): string {
  if (typeof raw === "string") return raw;
  if (raw !== null && typeof raw === "object" && "tag" in raw) {
    const record = Object.fromEntries(Object.entries(raw));
    const tag = record["tag"];
    if (typeof tag === "string") return tag;
  }
  throw new Error(`Expected Quint variant field ${field}.`);
}

function recordField(
  raw: Readonly<Record<string, unknown>>,
  field: string,
): Readonly<Record<string, unknown>> {
  const value = raw[field];
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Expected Quint record field ${field}.`);
  }
  return Object.fromEntries(Object.entries(value));
}
