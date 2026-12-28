// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_TYPE_PROTECTION_AND_CONDITION_PREVENTION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.creature-type-protection-and-charm
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1H-PROTECTION-EVIL-GOOD protection_from_evil_and_good
// UNIT-IDENTITY-REPLAY: L1H-PROTECTION-EVIL-GOOD protection_from_evil_and_good doResolveProtectionFromEvilAndGoodKnownWillingTargetProtection doProjectProtectionFromEvilAndGoodScopedAttackDisadvantage doPreventProtectionFromEvilAndGoodScopedCharmAndPossession doResolveProtectionFromEvilAndGoodRelevantCharmSaveAdvantage
import type { BattleState } from "./index.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  expendedSlotsForSpellLevel,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  BattleCheckpointFrontierEnvelopeSchema,
  BattleSnapshotSchema,
  snapshotBattle,
  type BattleFill,
} from "./index.ts";
import { battleStateWithLowLevelSourceOwnedEffectOccurrenceForTest } from "./low-level-effect-occurrence.test-support.ts";
import {
  casterId,
  protectedTargetId,
  feySourceId,
  protectionRelevantCharmSaveSubject,
  resolveProtectionFromEvilAndGood,
  resolveProtectionFromEvilAndGoodRelevantCharmSave,
  protectionFromEvilAndGoodProtectedTargetTurn,
  savingThrowOutcomeFill,
  requireResultHole,
  protectionRelevantCharmEffect,
  stateWithProtectionRelevantCharmOccurrences,
  projectProtectionFromEvilAndGoodAttackRollModes,
  projectProtectionFromEvilAndGoodCharmBoundary,
  protectionFromEvilAndGoodBattle,
  protectionFromEvilAndGoodSpellAct,
  spellTargetChoiceFill,
  requireHole,
} from "./creature-type-protection-and-charm-selected-identity.test-support.ts";

