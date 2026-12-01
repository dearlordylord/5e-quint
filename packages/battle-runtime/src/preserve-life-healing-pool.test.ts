import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.magic-action-healing-pool
import { describe, expect, test } from "vitest";

import { Hp, movementFeet } from "@dnd/shared/types";
import { Result } from "effect";

import {
  snapshotBattle,
  type BattleFill,
  type BattleHitPointHealingPoolDistributionHole,
  type BattleResolutionResult,
  type BattleState,
  type CharacterBattleClassLevelInits,
  type CombatantId,
} from "./index.ts";
import { resolveBattleRuntimeSubject } from "./battle-session-execution.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  clericChannelDivinityUnitId,
  clericPreserveLifeUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  characterCreature,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { characterBattleFeatureInitForTest } from "./battle-runtime.test-support.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import {
  battleMagicActionHealingPoolSupportForUnit,
  battleId,
  battleUnitRefWithSupportProfiles,
  classLevel,
  combatantId,
  discoverBattleActCandidates,
  resolveBattleSubject,
  startBattle,
} from "./unit-profile-admission.test-support.ts";

const preserveLifeUnit = unitLibrary.requireUnit(clericPreserveLifeUnitId);
const channelDivinityUnit = unitLibrary.requireUnit(
  clericChannelDivinityUnitId,
);
const secondTargetId = combatantId("preserve-life-second-target");

describe("Preserve Life Magic Action healing pool", () => {
  test("discovers Preserve Life from the admitted support profile", () => {
    const state = preserveLifeBattle();
    const act = preserveLifeAct(state);

    expect(act.subject).toMatchObject({
      tag: "unitFeature",
      actorId: spellCasterId,
      procedureRef: preserveLifeProcedureRef(state),
    });
    expect(
      requireHole(act.initialHoles, "hitPointHealingDistribution"),
    ).toMatchObject({
      healingPool: {
        sourceCombatantId: spellCasterId,
        sourceProcedureRef: preserveLifeProcedureRef(state),
        poolHitPoints: Hp(15),
        rangeFeet: movementFeet(30),
        perTargetCap: "halfHitPointMaximum",
      },
    });
  });

  test("spends Channel Divinity and distributes healing up to half Hit Point Maximum", () => {
    const state = preserveLifeBattle();
    const act = preserveLifeAct(state);
    const hole = requireHole(act.initialHoles, "hitPointHealingDistribution");
    const resolved = recordResolvedState(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [
          preserveLifeDistributionFill(state, hole, [
            { targetId: spellTargetId, hitPoints: 8 },
            { targetId: secondTargetId, hitPoints: 7 },
          ]),
        ],
      }),
    );

    expect(currentHp(resolved, spellTargetId)).toBe(10);
    expect(currentHp(resolved, secondTargetId)).toBe(10);
    expect(channelDivinityUsesRemaining(resolved)).toBe(1);
    expect(resolved.currentTurnResources.actionResources).toHaveLength(0);
  });

  test("accepts self when the Cleric is Bloodied without requiring a range fact", () => {
    const state = preserveLifeBattle({ casterHp: 4, targetHp: 12 });
    const act = preserveLifeAct(state);
    const hole = requireHole(act.initialHoles, "hitPointHealingDistribution");
    const resolved = recordResolvedState(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [
          preserveLifeDistributionFill(state, hole, [
            { targetId: spellCasterId, hitPoints: 6 },
          ]),
        ],
      }),
    );

    expect(currentHp(resolved, spellCasterId)).toBe(10);
    expect(channelDivinityUsesRemaining(resolved)).toBe(1);
  });

  test("returns a distribution hole when no fill is supplied", () => {
    const state = preserveLifeBattle();
    const act = preserveLifeAct(state);
    const result = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [],
    });

    expect(result.tag).toBe("needsHoles");
    if (result.tag === "needsHoles") {
      expect(
        requireHole(
          battleResolutionHolesForTest(result),
          "hitPointHealingDistribution",
        ),
      ).toBeDefined();
    }
  });

  test("rejects non-Bloodied targets", () => {
    const state = preserveLifeBattle({ targetHp: 11 });
    const result = resolvePreserveLife(state, [
      { targetId: spellTargetId, hitPoints: 1 },
    ]);

    expect(result).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: expect.stringContaining("Bloodied"),
    });
  });

  test("rejects allocations beyond the pool", () => {
    const state = preserveLifeBattle({ targetHp: 0, secondTargetHp: 0 });
    const result = resolvePreserveLife(state, [
      { targetId: spellTargetId, hitPoints: 8 },
      { targetId: secondTargetId, hitPoints: 8 },
    ]);

    expect(result).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: expect.stringContaining("pool"),
    });
  });

  test("rejects allocations beyond the half Hit Point Maximum cap", () => {
    const state = preserveLifeBattle({ targetHp: 13, targetMaxHp: 28 });
    const result = resolvePreserveLife(state, [
      { targetId: spellTargetId, hitPoints: 14 },
    ]);

    expect(result).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: `Magic Action healing cannot restore target "${spellTargetId}" above half its Hit Point Maximum (14 HP). The target has 13/28 HP; healing it by 14 HP exceeds the 1 HP it can regain before reaching that ceiling. allocations.hitPoints means HP regained, not final HP.`,
    });

    const resolved = recordResolvedState(
      resolvePreserveLife(state, [{ targetId: spellTargetId, hitPoints: 1 }]),
    );
    expect(currentHp(resolved, spellTargetId)).toBe(14);
    expect(channelDivinityUsesRemaining(resolved)).toBe(1);
  });

  test("rejects missing range facts for non-self targets", () => {
    const state = preserveLifeBattle();
    const act = preserveLifeAct(state);
    const hole = requireHole(act.initialHoles, "hitPointHealingDistribution");
    const result = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        {
          ...preserveLifeDistributionFill(state, hole, [
            { targetId: spellTargetId, hitPoints: 8 },
          ]),
          spatialFacts: [],
        },
      ],
    });

    expect(result).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: expect.stringContaining("range"),
    });
  });

  test("rejects missing Channel Divinity uses", () => {
    const state = preserveLifeBattle({ channelDivinityUsesRemaining: 0 });
    const subject = {
      tag: "unitFeature" as const,
      actorId: spellCasterId,
      procedureRef: preserveLifeProcedureRef(state),
    };
    const result = resolveBattleSubject({
      state,
      subject,
      fills: [],
    });

    expect(preserveLifeActOrUndefined(state)).toBeUndefined();
    expect(result).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: expect.stringContaining("resource"),
    });
  });

  test("rejects when the Magic Action is no longer available", () => {
    const base = preserveLifeBattle();
    const baseAct = preserveLifeAct(base);
    const hole = requireHole(
      baseAct.initialHoles,
      "hitPointHealingDistribution",
    );
    const state = {
      ...base,
      currentTurnResources: {
        ...base.currentTurnResources,
        actionResources: [],
      },
    };
    const subject = baseAct.subject;
    const resultWithoutFill = resolveBattleSubject({
      state,
      subject,
      fills: [],
    });
    const result = resolveBattleSubject({
      state,
      subject,
      fills: [
        preserveLifeDistributionFill(state, hole, [
          { targetId: spellTargetId, hitPoints: 8 },
        ]),
      ],
    });

    expect(preserveLifeActOrUndefined(state)).toBeUndefined();
    expect(resultWithoutFill).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
    });
    expect(result).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
    });
  });
});

