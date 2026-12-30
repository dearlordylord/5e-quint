import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { expect } from "vitest";
import {
  statBlockId,
  unitId as parseSharedUnitId,
} from "@dnd/shared/game-facts";
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.magic-action-area-save-damage-healing
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3PUTB-08-DRUID-LANDS-AID-RUNTIME druid_lands_aid
// UNIT-IDENTITY-REPLAY: L3PUTB-08-DRUID-LANDS-AID-RUNTIME druid_lands_aid doResolveAreaSaveDamageHealing doResolveAreaSaveDamageHealingLevel10 doResolveAreaSaveDamageHealingLevel14 doRejectMissingResource doRejectMissingAreaMembership doRejectDuplicateSaveFill doRejectInvalidHealingTarget doRejectInvalidDamageRoll doRejectInvalidHealingRoll
import { DieRollResult } from "@dnd/shared/types";
import { Result } from "effect";

import {
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  battleResolutionHolesForTest,
  characterBattleFeatureInitForTest,
  characterSeed,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import {
  druidLandsAidUnitId,
  spellCasterId,
  spellTargetId,
  statBlockCatalog,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  characterCreature,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  battleId,
  battleMagicActionAreaSaveDamageHealingSupportForUnit,
  battleUnitRefWithSupportProfiles,
  classLevel,
  combatantId,
  discoverBattleActCandidates,
  resolveBattleSubject,
  startBattle,
} from "./unit-profile-admission.test-support.ts";

type LandsAidLastResult =
  | "init"
  | "resolved"
  | "rejectMissingResource"
  | "rejectMissingAreaMembership"
  | "rejectDuplicateSaveFill"
  | "rejectInvalidHealingTarget"
  | "rejectInvalidDamageRoll"
  | "rejectInvalidHealingRoll";

type LandsAidProjection = {
  readonly targetHp: number;
  readonly secondTargetHp: number;
  readonly healingTargetHp: number;
  readonly wildShapeUsesRemaining: number;
  readonly actionResourcesRemaining: number;
  readonly lastResult: LandsAidLastResult;
};

const druidWildShapeUnitId = "druid_wild_shape";
const landsAidUnit = unitLibrary.requireUnit(druidLandsAidUnitId);
const wildShapeUnit = unitLibrary.requireUnit(druidWildShapeUnitId);
const secondTargetId = combatantId("lands-aid-selected-second-target");
const healingTargetId = combatantId("lands-aid-selected-healing-target");

defineSelectedIdentityReplayWitness({
  describeLabel: "Druid Land's Aid selected identity replay",
  taskId: "L3PUTB-08-DRUID-LANDS-AID-RUNTIME",
  initialProjection: projectBattleState(landsAidBattle(), "init"),
  expectedInitialProjection: {
    targetHp: 20,
    secondTargetHp: 20,
    healingTargetHp: 5,
    wildShapeUsesRemaining: 2,
    actionResourcesRemaining: 1,
    lastResult: "init",
  },
  units: [
    {
      unitId: druidLandsAidUnitId,
      procedures: [
        {
          projectionAfter: {
            targetHp: 12,
            secondTargetHp: 16,
            healingTargetHp: 12,
            wildShapeUsesRemaining: 1,
            actionResourcesRemaining: 0,
            lastResult: "resolved",
          },
          actionName: "doResolveAreaSaveDamageHealing",
          discover: () =>
            projectBattleState(
              recordResolvedState(
                resolveLandsAid(landsAidBattle(), {
                  outcomes: [
                    {
                      targetId: spellTargetId,
                      succeeded: false,
                      withoutRoll: true as const,
                    },
                    {
                      targetId: secondTargetId,
                      succeeded: true,
                      withoutRoll: true as const,
                    },
                  ],
                  areaTargetIds: [
                    spellTargetId,
                    secondTargetId,
                    healingTargetId,
                  ],
                  healingTargetId,
                  damageRolls: [4, 4],
                  healingRolls: [3, 4],
                }),
              ),
              "resolved",
            ),
        },
        {
          projectionAfter: {
            targetHp: 8,
            secondTargetHp: 14,
            healingTargetHp: 17,
            wildShapeUsesRemaining: 1,
            actionResourcesRemaining: 0,
            lastResult: "resolved",
          },
          actionName: "doResolveAreaSaveDamageHealingLevel10",
          discover: () =>
            projectBattleState(
              recordResolvedState(
                resolveLandsAid(landsAidBattle({ druidLevel: 10 }), {
                  outcomes: [
                    {
                      targetId: spellTargetId,
                      succeeded: false,
                      withoutRoll: true as const,
                    },
                    {
                      targetId: secondTargetId,
                      succeeded: true,
                      withoutRoll: true as const,
                    },
                  ],
                  areaTargetIds: [
                    spellTargetId,
                    secondTargetId,
                    healingTargetId,
                  ],
                  healingTargetId,
                  damageRolls: [4, 4, 4],
                  healingRolls: [3, 4, 5],
                }),
              ),
              "resolved",
            ),
        },
        {
          projectionAfter: {
            targetHp: 4,
            secondTargetHp: 12,
            healingTargetHp: 20,
            wildShapeUsesRemaining: 1,
            actionResourcesRemaining: 0,
            lastResult: "resolved",
          },
          actionName: "doResolveAreaSaveDamageHealingLevel14",
          discover: () =>
            projectBattleState(
              recordResolvedState(
                resolveLandsAid(landsAidBattle({ druidLevel: 14 }), {
                  outcomes: [
                    {
                      targetId: spellTargetId,
                      succeeded: false,
                      withoutRoll: true as const,
                    },
                    {
                      targetId: secondTargetId,
                      succeeded: true,
                      withoutRoll: true as const,
                    },
                  ],
                  areaTargetIds: [
                    spellTargetId,
                    secondTargetId,
                    healingTargetId,
                  ],
                  healingTargetId,
                  damageRolls: [4, 4, 4, 4],
                  healingRolls: [3, 4, 5, 6],
                }),
              ),
              "resolved",
            ),
        },
        {
          projectionAfter: {
            targetHp: 20,
            secondTargetHp: 20,
            healingTargetHp: 5,
            wildShapeUsesRemaining: 0,
            actionResourcesRemaining: 1,
            lastResult: "rejectMissingResource",
          },
          actionName: "doRejectMissingResource",
          discover: () => {
            const state = landsAidBattle({ wildShapeUsesRemaining: 0 });
            const act = landsAidAct(landsAidBattle());
            expect(discoverBattleActCandidates(state)).not.toContainEqual(
              expect.objectContaining({ subject: act.subject }),
            );
            expect(
              resolveBattleSubject({
                state,
                subject: act.subject,
                fills: [],
              }),
            ).toMatchObject({
              tag: "invalid",
              reason: "staleSubject",
              message:
                "Magic Action damage and healing has no resource uses remaining.",
            });
            return projectBattleState(state, "rejectMissingResource");
          },
        },
        {
          projectionAfter: {
            targetHp: 20,
            secondTargetHp: 20,
            healingTargetHp: 5,
            wildShapeUsesRemaining: 2,
            actionResourcesRemaining: 1,
            lastResult: "rejectMissingAreaMembership",
          },
          actionName: "doRejectMissingAreaMembership",
          discover: () => {
            const state = landsAidBattle();
            expectRefusal(
              resolveLandsAid(state, {
                outcomes: [
                  {
                    targetId: spellTargetId,
                    succeeded: false,
                    withoutRoll: true as const,
                  },
                ],
                areaTargetIds: [],
                healingTargetId,
                damageRolls: [4, 4],
                healingRolls: [3, 4],
              }),
              "The Sphere area requires a creature available for the mandatory healing target.",
            );
            return projectBattleState(state, "rejectMissingAreaMembership");
          },
        },
        {
          projectionAfter: {
            targetHp: 20,
            secondTargetHp: 20,
            healingTargetHp: 5,
            wildShapeUsesRemaining: 2,
            actionResourcesRemaining: 1,
            lastResult: "rejectDuplicateSaveFill",
          },
          actionName: "doRejectDuplicateSaveFill",
          discover: () => {
            const state = landsAidBattle();
            expectRefusal(
              resolveLandsAid(state, {
                outcomes: [
                  {
                    targetId: spellTargetId,
                    succeeded: false,
                    withoutRoll: true as const,
                  },
                  {
                    targetId: spellTargetId,
                    succeeded: true,
                    withoutRoll: true as const,
                  },
                ],
                areaTargetIds: [spellTargetId, healingTargetId],
                healingTargetId,
                damageRolls: [4, 4],
                healingRolls: [3, 4],
              }),
              "Magic Action damage and healing target Saving Throw was filled twice.",
            );
            return projectBattleState(state, "rejectDuplicateSaveFill");
          },
        },
        {
          projectionAfter: {
            targetHp: 20,
            secondTargetHp: 20,
            healingTargetHp: 5,
            wildShapeUsesRemaining: 2,
            actionResourcesRemaining: 1,
            lastResult: "rejectInvalidHealingTarget",
          },
          actionName: "doRejectInvalidHealingTarget",
          discover: () => {
            const state = landsAidBattle();
            expectRefusal(
              resolveLandsAid(state, {
                outcomes: [
                  {
                    targetId: spellTargetId,
                    succeeded: false,
                    withoutRoll: true as const,
                  },
                ],
                areaTargetIds: [spellTargetId],
                healingTargetId,
                damageRolls: [4, 4],
                healingRolls: [3, 4],
              }),
              "Magic Action damage and healing target must be in the supplied Sphere area.",
            );
            return projectBattleState(state, "rejectInvalidHealingTarget");
          },
        },
        {
          projectionAfter: {
            targetHp: 20,
            secondTargetHp: 20,
            healingTargetHp: 5,
            wildShapeUsesRemaining: 2,
            actionResourcesRemaining: 1,
            lastResult: "rejectInvalidDamageRoll",
          },
          actionName: "doRejectInvalidDamageRoll",
          discover: () => {
            const state = landsAidBattle();
            expectRefusal(
              resolveLandsAid(state, {
                outcomes: [
                  {
                    targetId: spellTargetId,
                    succeeded: false,
                    withoutRoll: true as const,
                  },
                ],
                areaTargetIds: [spellTargetId, healingTargetId],
                healingTargetId,
                damageRolls: [4],
                healingRolls: [3, 4],
              }),
              "filled dice count does not match current phase",
            );
            return projectBattleState(state, "rejectInvalidDamageRoll");
          },
        },
        {
          projectionAfter: {
            targetHp: 20,
            secondTargetHp: 20,
            healingTargetHp: 5,
            wildShapeUsesRemaining: 2,
            actionResourcesRemaining: 1,
            lastResult: "rejectInvalidHealingRoll",
          },
          actionName: "doRejectInvalidHealingRoll",
          discover: () => {
            const state = landsAidBattle();
            expectRefusal(
              resolveLandsAid(state, {
                outcomes: [
                  {
                    targetId: spellTargetId,
                    succeeded: false,
                    withoutRoll: true as const,
                  },
                ],
                areaTargetIds: [spellTargetId, healingTargetId],
                healingTargetId,
                damageRolls: [4, 4],
                healingRolls: [3, 7],
              }),
              "filled die roll 7 is outside d6",
            );
            return projectBattleState(state, "rejectInvalidHealingRoll");
          },
        },
      ],
    },
  ],
});

function projectBattleState(
  state: BattleState,
  lastResult: LandsAidLastResult,
): LandsAidProjection {
  return {
    targetHp: currentHp(state, spellTargetId),
    secondTargetHp: currentHp(state, secondTargetId),
    healingTargetHp: currentHp(state, healingTargetId),
    wildShapeUsesRemaining: wildShapeUsesRemaining(state),
    actionResourcesRemaining: state.currentTurnResources.actionResources.length,
    lastResult,
  };
}

function landsAidBattle(
  input: {
    readonly wildShapeUsesRemaining?: number;
    readonly druidLevel?: number;
  } = {},
): BattleState {
  const druidLevel = input.druidLevel ?? 3;
  const result = startBattle({
    battleId: battleId("druid-lands-aid-selected-identity"),
    combatants: [
      characterSeed({
        combatantId: spellCasterId,
        displayName: "Land Druid",
        initiative: 20,
        classLevels: [{ className: "druid", level: classLevel(druidLevel) }],
        characterUnitRefs: [requireLandsAidUnitRef(druidLevel)],
        unitFeatures: [
          characterBattleFeatureInitForTest(landsAidUnit, [
            { className: "druid", level: classLevel(druidLevel) },
          ]),
        ],
        resources: [
          {
            unit: wildShapeUnit,
            usesRemaining: input.wildShapeUsesRemaining ?? 2,
          },
        ],
        spellcasting: {
          ...wizardSpellcasting(),
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "druid",
            abilityModifier: 3,
          },
        },
        attack: null,
        druidWildShapeAvailableForms: druidWildShapeAvailableForms(druidLevel),
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Failed Save Target",
        initiative: 10,
        currentHp: 20,
        maxHp: 20,
      }),
      characterCreature({
        combatantId: secondTargetId,
        displayName: "Successful Save Target",
        initiative: 9,
        currentHp: 20,
        maxHp: 20,
      }),
      characterCreature({
        combatantId: healingTargetId,
        displayName: "Healing Target",
        initiative: 8,
        currentHp: 5,
        maxHp: 20,
      }),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success.state;
}

function landsAidAct(state: BattleState) {
  const act = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "unitFeature" &&
      candidate.subject.actorId === spellCasterId,
  );
  if (act === undefined || act.subject.tag !== "unitFeature") {
    throw new Error("Expected Land's Aid act.");
  }
  return { ...act, subject: act.subject };
}

function resolveLandsAid(
  state: BattleState,
  input: {
    readonly outcomes: readonly {
      readonly targetId: CombatantId;
      readonly succeeded: boolean;
      readonly withoutRoll: true;
    }[];
    readonly areaTargetIds: readonly CombatantId[];
    readonly healingTargetId: CombatantId;
    readonly damageRolls: readonly number[];
    readonly healingRolls: readonly number[];
  },
): BattleResolutionResult {
  const act = landsAidAct(state);
  const sphere = landsAidSphereFill(act.initialHoles, input.areaTargetIds);
  // The other questions come once the table has said who is in the Sphere.
  const asked = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [sphere],
  });
  // A Sphere that the battle refuses asks nothing more.
  if (asked.tag === "invalid") return asked;
  if (asked.tag !== "needsHoles")
    throw new Error(`Expected the questions after the Sphere: ${asked.tag}.`);
  const holes = battleResolutionHolesForTest(asked);
  const save = requireHole(holes, "savingThrowOutcome");
  const target = requireHole(holes, "targetChoice");
  const rolls = holes.filter(
    (hole): hole is Extract<BattleHole, { readonly kind: "rolledDice" }> =>
      hole.kind === "rolledDice",
  );
  const damage = rolls.find((hole) => hole.label?.includes("damage"));
  const healing = rolls.find((hole) => hole.label?.includes("healing"));
  if (damage === undefined || healing === undefined) {
    throw new Error("Expected Land's Aid damage and healing roll holes.");
  }
  return resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      sphere,
      landsAidSavingThrowFill(save, input.outcomes),
      rolledDiceFill(damage, input.damageRolls),
      targetChoiceFill(target, input.healingTargetId),
      rolledDiceFill(healing, input.healingRolls),
    ],
  });
}

function landsAidSavingThrowFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
    readonly withoutRoll: true;
  }[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: { outcomes },
  };
}

function landsAidSphereFill(
  holes: readonly BattleHole[],
  targetIds: readonly CombatantId[],
): Extract<BattleFill, { readonly kind: "targetSpatialFacts" }> {
  const hole = holes.find((hole) => "sphereFactRequest" in hole);
  if (hole === undefined || !("sphereFactRequest" in hole))
    throw new Error("Expected advertised Sphere membership request.");
  return {
    kind: "targetSpatialFacts",
    holeId: hole.holeId,
    spatialFacts: [{ ...hole.sphereFactRequest, targetIds }],
  };
}

function targetChoiceFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  targetId: CombatantId,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: targetId,
  };
}

function rolledDiceFill(
  hole: Extract<BattleHole, { readonly kind: "rolledDice" }>,
  rolls: readonly number[],
): Extract<BattleFill, { readonly kind: "rolledDice" }> {
  const [first, ...rest] = rolls;
  if (first === undefined) {
    throw new Error("Expected at least one die roll.");
  }
  return {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: [
      {
        results: [DieRollResult(first), ...rest.map(DieRollResult)],
      },
    ],
  };
}

function druidWildShapeAvailableForms(druidLevel: number) {
  const forms = [
    assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_rat")),
    assertStatBlockForTest(
      statBlockCatalog,
      statBlockId("stat_block_riding_horse"),
    ),
    assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_lizard")),
    assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_cat")),
    assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_bat")),
    assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_frog")),
    assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_hawk")),
    assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_owl")),
  ];
  const knownFormCount = druidLevel >= 8 ? 8 : druidLevel >= 4 ? 6 : 4;
  return forms.slice(0, knownFormCount);
}

function recordResolvedState(result: BattleResolutionResult): BattleState {
  if (result.tag !== "resolved") {
    throw new Error(`Expected Land's Aid to resolve: ${result.tag}`);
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

function wildShapeUsesRemaining(state: BattleState): number {
  const actor = state.combatants.get(spellCasterId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected Druid actor.");
  }
  const resource = actor.origin.resources.find(
    (candidate) => "usesRemaining" in candidate,
  );
  if (resource === undefined || !("usesRemaining" in resource)) {
    throw new Error("Expected Druid Wild Shape use-count resource.");
  }
  return Number(resource.usesRemaining);
}

function requireLandsAidUnitRef(druidLevel = 3) {
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: parseSharedUnitId(druidLandsAidUnitId) },
    unit: landsAidUnit,
    classLevels: [{ className: "druid", level: classLevel(druidLevel) }],
  });
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  const support =
    battleMagicActionAreaSaveDamageHealingSupportForUnit(landsAidUnit);
  if (support === null || support === "unsupported") {
    throw new Error("Expected Land's Aid damage/healing support.");
  }
  return unitRef.success;
}
