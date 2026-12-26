// UNIT-IDENTITY-EVIDENCE: selected-identity-replay B19-ANTIMAGIC-FIELD-IDENTITY-WITNESS antimagic_field
// UNIT-IDENTITY-REPLAY: B19-ANTIMAGIC-FIELD-IDENTITY-WITNESS antimagic_field doSuppressOrdinarySpell doSuppressArtifactSpell doBreakAntimagicConcentration

import { describe, expect, it } from "vitest";

import {
  type AntimagicFieldOngoingSuppressionState,
  driverSchema,
  createAntimagicFieldOngoingSuppressionDriver,
  initialRuntimeState,
  suppressOngoingSpell,
  breakAntimagicConcentration,
  antimagicProjection,
} from "./antimagic-field-ongoing-suppression.test-support.ts";

type AntimagicFieldOngoingSuppressionReplayAction = Exclude<
  keyof typeof driverSchema,
  "init"
>;
type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly AntimagicFieldOngoingSuppressionReplayAction[];
  readonly expected: AntimagicFieldOngoingSuppressionState;
};
type SelectedUnitIdentityReplay = {
  readonly taskId: "B19-ANTIMAGIC-FIELD-IDENTITY-WITNESS";
  readonly unitId: "antimagic_field";
  readonly actions: readonly AntimagicFieldOngoingSuppressionReplayAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const selectedUnitIdentityReplays = [
  {
    taskId: "B19-ANTIMAGIC-FIELD-IDENTITY-WITNESS",
    unitId: "antimagic_field",
    actions: [
      "doSuppressOrdinarySpell",
      "doSuppressArtifactSpell",
      "doBreakAntimagicConcentration",
    ],
    sequences: [
      {
        name: "selected-antimagic-field-suppresses-ordinary-ongoing-spell",
        actions: ["doSuppressOrdinarySpell"],
        expected: {
          actionAvailable: false,
          spellAvailable: false,
          ongoingSpellEffectActive: true,
          suppressionActive: true,
          suppressedEffectRefCount: 1,
          ongoingSpellSuppressed: true,
          antimagicCasterConcentrating: true,
          lastResult: "suppressedOrdinarySpell",
        },
      },
      {
        name: "selected-antimagic-field-excludes-artifact-ongoing-spell",
        actions: ["doSuppressArtifactSpell"],
        expected: {
          actionAvailable: false,
          spellAvailable: false,
          ongoingSpellEffectActive: true,
          suppressionActive: true,
          suppressedEffectRefCount: 0,
          ongoingSpellSuppressed: false,
          antimagicCasterConcentrating: true,
          lastResult: "suppressedArtifactSpell",
        },
      },
      {
        name: "selected-antimagic-field-concentration-end-restores-ordinary-ongoing-spell",
        actions: ["doSuppressOrdinarySpell", "doBreakAntimagicConcentration"],
        expected: {
          actionAvailable: false,
          spellAvailable: false,
          ongoingSpellEffectActive: true,
          suppressionActive: false,
          suppressedEffectRefCount: 0,
          ongoingSpellSuppressed: false,
          antimagicCasterConcentrating: false,
          lastResult: "restored",
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

describe("Antimagic Field ongoing suppression", () => {
  it("replays selected Unit identities deterministically", async () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions =
        new Set<AntimagicFieldOngoingSuppressionReplayAction>();

      for (const sequence of replay.sequences) {
        const driver = createAntimagicFieldOngoingSuppressionDriver()();

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          const action = driver.actions[actionName];
          if (action === undefined) {
            throw new Error(
              `Missing Antimagic Field selected identity driver action ${actionName}.`,
            );
          }
          await action.handler({});
        }

        const runtime = driver.getState?.();
        if (runtime === undefined) {
          throw new Error(
            "Antimagic Field selected identity driver must expose getState.",
          );
        }
        expect(runtime, `${replay.unitId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });

  it("records ordinary ongoing spell effects as suppressed without deleting them", () => {
    const suppressed = suppressOngoingSpell(
      initialRuntimeState(),
      "ordinarySpell",
    );

    expect(antimagicProjection(suppressed)).toMatchObject({
      ongoingSpellEffectActive: true,
      suppressionActive: true,
      suppressedEffectRefCount: 1,
      ongoingSpellSuppressed: true,
      antimagicCasterConcentrating: true,
      lastResult: "suppressedOrdinarySpell",
    });
  });

  it("does not record artifact-sourced ongoing spell effects as suppressed", () => {
    const suppressed = suppressOngoingSpell(initialRuntimeState(), "artifact");

    expect(antimagicProjection(suppressed)).toMatchObject({
      ongoingSpellEffectActive: true,
      suppressionActive: true,
      suppressedEffectRefCount: 0,
      ongoingSpellSuppressed: false,
      antimagicCasterConcentrating: true,
      lastResult: "suppressedArtifactSpell",
    });
  });

  it("restores ongoing spell effects when Antimagic Field concentration ends", () => {
    const suppressed = suppressOngoingSpell(
      initialRuntimeState(),
      "ordinarySpell",
    );
    const restored = breakAntimagicConcentration(suppressed);

    expect(antimagicProjection(restored)).toMatchObject({
      ongoingSpellEffectActive: true,
      suppressionActive: false,
      suppressedEffectRefCount: 0,
      ongoingSpellSuppressed: false,
      antimagicCasterConcentrating: false,
      lastResult: "restored",
    });
  });
});
