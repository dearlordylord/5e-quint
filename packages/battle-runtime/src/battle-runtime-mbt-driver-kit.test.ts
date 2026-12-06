import { describe, expect, it } from "vitest";
import { combatantId } from "./identity.ts";
import { fighterVsGoblinBattle } from "./battle-runtime.test-support.ts";

import {
  assertWitnessProtocolConsistentWithScenario,
  booleanField,
  createBattleInterruptResolutionRecorder,
  decodeWitnessProtocolState,
  focusedMbtMaxSteps,
  initialBattleResolutionRecorderSnapshot,
  mbtPickSchemas,
  mbtTraceCount,
  mbtWitnessLastInvalidReasons,
  numberFromQuintInt,
  quintList,
  quintRecordField,
  quintSet,
  quintStateRecord,
  quintVariantTag,
  quintVariantValue,
  recordBattleResolutionResult,
  stringLiteralField,
  transformITFValue,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import type {
  BattleOrdinaryHole,
  BattleResolutionResult,
  BattleState,
} from "./index.ts";
import { snapshotBattle } from "./index.ts";

describe("battle-runtime MBT driver kit", () => {
  it("reads transformed Quint state fields with precise field failures", () => {
    const state = quintStateRecord({
      int: 3n,
      bool: true,
      choice: "target",
      nested: { value: 1 },
      set: new Set(["b", "a"]),
      list: [1, 2],
      tagged: { tag: "SomeTag", value: 12 },
    });

    expect(numberFromQuintInt(state["int"], "int")).toBe(3);
    expect(booleanField(state, "bool")).toBe(true);
    expect(stringLiteralField(state, "choice", ["actor", "target"])).toBe(
      "target",
    );
    expect(quintRecordField(state, "nested")).toEqual({ value: 1 });
    expect(quintSet(state["set"], "set")).toEqual(["b", "a"]);
    expect(quintList(state["list"], "list")).toEqual([1, 2]);
    expect(quintVariantTag(state["tagged"], "tagged")).toBe("SomeTag");
    expect(quintVariantValue(state["tagged"], "SomeTag", "tagged")).toBe(12);
    expect(() => booleanField(state, "missing")).toThrow(
      "Expected Quint state field missing.",
    );
  });

  it("keeps valid empty and negative variant payloads distinct from absence", () => {
    for (const value of [0, false, "", [], {}]) {
      expect(quintVariantValue({ tag: "Payload", value }, "Payload")).toEqual(
        value,
      );
      expect(quintVariantValue({ value, tag: "Payload" }, "Payload")).toEqual(
        value,
      );
    }
  });

  it("rejects a wrong tag, absent payload, and inherited payload", () => {
    const inherited = { tag: "Payload" };
    Object.setPrototypeOf(inherited, { value: 12 });
    for (const raw of [
      { tag: "Other", value: 12 },
      { tag: "Payload" },
      inherited,
    ]) {
      expect(() => quintVariantValue(raw, "Payload", "result")).toThrow(
        "Expected Quint Payload variant value field result.",
      );
    }
  });

  it("adapts quint-connect ITF transformation exports", () => {
    expect(transformITFValue({ "#bigint": "7" })).toBe(7n);
    expect(transformITFValue({ "#set": [1, 2] })).toEqual(new Set([1, 2]));
    expect(
      transformITFValue({ tag: "Tagged", value: { "#bigint": "5" } }),
    ).toEqual({ tag: "Tagged", value: 5n });
  });

  it("lists witness protocol invalid reasons with the witness sentinel", () => {
    expect(mbtWitnessLastInvalidReasons("none")).toEqual([
      "none",
      "staleSubject",
      "wrongActor",
      "missingCombatant",
      "invalidFill",
      "unsupportedSubject",
      "unsupportedActOption",
    ]);
  });

  it("decodes typed witness protocol records with variant results", () => {
    const emptyStringProtocol = decodeWitnessProtocolState({
      state: quintStateRecord({
        protocol: {
          holes: new Set([{ tag: "Second" }, { tag: "First" }]),
          result: "WNeedsHoles",
        },
      }),
      protocolField: "protocol",
      noInvalidReason: "",
      decodeHole: (raw): string => quintVariantTag(raw),
      compareHoles: (left, right) => left.localeCompare(right),
    });
    const noneProtocol = decodeWitnessProtocolState({
      state: quintStateRecord({
        protocol: {
          holes: new Set(["Movement"]),
          result: "WResolved",
        },
      }),
      protocolField: "protocol",
      noInvalidReason: "none",
      decodeHole: (raw): string => stringLiteral(raw, ["Movement"]),
    });

    expect(emptyStringProtocol).toEqual({
      holes: ["First", "Second"],
      lastResult: "needsHoles",
      lastInvalidReason: "",
    });
    expect(noneProtocol).toEqual({
      holes: ["Movement"],
      lastResult: "resolved",
      lastInvalidReason: "none",
    });
    const needsHolesProtocol = decodeWitnessProtocolState({
      state: quintStateRecord({
        protocol: {
          holes: new Set([{ tag: "Second" }, { tag: "First" }]),
          result: "WNeedsHoles",
        },
      }),
      protocolField: "protocol",
      noInvalidReason: "",
      decodeHole: (raw): string => quintVariantTag(raw),
      compareHoles: (left, right) => left.localeCompare(right),
    });
    const invalidProtocol = decodeWitnessProtocolState({
      state: quintStateRecord({
        protocol: {
          holes: new Set(["Movement"]),
          result: { tag: "WInvalid", value: "WWrongActor" },
        },
      }),
      protocolField: "protocol",
      noInvalidReason: "none",
      decodeHole: (raw): string => stringLiteral(raw, ["Movement"]),
    });

    expect(needsHolesProtocol).toEqual({
      holes: ["First", "Second"],
      lastResult: "needsHoles",
      lastInvalidReason: "",
    });
    expect(invalidProtocol).toEqual({
      holes: ["Movement"],
      lastResult: "invalid",
      lastInvalidReason: "wrongActor",
    });
  });

  it("rejects loose root-level protocol-shaped state fields", () => {
    expect(() =>
      decodeWitnessProtocolState({
        state: quintStateRecord({
          holes: new Set(["Movement"]),
          result: "WResolved",
        }),
        protocolField: "protocol",
        noInvalidReason: "none",
        decodeHole: (raw): string => stringLiteral(raw, ["Movement"]),
      }),
    ).toThrow("Expected Quint state field protocol.");
  });

  it("asserts scenario labels stay consistent with typed witness protocol results", () => {
    expect(() =>
      assertWitnessProtocolConsistentWithScenario({
        label: "test",
        scenarioOutcome: "init",
        protocol: {
          holes: [],
          lastResult: "init",
        },
      }),
    ).not.toThrow();
    expect(() =>
      assertWitnessProtocolConsistentWithScenario({
        label: "test",
        scenarioOutcome: "awaitingFill",
        protocol: {
          holes: ["Fill"],
          lastResult: "needsHoles",
        },
      }),
    ).not.toThrow();
    expect(() =>
      assertWitnessProtocolConsistentWithScenario({
        label: "test",
        scenarioOutcome: "complete",
        protocol: {
          holes: [],
          lastResult: "resolved",
        },
      }),
    ).not.toThrow();
    expect(() =>
      assertWitnessProtocolConsistentWithScenario({
        label: "test",
        scenarioOutcome: "rejected",
        protocol: {
          holes: [],
          lastResult: "invalid",
          lastInvalidReason: "invalidFill",
        },
        invalidScenarioReasons: { rejected: "invalidFill" },
      }),
    ).not.toThrow();
    expect(() =>
      assertWitnessProtocolConsistentWithScenario({
        label: "test",
        scenarioOutcome: "complete",
        protocol: {
          holes: [],
          lastResult: "init",
        },
      }),
    ).toThrow(
      "Expected test witness protocol result resolved for scenario complete, got init.",
    );
    expect(() =>
      assertWitnessProtocolConsistentWithScenario({
        label: "test",
        scenarioOutcome: "rejected",
        protocol: {
          holes: [],
          lastResult: "invalid",
          lastInvalidReason: "wrongActor",
        },
        invalidScenarioReasons: { rejected: "invalidFill" },
      }),
    ).toThrow(
      "Expected test witness invalid reason invalidFill for scenario rejected, got wrongActor.",
    );
  });

  it("folds production resolution results into the configured witness protocol", () => {
    const initialState = fighterVsGoblinBattle();
    const resolvedState = fighterVsGoblinBattle();
    const needsHolesState = fighterVsGoblinBattle();
    // This test only verifies that the recorder preserves hole object identity;
    // no Death Saving Throw hole fields are inspected.
    const hole = { kind: "deathSavingThrow" } as BattleOrdinaryHole;

    const initial = initialBattleResolutionRecorderSnapshot(
      initialState,
      "none",
    );
    const resolved = recordBattleResolutionResult(
      initial,
      resolvedResult(resolvedState),
      "none",
    );
    const needsHoles = recordBattleResolutionResult(
      resolved,
      needsHolesResult(needsHolesState, [hole]),
      "none",
    );
    const invalid = recordBattleResolutionResult(
      needsHoles,
      invalidResult("wrongActor"),
      "none",
    );

    expect(resolved).toMatchObject({
      state: resolvedState,
      holes: [],
      lastResult: "resolved",
      lastInvalidReason: "none",
    });
    expect(needsHoles).toMatchObject({
      state: needsHolesState,
      holes: [hole],
      lastResult: "needsHoles",
      lastInvalidReason: "none",
    });
    expect(invalid).toMatchObject({
      state: needsHolesState,
      holes: [hole],
      lastResult: "invalid",
      lastInvalidReason: "wrongActor",
    });
  });

  it("provides an interrupt recorder with the same witness protocol contract", () => {
    const initialState = fighterVsGoblinBattle();
    const resetState = fighterVsGoblinBattle();
    const resolvedState = fighterVsGoblinBattle();
    const recorder = createBattleInterruptResolutionRecorder({
      initialState,
      noInvalidReason: "none",
    });

    expect(recorder.snapshot()).toMatchObject({
      state: initialState,
      holes: [],
      lastResult: "init",
      lastInvalidReason: "none",
    });

    recorder.record(resolvedResult(resolvedState));
    expect(recorder.snapshot()).toMatchObject({
      state: resolvedState,
      holes: [],
      lastResult: "resolved",
      lastInvalidReason: "none",
    });

    recorder.reset(resetState);
    expect(recorder.snapshot()).toMatchObject({
      state: resetState,
      holes: [],
      lastResult: "init",
      lastInvalidReason: "none",
    });
  });

  it("owns shared pick schemas and run conventions", async () => {
    await expect(standardValidate(mbtPickSchemas.int, 9n)).resolves.toBe(9);
    await expect(standardValidate(mbtPickSchemas.bool, true)).resolves.toBe(
      true,
    );
    await expect(
      standardValidate(mbtPickSchemas.stringLiteral("left", "right"), "right"),
    ).resolves.toBe("right");

    withEnv("MBT_TRACES", undefined, () => {
      expect(mbtTraceCount()).toBe(1);
    });
    withEnv("MBT_TRACES", "3", () => {
      expect(mbtTraceCount()).toBe(3);
    });
    withEnv("MBT_STEPS", undefined, () => {
      expect(focusedMbtMaxSteps(4)).toBe(4);
    });
    withEnv("MBT_STEPS", "99", () => {
      expect(focusedMbtMaxSteps(4)).toBe(4);
    });
    withEnv("MBT_STEPS", "2", () => {
      expect(focusedMbtMaxSteps(4)).toBe(2);
    });
  });
});

function resolvedResult(state: BattleState): BattleResolutionResult {
  return { tag: "resolved", state, snapshot: snapshotBattle(state) };
}

function needsHolesResult(
  state: BattleState,
  holes: readonly [BattleOrdinaryHole, ...BattleOrdinaryHole[]],
): BattleResolutionResult {
  return {
    tag: "needsHoles",
    state,
    frontier: {
      kind: "holes",
      replaySubject: {
        tag: "runtimeCommand",
        actorId: combatantId("combatant:mbt-driver-kit-test"),
        command: "endTurn",
      },
      holes,
      pendingProcedure: { kind: "subjectResolution" },
    },
    snapshot: snapshotBattle(state),
  };
}

function invalidResult(
  reason: Extract<
    BattleResolutionResult,
    { readonly tag: "invalid" }
  >["reason"],
): BattleResolutionResult {
  const state = fighterVsGoblinBattle();
  return {
    tag: "invalid",
    reason,
    message: "invalid",
    snapshot: snapshotBattle(state),
  };
}

function stringLiteral<const Values extends readonly string[]>(
  raw: unknown,
  values: Values,
): Values[number] {
  if (typeof raw === "string" && values.includes(raw)) {
    return raw;
  }
  throw new Error("Expected string literal test fixture.");
}

async function standardValidate<T>(
  schema: {
    readonly "~standard": {
      readonly validate: (
        value: unknown,
      ) =>
        | { readonly value: T }
        | { readonly issues: readonly unknown[] }
        | Promise<
            { readonly value: T } | { readonly issues: readonly unknown[] }
          >;
    };
  },
  value: unknown,
): Promise<T> {
  const result = await schema["~standard"].validate(value);
  if ("issues" in result) {
    throw new Error("Expected StandardSchema validation to succeed.");
  }
  return result.value;
}

function withEnv(
  name: string,
  value: string | undefined,
  test: () => void,
): void {
  const original = process.env[name];
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
  try {
    test();
  } finally {
    if (original === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = original;
    }
  }
}
