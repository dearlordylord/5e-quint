import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { expect } from "vitest";
import { characterBattleFeatureInitForTest } from "./battle-runtime.test-support.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.magic-action-healing-pool
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3PUTB-04 cleric_preserve_life
// UNIT-IDENTITY-REPLAY: L3PUTB-04 cleric_preserve_life doDistributeHealing doSelfHealing doRejectNonBloodied doRejectOverPool doRejectOverCap doRejectMissingRange doRejectMissingResource doRejectMissingMagicAction
import { Hp } from "@dnd/shared/types";
import { Result } from "effect";

import {
  type BattleFill,
  type BattleHitPointHealingPoolDistributionHole,
  type BattleResolutionResult,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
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
import {
  battleId,
  battleMagicActionHealingPoolSupportForUnit,
  battleUnitRefWithSupportProfiles,
  classLevel,
  combatantId,
  discoverBattleActCandidates,
  resolveBattleSubject,
  startBattle,
} from "./unit-profile-admission.test-support.ts";

type PreserveLifeLastResult =
  | "init"
  | "distributed"
  | "self"
  | "rejectNonBloodied"
  | "rejectOverPool"
  | "rejectOverCap"
  | "rejectMissingRange"
  | "rejectMissingResource"
  | "rejectMissingMagicAction";
type PreserveLifeProjection = {
  readonly casterHp: number;
  readonly targetHp: number;
  readonly secondTargetHp: number;
  readonly channelDivinityUsesRemaining: number;
  readonly actionResourcesRemaining: number;
  readonly lastResult: PreserveLifeLastResult;
};

const preserveLifeUnit = unitLibrary.requireUnit(clericPreserveLifeUnitId);
const channelDivinityUnit = unitLibrary.requireUnit(
  clericChannelDivinityUnitId,
);
const preserveLifeUnitRef = requirePreserveLifeUnitRef();
const secondTargetId = combatantId("preserve-life-selected-second-target");

defineSelectedIdentityReplayWitness({
  describeLabel: "Preserve Life selected identity replay",
  taskId: "L3PUTB-04",
  initialProjection: projectBattleState(preserveLifeBattle(), "init"),
  expectedInitialProjection: {
    casterHp: 20,
    targetHp: 2,
    secondTargetHp: 3,
    channelDivinityUsesRemaining: 2,
    actionResourcesRemaining: 1,
    lastResult: "init",
  },
  units: [
    {
      unitId: clericPreserveLifeUnitId,
      procedures: [
        {
          projectionAfter: {
            casterHp: 20,
            targetHp: 10,
            secondTargetHp: 10,
            channelDivinityUsesRemaining: 1,
            actionResourcesRemaining: 0,
            lastResult: "distributed",
          },
          actionName: "doDistributeHealing",
          discover: () =>
            projectBattleState(
              recordResolvedState(
                resolvePreserveLife(preserveLifeBattle(), [
                  { targetId: spellTargetId, hitPoints: 8 },
                  { targetId: secondTargetId, hitPoints: 7 },
                ]),
              ),
              "distributed",
            ),
        },
        {
          projectionAfter: {
            casterHp: 10,
            targetHp: 12,
            secondTargetHp: 3,
            channelDivinityUsesRemaining: 1,
            actionResourcesRemaining: 0,
            lastResult: "self",
          },
          actionName: "doSelfHealing",
          discover: () =>
            projectBattleState(
              recordResolvedState(
                resolvePreserveLife(
                  preserveLifeBattle({ casterHp: 4, targetHp: 12 }),
                  [{ targetId: spellCasterId, hitPoints: 6 }],
                ),
              ),
              "self",
            ),
        },
        {
          projectionAfter: {
            casterHp: 20,
            targetHp: 11,
            secondTargetHp: 3,
            channelDivinityUsesRemaining: 2,
            actionResourcesRemaining: 1,
            lastResult: "rejectNonBloodied",
          },
          actionName: "doRejectNonBloodied",
          discover: () => {
            const state = preserveLifeBattle({ targetHp: 11 });
            expectRefusal(
              resolvePreserveLife(state, [
                { targetId: spellTargetId, hitPoints: 1 },
              ]),
              "Magic Action healing target must be Bloodied.",
            );
            return projectBattleState(state, "rejectNonBloodied");
          },
        },
        {
          projectionAfter: {
            casterHp: 20,
            targetHp: 0,
            secondTargetHp: 0,
            channelDivinityUsesRemaining: 2,
            actionResourcesRemaining: 1,
            lastResult: "rejectOverPool",
          },
          actionName: "doRejectOverPool",
          discover: () => {
            const state = preserveLifeBattle({
              targetHp: 0,
              secondTargetHp: 0,
            });
            expectRefusal(
              resolvePreserveLife(state, [
                { targetId: spellTargetId, hitPoints: 8 },
                { targetId: secondTargetId, hitPoints: 8 },
              ]),
              "Magic Action healing allocations exceed the healing pool.",
            );
            return projectBattleState(state, "rejectOverPool");
          },
        },
        {
          projectionAfter: {
            casterHp: 20,
            targetHp: 2,
            secondTargetHp: 3,
            channelDivinityUsesRemaining: 2,
            actionResourcesRemaining: 1,
            lastResult: "rejectOverCap",
          },
          actionName: "doRejectOverCap",
          discover: () => {
            const state = preserveLifeBattle();
            expectRefusal(
              resolvePreserveLife(state, [
                { targetId: spellTargetId, hitPoints: 9 },
              ]),
              "above half its Hit Point Maximum (10 HP)",
            );
            return projectBattleState(state, "rejectOverCap");
          },
        },
        {
          projectionAfter: {
            casterHp: 20,
            targetHp: 2,
            secondTargetHp: 3,
            channelDivinityUsesRemaining: 2,
            actionResourcesRemaining: 1,
            lastResult: "rejectMissingRange",
          },
          actionName: "doRejectMissingRange",
          discover: () => {
            const state = preserveLifeBattle();
            const act = preserveLifeAct(state);
            const hole = requireHole(
              act.initialHoles,
              "hitPointHealingDistribution",
            );
            expectRefusal(
              resolveBattleSubject({
                state,
                subject: act.subject,
                fills: [
                  {
                    ...preserveLifeDistributionFill(hole, [
                      { targetId: spellTargetId, hitPoints: 8 },
                    ]),
                    spatialFacts: [],
                  },
                ],
              }),
              "Magic Action healing target must be within range.",
            );
            return projectBattleState(state, "rejectMissingRange");
          },
        },
        {
          projectionAfter: {
            casterHp: 20,
            targetHp: 2,
            secondTargetHp: 3,
            channelDivinityUsesRemaining: 0,
            actionResourcesRemaining: 1,
            lastResult: "rejectMissingResource",
          },
          actionName: "doRejectMissingResource",
          discover: () => {
            const state = preserveLifeBattle({
              channelDivinityUsesRemaining: 0,
            });
            expect(discoverBattleActCandidates(state)).not.toContainEqual(
              expect.objectContaining({
                subject: preserveLifeAct(preserveLifeBattle()).subject,
              }),
            );
            expect(
              resolveBattleSubject({
                state,
                subject: preserveLifeAct(preserveLifeBattle()).subject,
                fills: [],
              }),
            ).toMatchObject({
              tag: "invalid",
              reason: "staleSubject",
              message: "Magic Action healing has no resource uses remaining.",
            });
            return projectBattleState(state, "rejectMissingResource");
          },
        },
        {
          projectionAfter: {
            casterHp: 20,
            targetHp: 2,
            secondTargetHp: 3,
            channelDivinityUsesRemaining: 2,
            actionResourcesRemaining: 0,
            lastResult: "rejectMissingMagicAction",
          },
          actionName: "doRejectMissingMagicAction",
          discover: () => {
            const base = preserveLifeBattle();
            const act = preserveLifeAct(base);
            const hole = requireHole(
              act.initialHoles,
              "hitPointHealingDistribution",
            );
            const state = {
              ...base,
              currentTurnResources: {
                ...base.currentTurnResources,
                actionResources: [],
              },
            };
            expect(discoverBattleActCandidates(state)).not.toContainEqual(
              expect.objectContaining({ subject: act.subject }),
            );
            expect(
              resolveBattleSubject({
                state,
                subject: act.subject,
                fills: [
                  preserveLifeDistributionFill(hole, [
                    { targetId: spellTargetId, hitPoints: 8 },
                  ]),
                ],
              }),
            ).toMatchObject({
              tag: "invalid",
              reason: "staleSubject",
              message: "Magic Action healing is no longer available.",
            });
            return projectBattleState(state, "rejectMissingMagicAction");
          },
        },
      ],
    },
  ],
});

function projectBattleState(
  state: BattleState,
  lastResult: PreserveLifeLastResult,
): PreserveLifeProjection {
  return {
    casterHp: currentHp(state, spellCasterId),
    targetHp: currentHp(state, spellTargetId),
    secondTargetHp: currentHp(state, secondTargetId),
    channelDivinityUsesRemaining: channelDivinityUsesRemaining(state),
    actionResourcesRemaining: state.currentTurnResources.actionResources.length,
    lastResult,
  };
}

function preserveLifeBattle(
  input: {
    readonly casterHp?: number;
    readonly targetHp?: number;
    readonly secondTargetHp?: number;
    readonly channelDivinityUsesRemaining?: number;
  } = {},
): BattleState {
  const result = startBattle({
    battleId: battleId("preserve-life-selected-identity"),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Life Cleric",
        initiative: 20,
        classLevels: [{ className: "cleric", level: classLevel(3) }],
        currentHp: input.casterHp ?? 20,
        maxHp: 20,
        characterUnitRefs: [preserveLifeUnitRef],
        unitFeatures: [
          characterBattleFeatureInitForTest(preserveLifeUnit, [
            { className: "cleric", level: classLevel(3) },
          ]),
        ],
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
        maxHp: 20,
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
  return result.success.state;
}

function preserveLifeAct(
  state: BattleState,
): ReturnType<typeof discoverBattleActCandidates>[number] {
  const act = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "unitFeature" &&
      candidate.subject.actorId === spellCasterId,
  );
  if (act === undefined) {
    throw new Error("Expected Preserve Life act.");
  }
  return act;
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
    fills: [preserveLifeDistributionFill(hole, allocations)],
  });
}

