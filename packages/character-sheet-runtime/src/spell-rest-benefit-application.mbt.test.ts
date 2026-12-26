// KERNEL-COVERAGE: parity-witness SHEET.SPELL_REST_BENEFIT.APPLICATION
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay B12-LEVEL2-PROTECTION-SPELL-IDENTITY-BATCH prayer_of_healing
// UNIT-IDENTITY-REPLAY: B12-LEVEL2-PROTECTION-SPELL-IDENTITY-BATCH prayer_of_healing doApplyPrayerOfHealingRestBenefit doRejectRecipientLongRestLockout
import { stateCheck } from "@firfi/quint-connect";
import { describe, expect, it } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import {
  spellRestBenefitScenarios,
  type SpellRestBenefitProjection,
  createSpellRestBenefitDriver,
} from "./spell-rest-benefit-application.test-support.ts";

const spellRestBenefitReplayStepCount = spellRestBenefitScenarios.length - 1;

const spellRestBenefitStateCheck = stateCheck(
  normalizeSpellRestBenefitQuintState,
  compareSpellRestBenefitState,
);

describe("Character Sheet Spell Rest Benefit deterministic QNT replay", () => {
  it(
    "replays Prayer of Healing slot spend, Short Rest benefit, healing, and lockout",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "character-sheet-spell-rest-benefit-application.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createSpellRestBenefitDriver(),
        maxSteps: spellRestBenefitReplayStepCount,
        stateCheck: spellRestBenefitStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function normalizeSpellRestBenefitQuintState(
  raw: unknown,
): SpellRestBenefitProjection {
  const state = recordField(quintStateRecord(raw), "qState");
  return {
    outcome: outcomeField(state["outcome"]),
    slotSpent: booleanField(state["slotSpent"], "qState.slotSpent"),
    shortRestBenefitApplied: booleanField(
      state["shortRestBenefitApplied"],
      "qState.shortRestBenefitApplied",
    ),
    healingApplied: booleanField(
      state["healingApplied"],
      "qState.healingApplied",
    ),
    healingDiceCount: numberFromQuintInt(
      state["healingDiceCount"],
      "qState.healingDiceCount",
    ),
    longRestLockoutStored: booleanField(
      state["longRestLockoutStored"],
      "qState.longRestLockoutStored",
    ),
    replayIndex: numberFromQuintInt(state["replayIndex"], "qState.replayIndex"),
  };
}

function compareSpellRestBenefitState(
  runtime: SpellRestBenefitProjection,
  quint: SpellRestBenefitProjection,
): boolean {
  try {
    expect(runtime).toEqual(quint);
  } catch (error) {
    if (error instanceof Error) throw new Error(error.message);
    throw error;
  }
  return true;
}

function quintStateRecord(raw: unknown): Readonly<Record<string, unknown>> {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Expected Quint Spell Rest Benefit state.");
  }
  return Object.fromEntries(Object.entries(raw));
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

function booleanField(raw: unknown, field: string): boolean {
  if (typeof raw === "boolean") return raw;
  throw new Error(`Expected boolean field ${field}.`);
}

function numberFromQuintInt(raw: unknown, field: string): number {
  if (typeof raw === "number") return raw;
  if (typeof raw === "bigint") return Number(raw);
  throw new Error(`Expected Quint integer field ${field}.`);
}

const qntOutcomeByVariant = {
  CharacterSheetSpellRestBenefitApplicationInit: "init",
  CharacterSheetSpellRestBenefitApplicationApplied: "applied",
  CharacterSheetSpellRestBenefitApplicationRecipientLockoutRejected:
    "recipient-lockout-rejected",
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