describe("Synthetic Mending Reserve recipient commitment", () => {
  test("rejects combined overspend, commits an exact budget, and rejects replay after the Magic action is spent", () => {
    const session = syntheticMendingReserveSession();
    const { state } = session;
    const { subject } = preserveLifeAct(state);
    const initial = resolveBattleRuntimeSubject({
      session,
      subject,
      fills: [],
    });
    if (
      initial.tag !== "needsHoles" ||
      initial.envelope.frontier.kind !== "holes"
    ) {
      throw new Error("Expected an ordinary healing distribution frontier.");
    }
    expect(initial.envelope.frontier.continuation).toEqual({
      kind: "ordinaryReplay",
    });
    const hole = requireHole(
      initial.envelope.frontier.holes,
      "hitPointHealingDistribution",
    );
    expect(hole.healingPool.poolHitPoints).toBe(15);
    const overspend = preserveLifeDistributionFill(state, hole, [
      { targetId: spellCasterId, hitPoints: 8 },
      { targetId: spellTargetId, hitPoints: 8 },
    ]);
    const rejected = resolveBattleRuntimeSubject({
      session,
      subject,
      fills: [overspend],
    });
    expect(rejected).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "Magic Action healing allocations exceed the healing pool.",
    });
    if (rejected.tag !== "invalid") return;
    expect(rejected.session.state).toBe(state);
    expect(rejected.envelope).toEqual(initial.envelope);

    const fill = preserveLifeDistributionFill(state, hole, [
      { targetId: spellCasterId, hitPoints: 8 },
      { targetId: spellTargetId, hitPoints: 7 },
    ]);
    const committed = resolveBattleRuntimeSubject({
      session: rejected.session,
      subject,
      fills: [fill],
    });
    expect(committed.tag).toBe("resolved");
    if (committed.tag !== "resolved") return;
    const settled = committed.session.state;
    expect(currentHp(settled, spellCasterId)).toBe(10);
    expect(currentHp(settled, spellTargetId)).toBe(9);
    expect(settled.combatants.get(secondTargetId)).toEqual(
      state.combatants.get(secondTargetId),
    );
    expect(channelDivinityUsesRemaining(settled)).toBe(1);
    expect(settled.currentTurnResources.actionResources).toHaveLength(0);

    const replay = resolveBattleRuntimeSubject({
      session: committed.session,
      subject,
      fills: [fill],
    });
    expect(replay).toMatchObject({ tag: "invalid", reason: "staleSubject" });
    expect(replay.session.state).toBe(settled);
    const replayed = replay.session.state;
    expect(currentHp(replayed, spellCasterId)).toBe(10);
    expect(currentHp(replayed, spellTargetId)).toBe(9);
    expect(channelDivinityUsesRemaining(replayed)).toBe(1);
    expect(replayed.currentTurnResources.actionResources).toHaveLength(0);
  });

  test("revalidates live recipient headroom before applying any share or cost", () => {
    const session = syntheticMendingReserveSession();
    const { state } = session;
    const { subject, initialHoles } = preserveLifeAct(state);
    const hole = requireHole(initialHoles, "hitPointHealingDistribution");
    const fill = preserveLifeDistributionFill(state, hole, [
      { targetId: spellCasterId, hitPoints: 8 },
      { targetId: spellTargetId, hitPoints: 7 },
    ]);
    const target = state.combatants.get(spellTargetId);
    if (target === undefined || target.positiveHpUnconscious !== null) {
      throw new Error("Expected the healing target without Knockout.");
    }
    const combatants = new Map(state.combatants);
    combatants.set(spellTargetId, { ...target, hp: Hp(4) });
    const interveningState = { ...state, combatants };
    const interveningSession = battleRuntimeSessionWithState(
      session,
      interveningState,
    );

    const rejected = resolveBattleRuntimeSubject({
      session: interveningSession,
      subject,
      fills: [fill],
    });
    expect(rejected).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: expect.stringContaining("above half its Hit Point Maximum"),
    });
    if (rejected.tag !== "invalid") return;
    expect(rejected.session.state).toBe(interveningState);
    expect(rejected.envelope.checkpoint).toEqual(
      snapshotBattle(interveningState),
    );
    expect(rejected.envelope).toEqual(
      resolveBattleRuntimeSubject({
        session: interveningSession,
        subject,
        fills: [],
      }).envelope,
    );

    const committed = resolveBattleRuntimeSubject({
      session: rejected.session,
      subject,
      fills: [
        preserveLifeDistributionFill(interveningState, hole, [
          { targetId: spellCasterId, hitPoints: 8 },
          { targetId: spellTargetId, hitPoints: 6 },
        ]),
      ],
    });
    expect(committed.tag).toBe("resolved");
    if (committed.tag !== "resolved") return;
    const settled = committed.session.state;
    expect(currentHp(settled, spellCasterId)).toBe(10);
    expect(currentHp(settled, spellTargetId)).toBe(10);
    expect(channelDivinityUsesRemaining(settled)).toBe(1);
    expect(settled.currentTurnResources.actionResources).toHaveLength(0);
  });
});