function preserveLifeDistributionFill(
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
        ...hole.targetSpatialFactRequest,
        targetId: allocation.targetId,
      })),
  };
}

function recordResolvedState(result: BattleResolutionResult): BattleState {
  if (result.tag !== "resolved") {
    throw new Error(`Expected Preserve Life to resolve: ${result.tag}`);
  }
  return result.state;
}

function expectRefusal(result: BattleResolutionResult, message: string): void {
  expect(result).toMatchObject({
    tag: "invalid",
    reason: "invalidFill",
    message: expect.stringContaining(message),
  });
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
  const resource = actor.origin.resources.find(
    (candidate) => "usesRemaining" in candidate,
  );
  if (resource === undefined || !("usesRemaining" in resource)) {
    throw new Error("Expected Cleric Channel Divinity use-count resource.");
  }
  return Number(resource.usesRemaining);
}

function requirePreserveLifeUnitRef() {
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: parseSharedUnitId(clericPreserveLifeUnitId) },
    unit: preserveLifeUnit,
    classLevels: [{ className: "cleric", level: classLevel(3) }],
  });
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  const support = battleMagicActionHealingPoolSupportForUnit(preserveLifeUnit);
  if (support === null || support === "unsupported") {
    throw new Error("Expected Preserve Life healing-pool support.");
  }
  if (
    !unitRef.success.supportProfiles.some(
      (profile) =>
        typeof profile !== "string" &&
        profile.kind === support.kind &&
        profile.healingPool.rangeFeet === support.healingPool.rangeFeet,
    )
  ) {
    throw new Error("Expected Preserve Life Unit ref support profile.");
  }
  return unitRef.success;
}