const selectedUnitIdentityReplays = [
  {
    taskId: "L1H-PROTECTION-EVIL-GOOD",
    unitId: "protection_from_evil_and_good",
    actions: [
      "doResolveProtectionFromEvilAndGoodKnownWillingTargetProtection",
      "doProjectProtectionFromEvilAndGoodScopedAttackDisadvantage",
      "doPreventProtectionFromEvilAndGoodScopedCharmAndPossession",
      "doResolveProtectionFromEvilAndGoodRelevantCharmSaveAdvantage",
    ],
    sequences: [
      {
        name: "known-willing-target-creates-concentration-protection",
        actions: [
          "doResolveProtectionFromEvilAndGoodKnownWillingTargetProtection",
        ],
        expected: {
          knownWillingProtectionTargetAdmitted: true,
          plainProtectionTargetRejected: true,
          protectionEffectPresent: true,
          actionAvailable: false,
          firstLevelSlotsExpended: 1,
        },
      },
      {
        name: "scoped-creature-type-attacker-rolls-with-disadvantage",
        actions: ["doProjectProtectionFromEvilAndGoodScopedAttackDisadvantage"],
        expected: {
          knownWillingProtectionTargetAdmitted: true,
          plainProtectionTargetRejected: true,
          protectionEffectPresent: true,
          scopedAttackRollDisadvantage: true,
          unscopedAttackRollNormal: true,
          actionAvailable: false,
          firstLevelSlotsExpended: 1,
        },
      },
      {
        name: "scoped-creature-type-charm-and-possession-are-prevented",
        actions: ["doPreventProtectionFromEvilAndGoodScopedCharmAndPossession"],
        expected: {
          knownWillingProtectionTargetAdmitted: true,
          plainProtectionTargetRejected: true,
          protectionEffectPresent: true,
          scopedCharmPrevented: true,
          unscopedCharmApplied: true,
          scopedPossessionPrevented: true,
          unscopedPossessionUnprevented: true,
          actionAvailable: false,
          firstLevelSlotsExpended: 1,
        },
      },
      {
        name: "already-applied-scoped-charm-save-has-advantage",
        actions: [
          "doResolveProtectionFromEvilAndGoodRelevantCharmSaveAdvantage",
        ],
        expected: {
          knownWillingProtectionTargetAdmitted: true,
          plainProtectionTargetRejected: true,
          protectionEffectPresent: true,
          relevantCharmSaveHasAdvantage: true,
          relevantCharmSaveCleared: true,
          relevantCharmSiblingPreserved: true,
          actionAvailable: false,
          firstLevelSlotsExpended: 1,
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<{
  readonly taskId: "L1H-PROTECTION-EVIL-GOOD";
  readonly unitId: "protection_from_evil_and_good";
  readonly actions: readonly `do${string}`[];
  readonly sequences: readonly {
    readonly name: string;
    readonly actions: readonly `do${string}`[];
    readonly expected: Readonly<Record<string, boolean | number>>;
  }[];
}>;

type ProtectionAction =
  (typeof selectedUnitIdentityReplays)[number]["actions"][number];

const protectionResolutions = {
  doResolveProtectionFromEvilAndGoodKnownWillingTargetProtection:
    resolveProtectionFromEvilAndGood,
  doProjectProtectionFromEvilAndGoodScopedAttackDisadvantage:
    projectProtectionFromEvilAndGoodAttackRollModes,
  doPreventProtectionFromEvilAndGoodScopedCharmAndPossession:
    projectProtectionFromEvilAndGoodCharmBoundary,
  doResolveProtectionFromEvilAndGoodRelevantCharmSaveAdvantage:
    resolveProtectionFromEvilAndGoodRelevantCharmSave,
} as const satisfies Record<ProtectionAction, unknown>;

// Only what the action's resolutions answer, and what the battle itself holds.
function protectionBattleFacts(state: BattleState) {
  return {
    actionAvailable: snapshotBattle(state).turn.actionResources.some(
      (resource) => resource.source === "turn",
    ),
    firstLevelSlotsExpended: expendedSlotsForSpellLevel(state, casterId, 1),
  };
}

function protectionRow(actionName: ProtectionAction): ProtectionRow {
  const { state, evidence } = protectionResolutions[actionName]();
  return { ...evidence, ...protectionBattleFacts(state) };
}

type ProtectionRow = Readonly<Record<string, boolean | number>>;

const startingBattle: ProtectionRow = protectionBattleFacts(
  protectionFromEvilAndGoodBattle(),
);

defineSelectedIdentityReplayWitness({
  describeLabel: "Protection from Evil and Good selected identity replay",
  taskId: "L1H-PROTECTION-EVIL-GOOD",
  initialProjection: startingBattle,
  expectedInitialProjection: {
    actionAvailable: true,
    firstLevelSlotsExpended: 0,
  },
  units: selectedUnitIdentityReplays.map((replay) => ({
    unitId: replay.unitId,
    procedures: replay.sequences.map((sequence) => ({
      actionName: sequence.actions[0],
      projectionAfter: sequence.expected,
      discover: () => protectionRow(sequence.actions[0]),
    })),
  })),
});

describe("Protection relevant-effect selected occurrence identity", () => {
  it("clears the selected charm occurrence and preserves its same-shape sibling", () => {
    const resolved = resolveProtectionFromEvilAndGoodRelevantCharmSave();
    expect(resolved.evidence).toMatchObject({
      relevantCharmSaveHasAdvantage: true,
      relevantCharmSaveCleared: true,
      relevantCharmSiblingPreserved: true,
    });
  });

  it("rejects duplicate selected and cross-wired save fills in either order", () => {
    const protectedState = resolveProtectionFromEvilAndGood();
    const fixture = stateWithProtectionRelevantCharmOccurrences(
      protectionFromEvilAndGoodProtectedTargetTurn(protectedState.state),
    );
    const selectedSubject = protectionRelevantCharmSaveSubject(
      fixture.selectedEffect,
    );
    const siblingSubject = protectionRelevantCharmSaveSubject(
      fixture.siblingEffect,
    );
    const selectedHole = requireResultHole(
      resolveBattleSubject({
        state: fixture.state,
        subject: selectedSubject,
        fills: [],
      }),
      "savingThrowOutcome",
    );
    if (!("protectionRelevantEffectSave" in selectedHole)) {
      throw new Error("Expected Protection relevant-effect save hole.");
    }
    expect(selectedHole.protectionRelevantEffectSave.effectRef).toBe(
      selectedSubject.effectRef,
    );
    const siblingHole = requireResultHole(
      resolveBattleSubject({
        state: fixture.state,
        subject: siblingSubject,
        fills: [],
      }),
      "savingThrowOutcome",
    );
    const selectedFill = savingThrowOutcomeFill(selectedHole, [
      {
        targetId: protectedTargetId,
        succeeded: true,
        withoutRoll: true as const,
      },
    ]);
    const siblingFill = savingThrowOutcomeFill(siblingHole, [
      {
        targetId: protectedTargetId,
        succeeded: true,
        withoutRoll: true as const,
      },
    ]);
    const unsupportedFill = {
      kind: "targetChoice",
      holeId: selectedHole.holeId,
      value: protectedTargetId,
    } as const satisfies BattleFill;

    for (const fills of [
      [selectedFill, siblingFill],
      [siblingFill, selectedFill],
      [selectedFill, selectedFill],
      [selectedFill, unsupportedFill],
      [unsupportedFill, selectedFill],
    ]) {
      const rejected = resolveBattleSubject({
        state: fixture.state,
        subject: selectedSubject,
        fills,
      });
      expect(rejected).toMatchObject({
        tag: "invalid",
        reason: "invalidFill",
        message:
          "Protection relevant-effect save fill does not match the selected effect occurrence.",
      });
      const snapshottedTarget = rejected.snapshot.combatants.find(
        (combatant) => combatant.combatantId === protectedTargetId,
      );
      expect(
        snapshottedTarget?.activeEffectOccurrences.some(
          (effect) => effect.effectRef === fixture.selectedEffect.effectRef,
        ),
      ).toBe(true);
      expect(
        snapshottedTarget?.activeEffectOccurrences.some(
          (effect) => effect.effectRef === fixture.siblingEffect.effectRef,
        ),
      ).toBe(true);
    }
  });

  it("rejects forged protection-save hole occurrence identity, kind, and ownership", () => {
    const protectedState = resolveProtectionFromEvilAndGood();
    const fixture = stateWithProtectionRelevantCharmOccurrences(
      protectionFromEvilAndGoodProtectedTargetTurn(protectedState.state),
    );
    const selectedSubject = protectionRelevantCharmSaveSubject(
      fixture.selectedEffect,
    );
    const selectedHole = requireResultHole(
      resolveBattleSubject({
        state: fixture.state,
        subject: selectedSubject,
        fills: [],
      }),
      "savingThrowOutcome",
    );
    if (!("protectionRelevantEffectSave" in selectedHole)) {
      throw new Error("Expected Protection relevant-effect save hole.");
    }
    const encoded = Schema.encodeSync(BattleCheckpointFrontierEnvelopeSchema)({
      checkpoint: snapshotBattle(fixture.state),
      frontier: {
        kind: "holes",
        replaySubject: selectedSubject,
        holes: [selectedHole],
        pendingProcedure: { kind: "subjectResolution" },
        continuation: { kind: "ordinaryReplay" },
      },
    });
    expect(() =>
      Schema.decodeUnknownSync(BattleCheckpointFrontierEnvelopeSchema)(encoded),
    ).not.toThrow();
    if (encoded.frontier.kind !== "holes") {
      throw new Error("Expected the focused Protection Holes frontier.");
    }
    const focusedFrontier = encoded.frontier;
    const target = encoded.checkpoint.combatants.find(
      (combatant) => combatant.combatantId === protectedTargetId,
    );
    const wrongKindEffect = target?.activeEffectOccurrences.find(
      (effect) => effect.activeEffectKind === "creatureTypeProtection",
    );
    if (wrongKindEffect === undefined) {
      throw new Error("Expected the target's protection occurrence.");
    }
    const forgedPayloads = [
      {
        effectRef: fixture.siblingEffect.effectRef,
        targetId: protectedTargetId,
      },
      { effectRef: wrongKindEffect.effectRef, targetId: protectedTargetId },
      { effectRef: fixture.selectedEffect.effectRef, targetId: feySourceId },
      {
        effectRef: fixture.selectedEffect.effectRef,
        targetId: protectedTargetId,
        relevantEffect: "possession",
      },
    ] as const;
    for (const forgedPayload of forgedPayloads) {
      const forged = {
        ...encoded,
        frontier: {
          ...focusedFrontier,
          holes: focusedFrontier.holes.map((hole) =>
            hole.kind === "savingThrowOutcome" &&
            "protectionRelevantEffectSave" in hole
              ? {
                  ...hole,
                  protectionRelevantEffectSave: {
                    ...hole.protectionRelevantEffectSave,
                    ...forgedPayload,
                  },
                }
              : hole,
          ),
        },
      };
      expect(() =>
        Schema.decodeUnknownSync(BattleCheckpointFrontierEnvelopeSchema)(
          forged,
        ),
      ).toThrow();
    }
    const forgedSubject = {
      ...encoded,
      frontier: {
        ...focusedFrontier,
        replaySubject: {
          ...focusedFrontier.replaySubject,
          relevantEffect: "possession" as const,
        },
      },
    };
    expect(() =>
      Schema.decodeUnknownSync(BattleCheckpointFrontierEnvelopeSchema)(
        forgedSubject,
      ),
    ).toThrow();
    expect(() =>
      Schema.decodeUnknownSync(BattleCheckpointFrontierEnvelopeSchema)({
        checkpoint: encoded.checkpoint,
        frontier: {
          kind: "acts",
          acts: [{ subject: focusedFrontier.replaySubject, initialHoles: [] }],
        },
      }),
    ).toThrow();
    expect(() =>
      Schema.decodeUnknownSync(BattleCheckpointFrontierEnvelopeSchema)({
        checkpoint: encoded.checkpoint,
        frontier: {
          kind: "holes",
          replaySubject: focusedFrontier.replaySubject,
          holes: [
            {
              kind: "areaWindStrength",
              holeId: "battle:protection:unrelated-wind",
              holeInstanceKey: "battle:protection:unrelated-wind",
              label: "Unrelated wind strength",
              areaId: "area:protection:unrelated",
            },
          ],
          continuation: { kind: "ordinaryReplay" },
        },
      }),
    ).toThrow();
  });

  it("round-trips the stat-block-owned low-level source binding and rejects a contradictory effect kind", () => {
    const protectedState = resolveProtectionFromEvilAndGood();
    const fixture = stateWithProtectionRelevantCharmOccurrences(
      protectionFromEvilAndGoodProtectedTargetTurn(protectedState.state),
    );
    const encoded = Schema.encodeSync(BattleSnapshotSchema)(
      snapshotBattle(fixture.state),
    );
    expect(() =>
      Schema.decodeUnknownSync(BattleSnapshotSchema)(encoded),
    ).not.toThrow();
    const fey = encoded.combatants.find(
      (combatant) => combatant.combatantId === feySourceId,
    );
    if (fey?.origin.kind !== "statBlock") {
      throw new Error(
        "Expected the low-level source to retain Stat Block origin.",
      );
    }
    const contradictory = {
      ...encoded,
      combatants: encoded.combatants.map((combatant) =>
        combatant.combatantId !== feySourceId ||
        combatant.origin.kind !== "statBlock"
          ? combatant
          : {
              ...combatant,
              origin: {
                ...combatant.origin,
                execution: {
                  ...combatant.origin.execution,
                  procedureBindings:
                    combatant.origin.execution.procedureBindings.map(
                      (binding) =>
                        binding.procedure.kind !== "effectOccurrenceSource"
                          ? binding
                          : {
                              ...binding,
                              procedure: {
                                ...binding.procedure,
                                effectKind: "spellTurnEndDamage" as const,
                              },
                            },
                    ),
                },
              },
            },
      ),
    };
    expect(() =>
      Schema.decodeUnknownSync(BattleSnapshotSchema)(contradictory),
    ).toThrow();
  });

  it("rejects cross-owner duplicate source bindings while preserving one expired historical binding", () => {
    const protectedState = resolveProtectionFromEvilAndGood();
    const fixture = stateWithProtectionRelevantCharmOccurrences(
      protectionFromEvilAndGoodProtectedTargetTurn(protectedState.state),
    );
    const characterSource =
      battleStateWithLowLevelSourceOwnedEffectOccurrenceForTest({
        state: fixture.state,
        sourceCombatantId: casterId,
        ownerId: protectedTargetId,
        effect: protectionRelevantCharmEffect(),
      });
    const encoded = Schema.encodeSync(BattleSnapshotSchema)(
      snapshotBattle(characterSource.state),
    );
    expect(() =>
      Schema.decodeUnknownSync(BattleSnapshotSchema)(encoded),
    ).not.toThrow();

    const expiredHistorical = {
      ...encoded,
      combatants: encoded.combatants.map((combatant) => ({
        ...combatant,
        activeEffectOccurrences: combatant.activeEffectOccurrences.filter(
          (effect) => effect.effectRef !== characterSource.effectRef,
        ),
      })),
    };
    expect(() =>
      Schema.decodeUnknownSync(BattleSnapshotSchema)(expiredHistorical),
    ).not.toThrow();

    const crossOwnerDuplicate = {
      ...encoded,
      combatants: encoded.combatants.map((combatant) =>
        combatant.combatantId !== casterId ||
        combatant.origin.kind !== "character"
          ? combatant
          : {
              ...combatant,
              origin: {
                ...combatant.origin,
                execution: {
                  ...combatant.origin.execution,
                  procedureBindings:
                    combatant.origin.execution.procedureBindings.map(
                      (binding) =>
                        binding.procedure.kind !== "effectOccurrenceSource" ||
                        binding.procedure.effectRef !==
                          characterSource.effectRef
                          ? binding
                          : {
                              ...binding,
                              procedure: {
                                ...binding.procedure,
                                effectRef: fixture.selectedEffect.effectRef,
                              },
                            },
                    ),
                },
              },
            },
      ),
    };
    expect(() =>
      Schema.decodeUnknownSync(BattleSnapshotSchema)(crossOwnerDuplicate),
    ).toThrow();
  });
});

describe("Protection from Evil and Good target admission", () => {
  it("says why it refuses a target that is not known to be willing", () => {
    const state = protectionFromEvilAndGoodBattle();
    const act = protectionFromEvilAndGoodSpellAct(state);

    expect(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [
          spellTargetChoiceFill(
            requireHole(act.initialHoles, "targetChoice"),
            act.subject.procedureRef,
            casterId,
            protectedTargetId,
          ),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Spell target must be willing: its answer needs a spellTargetKnownWilling fact.",
    });
  });
});