function syntheticMendingReserveSession() {
  if (preserveLifeUnit.kind !== "class_feature") {
    throw new Error("Expected Preserve Life to be a Class Feature.");
  }
  const unit = decodeUnitRecordSync({
    kind: "class_feature",
    id: "synthetic_mending_reserve",
    name: "Synthetic Mending Reserve",
    className: "cleric",
    acquiredAtLevel: 3,
    provenance: { kind: "synthetic-test", section: "recipient commitment" },
    mechanics: preserveLifeUnit.mechanics,
  });
  return healingPoolSession({ casterHp: 2 }, unit);
}

function preserveLifeBattle(
  input: Parameters<typeof healingPoolSession>[0] = {},
): BattleState {
  return healingPoolSession(input, preserveLifeUnit).state;
}

function healingPoolSession(
  input: {
    readonly casterHp?: number;
    readonly targetHp?: number;
    readonly targetMaxHp?: number;
    readonly secondTargetHp?: number;
    readonly channelDivinityUsesRemaining?: number;
  },
  unit: typeof preserveLifeUnit,
) {
  const classLevels = [
    { className: "cleric", level: classLevel(3) },
  ] satisfies CharacterBattleClassLevelInits;
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: parseSharedUnitId(unit.id) },
    unit,
    classLevels,
  });
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  expect(unitRef.success.supportProfiles).toContainEqual(
    requiredMagicActionHealingPoolSupportProfile(unit),
  );
  const result = startBattle({
    battleId: battleId("preserve-life-healing-pool"),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Life Cleric",
        initiative: 20,
        classLevels,
        currentHp: input.casterHp ?? 20,
        maxHp: 20,
        characterUnitRefs: [unitRef.success],
        unitFeatures: [characterBattleFeatureInitForTest(unit, classLevels)],
        resources: [
          {
            unit: channelDivinityUnit,
            usesRemaining: input.channelDivinityUsesRemaining ?? 2,
          },
        ],
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Target",
        initiative: 10,
        currentHp: input.targetHp ?? 2,
        maxHp: input.targetMaxHp ?? 20,
      }),
      characterCreature({
        combatantId: secondTargetId,
        displayName: "Second Target",
        initiative: 9,
        currentHp: input.secondTargetHp ?? 3,
        maxHp: 20,
      }),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

