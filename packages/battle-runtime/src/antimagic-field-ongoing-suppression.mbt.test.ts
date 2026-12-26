// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-magic-suppression-emanation
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.ANTIMAGIC_FIELD_ONGOING_SUPPRESSION

import { describe, expect, it } from "vitest";

import {
  assertWitnessProtocolConsistentWithScenario,
  booleanField,
  decodeWitnessProtocolState,
  numberFromQuintInt,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";

import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import {
  type AntimagicLastResult,
  type AntimagicFieldOngoingSuppressionState,
  createAntimagicFieldOngoingSuppressionDriver,
} from "./antimagic-field-ongoing-suppression.test-support.ts";

const ANTIMAGIC_FIELD_ONGOING_SUPPRESSION_SCENARIO_OUTCOME_BY_TAG: Readonly<
  Record<string, AntimagicLastResult>
> = {
  Init: "init",
  SuppressedOrdinarySpell: "suppressedOrdinarySpell",
  SuppressedArtifactSpell: "suppressedArtifactSpell",
  Restored: "restored",
} as const;

const antimagicStateCheck = stateCheck(
  normalizeAntimagicQuintState,
  compareAntimagicStates,
);

describe("Antimagic Field ongoing suppression MBT parity", () => {
  it(
    "matches the TS reducer slice against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-antimagic-field-ongoing-suppression.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createAntimagicFieldOngoingSuppressionDriver(),
        maxSteps: 4,
        stateCheck: antimagicStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function normalizeAntimagicQuintState(
  raw: unknown,
): AntimagicFieldOngoingSuppressionState {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const scenarioResult = antimagicLastResult(state["qScenarioOutcome"]);
  const protocol = decodeWitnessProtocolState({
    state,
    protocolField: "protocol",
    noInvalidReason: "",
    decodeHole: antimagicOngoingSuppressionUnexpectedHole,
  });
  if (protocol.holes.length !== 0) {
    throw new Error(
      "Expected Antimagic Field ongoing suppression witness holes to be empty.",
    );
  }
  assertWitnessProtocolConsistentWithScenario({
    label: "Antimagic Field ongoing suppression",
    scenarioOutcome: scenarioResult,
    protocol,
  });
  return {
    actionAvailable: booleanField(state, "qActionAvailable"),
    spellAvailable: booleanField(state, "qSpellAvailable"),
    ongoingSpellEffectActive: booleanField(state, "qOngoingSpellEffectActive"),
    suppressionActive: booleanField(state, "qSuppressionActive"),
    suppressedEffectRefCount: numberFromQuintInt(
      state["qSuppressedEffectRefCount"],
      "qSuppressedEffectRefCount",
    ),
    ongoingSpellSuppressed: booleanField(state, "qOngoingSpellSuppressed"),
    antimagicCasterConcentrating: booleanField(
      state,
      "qAntimagicCasterConcentrating",
    ),
    lastResult: scenarioResult,
  };
}

function antimagicOngoingSuppressionUnexpectedHole(raw: unknown): never {
  throw new Error(
    `Antimagic Field ongoing suppression witness does not expect holes; received ${String(raw)}.`,
  );
}

function compareAntimagicStates(
  runtime: AntimagicFieldOngoingSuppressionState,
  quint: AntimagicFieldOngoingSuppressionState,
): boolean {
  try {
    expect(runtime).toEqual(quint);
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(error.message);
    }
    throw error;
  }
  return true;
}

function antimagicLastResult(raw: unknown): AntimagicLastResult {
  const tag = quintVariantTag(raw, "qScenarioOutcome");
  const value =
    ANTIMAGIC_FIELD_ONGOING_SUPPRESSION_SCENARIO_OUTCOME_BY_TAG[tag];
  if (value !== undefined) {
    return value;
  }
  throw new Error(
    `Expected Quint scenario outcome variant qScenarioOutcome, got ${tag}.`,
  );
}