function preserveLifeAct(state: BattleState) {
  const act = preserveLifeActOrUndefined(state);
  if (act === undefined || act.subject.tag !== "unitFeature") {
    throw new Error("Expected Preserve Life act.");
  }
  return act;
}

function preserveLifeActOrUndefined(state: BattleState) {
  const procedureRef = preserveLifeProcedureRef(state);
  return discoverBattleActCandidates(state).find(
    (act) =>
      act.subject.tag === "unitFeature" &&
      act.subject.actorId === spellCasterId &&
      act.subject.procedureRef === procedureRef,
  );
}

function preserveLifeDistributionFill(
  state: BattleState,
  hole: BattleHitPointHealingPoolDistributionHole,
  allocations: readonly {
    readonly targetId: CombatantId;
    readonly hitPoints: number;
  }[],
): Extract<BattleFill, { readonly kind: "hitPointHealingDistribution" }> {
  return {
    kind: "hitPointHealingDistribution",
    holeId: hole.holeId,
    value: {
      allocations: allocations.map((allocation) => ({
        targetId: allocation.targetId,
        hitPoints: Hp(allocation.hitPoints),
      })),
    },
    spatialFacts: allocations
      .filter((allocation) => allocation.targetId !== spellCasterId)
      .map((allocation) => ({
        kind: "magicActionHealingPoolTargetWithinRange" as const,
        actorId: spellCasterId,
        targetId: allocation.targetId,
        sourceProcedureRef: preserveLifeProcedureRef(state),
        rangeFeet: movementFeet(30),
      })),
  };
}

function resolvePreserveLife(
  state: BattleState,
  allocations: readonly {
    readonly targetId: CombatantId;
    readonly hitPoints: number;
  }[],
): BattleResolutionResult {
  const act = preserveLifeAct(state);
  const hole = requireHole(act.initialHoles, "hitPointHealingDistribution");
  return resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [preserveLifeDistributionFill(state, hole, allocations)],
  });
}

function recordResolvedState(result: BattleResolutionResult): BattleState {
  if (result.tag !== "resolved") {
    throw new Error(`Expected Preserve Life to resolve: ${result.tag}`);
  }
  return result.state;
}

function currentHp(state: BattleState, combatantId: CombatantId): number {
  const combatant = state.combatants.get(combatantId);
  if (combatant === undefined) {
    throw new Error(`Expected combatant ${combatantId}.`);
  }
  return Number(combatant.hp);
}

function channelDivinityUsesRemaining(state: BattleState): number {
  const actor = state.combatants.get(spellCasterId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected Cleric actor.");
  }
  const procedureRef = preserveLifeProcedureRef(state);
  for (const binding of actor.origin.execution.procedureBindings) {
    const procedure = binding.procedure;
    if (
      binding.procedureRef === procedureRef &&
      procedure.kind === "unitFeature" &&
      procedure.execution.kind === "magicActionHealingPool"
    ) {
      const resourcePoolRef =
        procedure.execution.healingPool.spends.resourcePoolRef;
      const resource = actor.origin.resources.find(
        (candidate) => candidate.resourcePoolRef === resourcePoolRef,
      );
      if (resource !== undefined && "usesRemaining" in resource) {
        return Number(resource.usesRemaining);
      }
    }
  }
  throw new Error("Expected Cleric Channel Divinity use-count resource.");
}

function preserveLifeProcedureRef(state: BattleState) {
  const actor = state.combatants.get(spellCasterId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected Cleric actor.");
  }
  for (const binding of actor.origin.execution.procedureBindings) {
    const procedure = binding.procedure;
    if (
      procedure.kind === "unitFeature" &&
      procedure.execution.kind === "magicActionHealingPool"
    ) {
      return binding.procedureRef;
    }
  }
  throw new Error("Expected Preserve Life healing-pool procedure.");
}

function requiredMagicActionHealingPoolSupportProfile(
  unit: typeof preserveLifeUnit,
) {
  const support = battleMagicActionHealingPoolSupportForUnit(unit);
  if (support === null || support === "unsupported") {
    throw new Error("Expected Preserve Life healing-pool support.");
  }
  return support;
}
