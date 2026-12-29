// KERNEL-COVERAGE: parity-witness BATTLE.MOVEMENT.ORDINARY_CREATURE_SPACE_TABLE_ROUTE
// KERNEL-COVERAGE: parity-witness BATTLE.D20_TEST.TABLE_CIRCUMSTANCE_DECISION
// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.PRONE_TARGET_ROLL_MODE
// KERNEL-COVERAGE: parity-witness BATTLE.MOVEMENT.FRONTIER_AND_RESOURCE_SPEND
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "../../../packages/battle-runtime/src/battle-reducer/combatant-conditions.ts";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import fc from "fast-check";
import { describe, expect, expectTypeOf, test } from "vitest";
import { Result } from "effect";
import {
  GRAPPLE_TARGET_REACH_FEET,
  battleAttackExecutionScopeRef,
  battleAttackProcedureExecutionRef,
  battleActSpellPresentation,
  battleExecutionScopeOrdinal,
  battleId,
  battleObjectId,
  battleProcedureExecutionRef,
  battleStatBlockExecutionScopeRef,
  combatantId,
  ordinaryMovementPath,
  discoverBattleActs,
  endBattleRuntimeTurn,
  readyTriggerDescription,
  resolveBattleRuntimeSubject,
  resolveBattleRuntimeSubjectWithTableD20TestCircumstances,
  type BattleRuntimeResolutionResult,
  type StatBlockAttackDamageSelection,
  type StatBlockDamageComponentNotation,
} from "../../../packages/battle-runtime/src/index.ts";
import { battleStatBlockProcedureExecutionRef } from "../../../packages/battle-runtime/src/identity.ts";
import {
  battleRuntimeContextFromCharacterAdmission,
  battleRuntimeSessionFromAdmittedContext,
  battleRuntimeSessionWithRetainedCompanionTransition,
  battleRuntimeSessionWithState,
} from "../../../packages/battle-runtime/src/battle-runtime-context.ts";
import {
  assumeWolfForm,
  wolfMonkBattle,
} from "../../../packages/battle-runtime/src/wild-shape-empowered-strikes.test-support.ts";
import {
  applyCondition,
  hasCondition,
} from "../../../packages/shared-algebras/src/conditions-algebra.ts";
import { initiativeEntries } from "../../../packages/shared-algebras/src/initiative-algebra.ts";

import { FIGHTER_EXAMPLE_DRAFT } from "../../../packages/app/src/components/character-creation/characterCreationPresets.ts";
import {
  PHASE1_WEAPON_LONGSWORD_UNIT_ID,
  PHASE1_WEAPON_QUARTERSTAFF_UNIT_ID,
  PHASE1_WEAPON_SPEAR_UNIT_ID,
  WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "../../../packages/character-creation-runtime/src/index.ts";
import {
  characterBattleRuntimeIssueMessage,
  characterSheetBattleInit,
} from "../../../packages/character-battle-runtime/src/index.ts";
import {
  characterSheetId,
  createFreshCharacterSheet,
} from "../../../packages/character-sheet-runtime/src/index.ts";
import { armorClass } from "../../../packages/shared-algebras/src/armor-class-algebra.ts";
import {
  damageAmount,
  DieRollResult,
  Hp,
  movementFeet,
  NonNegativeInteger,
} from "../../../packages/shared/src/types.ts";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "../../../packages/surface/src/surface/unit-catalog.ts";
import { repoRoot, sha256Canonical } from "../transcript.ts";
import { readAuthoredSource } from "./authored-source-admission.ts";
import { evaluateScenarioCharacters } from "./scenario-character-runtime.ts";
import {
  evaluateAdmittedScenarioSetup,
  evaluateScenarioSetup,
} from "./scenario-setup-runtime.ts";
import type { ScenarioSetupSdk } from "./scenario-setup-contract.ts";
import {
  resolvedScenarioBattleFixture,
  crystalDamageFixture,
} from "./scenario-session.test-support.ts";
import { jsonValue } from "./json-value.ts";
import {
  createScenarioSession,
  continueScenarioMovement,
  scenarioDistanceFeet,
  scenarioTableSpatialFingerprint,
  scenarioBattleActs,
  scenarioBattleFills,
  scenarioBattleSubject,
  scenarioCreatureSpellTargetFills,
  scenarioTableSpatialFactFills,
  scenarioAreaControlShakeAwakePhysicalReachabilityFact,
  scenarioTableSpatialFactDistanceWithinLimit,
  scenarioRangedAttackEnemyWithinProximity,
  scenarioAttackTargetFills,
  scenarioRelation,
  scenarioEnemyWithinFiveFeetCanSeeAttacker,
  scenarioObjectAttackFills,
  scenarioOpportunityAttackExecutionCandidates,
  planScenarioMovement,
  scenarioSessionWithBattleResult,
  scenarioSessionWithTableD20TestCircumstance,
  scenarioBattleResultWithD20TestCircumstances,
  scenarioD20TestCircumstancePreparation,
  scenarioD20TestResolutionId,
  tableAuthoredSpatialDecision,
} from "./scenario-session.ts";
import type {
  ScenarioSession,
  ScenarioSpatialSetupInput,
} from "./scenario-session.ts";

const ADJACENT_STAT_BLOCK_SETUP = resolve(
  repoRoot,
  "scripts/raw-swarm/sdk-player/test-fixtures/adjacent-stat-blocks.setup.ts",
);

function requireBattleHoles(
  result: Extract<
    BattleRuntimeResolutionResult,
    { readonly tag: "needsHoles" }
  >,
) {
  if (result.envelope.frontier.kind !== "holes") {
    throw new Error("Expected a Battle Hole frontier.");
  }
  return result.envelope.frontier.holes;
}

function selectionUsesOnlyNotation(
  selection: StatBlockAttackDamageSelection,
  notation: StatBlockDamageComponentNotation,
): boolean {
  return selection.every((component) => component.notation === notation);
}

const spatialFactBoundaryCases: readonly {
  readonly name: string;
  readonly accepts: (distanceFeet: ReturnType<typeof movementFeet>) => boolean;
}[] = [
  {
    name: "Grapple",
    accepts: (distanceFeet) =>
      scenarioTableSpatialFactDistanceWithinLimit(
        {
          kind: "grappleTarget",
          grapplerId: combatantId("boundary-grappler"),
          targetId: combatantId("boundary-target"),
        },
        distanceFeet,
      ),
  },
  {
    name: "Shove",
    accepts: (distanceFeet) =>
      scenarioTableSpatialFactDistanceWithinLimit(
        {
          kind: "shoveTarget",
          shoverId: combatantId("boundary-shover"),
          targetId: combatantId("boundary-target"),
        },
        distanceFeet,
      ),
  },
  {
    name: "Staged-condition wake",
    accepts: (distanceFeet) =>
      scenarioTableSpatialFactDistanceWithinLimit(
        {
          kind: "stagedConditionShakeAwakeTarget",
          actorId: combatantId("boundary-waker"),
          targetId: combatantId("boundary-sleeping"),
        },
        distanceFeet,
      ),
  },
  {
    name: "Help",
    accepts: (distanceFeet) =>
      scenarioTableSpatialFactDistanceWithinLimit(
        {
          kind: "helpAttackTarget",
          helperId: combatantId("boundary-helper"),
          targetEnemyId: combatantId("boundary-enemy"),
        },
        distanceFeet,
      ),
  },
  {
    name: "Ranged proximity",
    accepts: scenarioRangedAttackEnemyWithinProximity,
  },
];

describe("scenario setup public-SDK boundary", () => {
  test("keeps setup SDK function protocols equal to their runtime owners", () => {
    expectTypeOf(characterSheetBattleInit).toEqualTypeOf<
      ScenarioSetupSdk["characterSheetBattleInit"]
    >();
    expectTypeOf(characterBattleRuntimeIssueMessage).toEqualTypeOf<
      ScenarioSetupSdk["characterBattleRuntimeIssueMessage"]
    >();
  });

  test.each(spatialFactBoundaryCases)(
    "$name accepts exactly 5 feet and rejects 6 feet",
    ({ accepts }) => {
      expect(accepts(movementFeet(5))).toBe(true);
      expect(accepts(movementFeet(6))).toBe(false);
    },
  );

  test("rejects fractional table-authored distances instead of truncating them", () => {
    expect(scenarioDistanceFeet(5.5)).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "invalid-spatial-distance-feet",
        value: 5.5,
      },
    });
  });

  test("projects the Help adjacency witness outside the player fill for geometry and Table sources", async () => {
    const setup = await evaluateScenarioSetup(
      resolve(
        repoRoot,
        "scripts/raw-swarm/sdk-player/scenarios/table-authored-three-shove-cycle.setup.ts",
      ),
      [],
    );
    expect(setup.tag).toBe("ready");
    if (setup.tag !== "ready") return;
    const initialSpatial = setup.session.battlefield.spatial;
    expect(initialSpatial.kind).toBe("tableAuthored");
    if (initialSpatial.kind !== "tableAuthored") return;
    expect([...setup.session.battle.state.combatants.keys()].sort()).toEqual([
      "goblin-warrior",
      "skeleton",
      "wolf",
    ]);
    expect(
      initiativeEntries(setup.session.battle.state.initiative).map(
        ({ creature }) => creature,
      ),
    ).toEqual(["wolf", "skeleton", "goblin-warrior"]);
    expect(
      initialSpatial.tableAuthoredDecisions.map(
        ({ decision }) => decision.question,
      ),
    ).toEqual([
      { kind: "shoveTarget", shoverId: "wolf", targetId: "skeleton" },
      { kind: "shoveTarget", shoverId: "skeleton", targetId: "goblin-warrior" },
      { kind: "shoveTarget", shoverId: "goblin-warrior", targetId: "wolf" },
    ]);
    for (const { decision, lineage } of initialSpatial.tableAuthoredDecisions) {
      expect(decision.answer).toMatchObject({ distanceFeet: 5 });
      expect(lineage.spatialFingerprint).toBe(
        initialSpatial.spatialFingerprint,
      );
    }

    const helperId = combatantId("wolf");
    const allyId = combatantId("skeleton");
    const enemyId = combatantId("goblin-warrior");
    const distanceFeet = scenarioDistanceFeet(5);
    expect(Result.isSuccess(distanceFeet)).toBe(true);
    if (Result.isFailure(distanceFeet)) return;
    const helpDecision = tableAuthoredSpatialDecision({
      decisionId: "wolf-helps-against-goblin",
      question: {
        kind: "helpAttackTarget",
        helperId,
        targetEnemyId: enemyId,
      },
      answer: {
        direction: "east",
        distanceFeet: distanceFeet.success,
        attackerCanSeeTarget: true,
        cover: "none",
        traversal: "open",
      },
    });
    expect(Result.isSuccess(helpDecision)).toBe(true);
    if (Result.isFailure(helpDecision)) return;
    const areaControlReachabilityDecision = tableAuthoredSpatialDecision({
      decisionId: "wolf-can-physically-shake-goblin",
      question: {
        kind: "areaControlShakeAwakeTarget",
        actorId: helperId,
        targetId: enemyId,
      },
      answer: { kind: "physicalReachability" },
    });
    expect(Result.isSuccess(areaControlReachabilityDecision)).toBe(true);
    if (Result.isFailure(areaControlReachabilityDecision)) return;

    const battlefield = setup.session.battlefield;
    const sessionForSpatialSource = (
      spatial: ScenarioSpatialSetupInput,
    ): ScenarioSession | undefined => {
      const session = createScenarioSession({
        battle: setup.session.battle,
        spatial,
        ambientIllumination: battlefield.ambientIllumination,
        statBlockDamageSelectionPolicy:
          battlefield.statBlockDamageSelectionPolicy,
        environment: battlefield.environment,
        initialRangedAttackEnemyRelationships:
          battlefield.initialRangedAttackEnemyRelationships,
        movementAllyRelationships: battlefield.movementAllyRelationships,
        opportunityAttackEnemyRelationships:
          battlefield.opportunityAttackEnemyRelationships,
        objects: battlefield.objects,
      });
      expect(Result.isSuccess(session)).toBe(true);
      return Result.isSuccess(session) ? session.success : undefined;
    };
    const tableSession = sessionForSpatialSource({
      kind: "tableAuthored",
      spatialDecisions: [
        ...setup.session.battlefield.spatial.tableAuthoredDecisions.map(
          ({ decision }) => decision,
        ),
        helpDecision.success,
        areaControlReachabilityDecision.success,
      ],
    });
    const geometrySession = sessionForSpatialSource({
      kind: "geometryDerived",
      arena: {
        cells: [
          { x: 0, y: 0, terrain: "ordinary" },
          { x: 1, y: 0, terrain: "ordinary" },
          { x: 2, y: 0, terrain: "ordinary" },
        ],
        boundaries: [],
      },
      placements: [
        { tokenId: helperId, coordinate: { x: 0, y: 0 } },
        { tokenId: enemyId, coordinate: { x: 1, y: 0 } },
        { tokenId: allyId, coordinate: { x: 2, y: 0 } },
      ],
      spatialDecisions: [],
    });
    expect(tableSession).toBeDefined();
    expect(geometrySession).toBeDefined();
    if (tableSession !== undefined) {
      expect(
        scenarioAreaControlShakeAwakePhysicalReachabilityFact(tableSession, {
          kind: "areaControlShakeAwakeTarget",
          actorId: helperId,
          targetId: enemyId,
        }),
      ).toMatchObject({
        _tag: "Success",
        success: {
          kind: "areaControlShakeAwakePhysicalReachability",
          actorId: helperId,
          targetId: enemyId,
        },
      });
      expect(
        scenarioAreaControlShakeAwakePhysicalReachabilityFact(tableSession, {
          kind: "areaControlShakeAwakeTarget",
          actorId: helperId,
          targetId: allyId,
        }),
      ).toMatchObject({
        _tag: "Failure",
        failure: { message: expect.stringContaining("Table-authored") },
      });
    }
    if (geometrySession !== undefined) {
      expect(
        scenarioAreaControlShakeAwakePhysicalReachabilityFact(geometrySession, {
          kind: "areaControlShakeAwakeTarget",
          actorId: helperId,
          targetId: enemyId,
        }),
      ).toMatchObject({
        _tag: "Failure",
        failure: {
          message: expect.stringContaining(
            "geometry distance is not a rules criterion",
          ),
        },
      });
    }

    for (const session of [geometrySession, tableSession]) {
      if (session === undefined) continue;
      const helpAct = scenarioBattleActs(session).find(
        ({ subject }) =>
          subject.tag === "action" &&
          subject.action === "helpAttack" &&
          subject.actorId === helperId,
      );
      expect(helpAct).toBeDefined();
      if (helpAct === undefined) continue;
      const allyHole = helpAct.initialHoles.find(
        (hole) => hole.kind === "helpAttackAllyDecision",
      );
      expect(allyHole?.kind).toBe("helpAttackAllyDecision");
      if (allyHole?.kind !== "helpAttackAllyDecision") continue;
      const allyFill = {
        kind: "helpAttackAllyDecision" as const,
        holeId: allyHole.holeId,
        allyId,
      };
      const enemyFrontier = resolveBattleRuntimeSubject({
        session: session.battle,
        subject: helpAct.subject,
        fills: [allyFill],
      });
      expect(enemyFrontier.tag).toBe("needsHoles");
      if (enemyFrontier.tag !== "needsHoles") continue;
      const enemyHole = requireBattleHoles(enemyFrontier).find(
        (hole) => hole.kind === "helpAttackEnemyDecision",
      );
      expect(enemyHole?.kind).toBe("helpAttackEnemyDecision");
      if (enemyHole?.kind !== "helpAttackEnemyDecision") continue;

      const projected = scenarioTableSpatialFactFills({
        session,
        subject: helpAct.subject,
        fills: [
          allyFill,
          {
            kind: "helpAttackEnemyDecision",
            holeId: enemyHole.holeId,
            targetEnemyId: enemyId,
          },
        ],
      });
      expect(projected).toMatchObject({
        _tag: "Success",
        success: [
          allyFill,
          {
            kind: "helpAttackEnemyDecision",
            targetEnemyId: enemyId,
            targetWithinFiveFeetOfHelper: true,
          },
        ],
      });
      if (Result.isFailure(projected)) continue;
      expect(
        resolveBattleRuntimeSubject({
          session: session.battle,
          subject: helpAct.subject,
          fills: projected.success,
        }).tag,
      ).toBe("resolved");
    }
  });

  test("decodes canonical nested procedure refs and rejects malformed refs", () => {
    const canonicalProcedureRef = battleAttackProcedureExecutionRef(
      battleAttackExecutionScopeRef(
        battleId("procedure-ref-boundary"),
        combatantId("procedure-ref-attacker"),
        battleExecutionScopeOrdinal(0),
      ),
      NonNegativeInteger(0),
    );
    const decisionFor = (sourceProcedureRef: string) =>
      tableAuthoredSpatialDecision({
        decisionId: "procedure-ref-boundary",
        question: {
          kind: "attackTarget",
          actorId: "procedure-ref-attacker",
          targetId: "procedure-ref-target",
          sourceProcedureRef,
          targetConstraint: "meleeReach",
        },
        answer: {
          direction: "north",
          distanceFeet: 5,
          attackerCanSeeTarget: true,
          cover: "none",
          traversal: "open",
        },
      });

    expect(decisionFor(String(canonicalProcedureRef))).toMatchObject({
      _tag: "Success",
      success: {
        question: {
          sourceProcedureRef: String(canonicalProcedureRef),
        },
      },
    });
    const malformedNestedProcedureRef = JSON.stringify({
      scopeRef: "not-a-canonical-scope",
      kind: "procedure",
      ordinal: 0,
    });
    expect(decisionFor(malformedNestedProcedureRef)).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "invalid-spatial-decision",
        message: expect.stringContaining(
          "canonical Battle procedure execution reference",
        ),
      },
    });
    fc.assert(
      fc.property(
        fc.string({ maxLength: 32 }).map((suffix) => `${suffix}x`),
        (suffix) => {
          expect(
            decisionFor(`${String(canonicalProcedureRef)}${suffix}`),
          ).toMatchObject({
            _tag: "Failure",
            failure: {
              tag: "invalid-spatial-decision",
              message: expect.stringContaining(
                "canonical Battle procedure execution reference",
              ),
            },
          });
        },
      ),
      { numRuns: 64 },
    );
  });

  test("retains a supported initial Stat Block condition", async () => {
    const setup = await evaluateScenarioSetup(
      resolve(
        repoRoot,
        "scripts/raw-swarm/sdk-player/scenarios/prone-target-roll-mode-distance-probe.setup.ts",
      ),
      [],
    );

    expect(setup.tag).toBe("ready");
    if (setup.tag !== "ready") return;
    const wolf = setup.session.battle.state.combatants.get(combatantId("wolf"));
    expect(wolf).toBeDefined();
    if (wolf === undefined) return;
    expect(
      hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, wolf), "prone"),
    ).toBe(true);
    expect(
      initiativeEntries(setup.session.battle.state.initiative).map(
        ({ creature, initiative }) => [creature, initiative],
      ),
    ).toEqual([
      [combatantId("melee-goblin-warrior"), 18],
      [combatantId("ranged-goblin-warrior"), 14],
      [combatantId("wolf"), 7],
    ]);
  });

  test("executes both authored Prone probe attacks before the Wolf acts", async () => {
    const setup = await evaluateScenarioSetup(
      resolve(
        repoRoot,
        "scripts/raw-swarm/sdk-player/scenarios/prone-target-roll-mode-distance-probe.setup.ts",
      ),
      [],
    );
    expect(setup.tag).toBe("ready");
    if (setup.tag !== "ready") throw new Error("Expected the authored setup.");
    const wolfId = combatantId("wolf");
    expect([...setup.session.battle.state.combatants.keys()].sort()).toEqual([
      "melee-goblin-warrior",
      "ranged-goblin-warrior",
      "wolf",
    ]);
    expect(setup.session.battlefield.ambientIllumination).toBe("brightLight");
    expect(setup.session.battlefield.objects).toEqual([]);
    expect(setup.session.battlefield.environment).toEqual({
      overhead: { kind: "open" },
      barrierHeights: [],
    });
    for (const [actor, distance] of [
      ["melee-goblin-warrior", 5],
      ["ranged-goblin-warrior", 30],
    ] as const) {
      const relation = scenarioRelation({
        session: setup.session,
        sourceId: combatantId(actor),
        targetId: wolfId,
      });
      expect(relation.tag).toBe("relation");
      if (relation.tag !== "relation")
        throw new Error("Expected authored geometry.");
      expect(Number(relation.relation.distanceFeet)).toBe(distance);
      expect(relation.relation.attackerCanSeeTarget).toBe(true);
      expect(relation.relation.cover).toBe("none");
      expect(relation.relation.traversal).toBe("open");
    }
    const spatial = setup.session.battlefield.spatial;
    expect(spatial.kind).toBe("geometryDerived");
    if (spatial.kind !== "geometryDerived")
      throw new Error("Expected the authored arena.");
    expect(Number(spatial.arena.cellSizeFeet)).toBe(5);
    expect(spatial.arena.cells).toHaveLength(400);
    expect(spatial.arena.boundaries).toEqual([]);
    for (const id of ["melee-goblin-warrior", "ranged-goblin-warrior"]) {
      const goblin = setup.session.battle.state.combatants.get(combatantId(id));
      if (goblin === undefined)
        throw new Error("Expected both hostile attackers.");
      expect(
        Object.values(combatantConditions(BATTLE_WITHOUT_AURAS, goblin)).some(
          Boolean,
        ),
      ).toBe(false);
    }
    const resolvePrintedAttack = (
      session: ScenarioSession,
      actor: string,
      weapon: string,
      mode: "advantage" | "disadvantage",
    ): ScenarioSession => {
      const actorId = combatantId(actor);
      const act = scenarioBattleActs(session).find(
        ({ presentation, subject }) =>
          subject.tag === "action" &&
          subject.action === "attack" &&
          subject.actorId === actorId &&
          presentation.kind === "attack" &&
          presentation.name === weapon,
      );
      expect(
        act,
        JSON.stringify(scenarioBattleActs(session).map(({ label }) => label)),
      ).toBeDefined();
      if (act === undefined) throw new Error("Expected printed attack.");
      const target = act.initialHoles.find(
        (hole) => hole.kind === "targetChoice",
      );
      if (target?.kind !== "targetChoice")
        throw new Error("Expected target choice.");
      const fills = scenarioAttackTargetFills({
        session,
        subject: act.subject,
        fills: [
          {
            kind: "targetChoice",
            holeId: target.holeId,
            value: wolfId,
            spatialFacts:
              target.attack?.targetConstraint.kind === "rangedRange"
                ? [
                    {
                      kind: "rangedAttackEnemyProximity",
                      attackerId: actorId,
                      procedureRef: target.attack.selection.procedureRef,
                      enemies: [
                        {
                          enemyId: wolfId,
                          distanceFeet: movementFeet(30),
                          enemyCanSeeAttacker: true,
                        },
                      ],
                    },
                  ]
                : [],
          },
        ],
      });
      if (Result.isFailure(fills)) throw new Error(JSON.stringify(fills));
      const selected = resolveBattleRuntimeSubject({
        session: session.battle,
        subject: act.subject,
        fills: fills.success,
      });
      if (selected.tag !== "needsHoles")
        throw new Error("Expected attack roll.");
      const roll = requireBattleHoles(selected).find(
        (hole) => hole.kind === "attackRoll",
      );
      expect(roll).toMatchObject({ kind: "attackRoll", rollMode: mode });
      if (roll?.kind !== "attackRoll") throw new Error("Expected attack roll.");
      const resolved = resolveBattleRuntimeSubject({
        session: session.battle,
        subject: act.subject,
        fills: [
          ...fills.success,
          {
            kind: "attackRoll",
            holeId: roll.holeId,
            value: {
              total: Number(roll.attackBonus) + 1,
              d20TestRoll: {
                tag: "multiple",
                first: DieRollResult(1),
                second: DieRollResult(1),
                rollMode: mode,
              },
            },
          },
        ],
      });
      expect(resolved.tag).toBe("resolved");
      if (resolved.tag !== "resolved")
        throw new Error("Expected resolved miss.");
      const successor = scenarioSessionWithBattleResult(session, resolved);
      if (Result.isFailure(successor))
        throw new Error(JSON.stringify(successor));
      return successor.success;
    };
    const afterMelee = resolvePrintedAttack(
      setup.session,
      "melee-goblin-warrior",
      "Scimitar",
      "advantage",
    );
    const ended = endBattleRuntimeTurn({
      session: afterMelee.battle,
      actorId: combatantId("melee-goblin-warrior"),
      fills: [],
    });
    if (ended.tag !== "resolved")
      throw new Error("Expected next attacker's turn.");
    const rangedTurn = scenarioSessionWithBattleResult(afterMelee, ended);
    if (Result.isFailure(rangedTurn))
      throw new Error(JSON.stringify(rangedTurn));
    resolvePrintedAttack(
      rangedTurn.success,
      "ranged-goblin-warrior",
      "Shortbow",
      "disadvantage",
    );
  });

  test("reports every missing Watchfire stat block from partial and empty catalogs", async () => {
    const directory = mkdtempSync(resolve(tmpdir(), "dnd-watchfire-catalog-"));
    const watchfireSetupPath = resolve(
      repoRoot,
      "scripts/raw-swarm/sdk-player/scenarios/rs48h-20260824t155852z-synthetic-watchfire-rotation-retry-001.setup.ts",
    );
    const watchfireSetupSource = readFileSync(watchfireSetupPath, "utf8");
    const writeCatalogVariant = (
      filename: string,
      includes: string,
    ): string => {
      const setupPath = resolve(directory, filename);
      writeFileSync(
        setupPath,
        watchfireSetupSource.replace(
          "export const setupScenario: ScenarioSetup = (context) => {",
          `export const setupScenario: ScenarioSetup = (contextInput) => {
  const context: ScenarioSetupContext = {
    ...contextInput,
    statBlocks: contextInput.statBlocks.filter(({ id }) => ${includes}),
  };`,
        ),
      );
      return setupPath;
    };
    try {
      const partial = await evaluateScenarioSetup(
        writeCatalogVariant(
          "partial.setup.ts",
          `id === "stat_block_goblin_warrior"`,
        ),
        [],
      );
      const empty = await evaluateScenarioSetup(
        writeCatalogVariant("empty.setup.ts", "false"),
        [],
      );
      const expectedPrefix = {
        scenarioId:
          "rs48h-20260824t155852z-synthetic-watchfire-rotation-retry-001",
        blockedOperation: "startBattle",
        requiredStatBlockIds: [
          "stat_block_goblin_warrior",
          "stat_block_wolf",
          "stat_block_skeleton",
          "stat_block_riding_horse",
        ],
      };
      expect(partial).toEqual({
        tag: "obstructed",
        obstruction:
          "The supplied canonical SRD stat-block catalog is missing one or more scenario-fixed combatant records.",
        observation: {
          ...expectedPrefix,
          missingStatBlockIds: [
            "stat_block_wolf",
            "stat_block_skeleton",
            "stat_block_riding_horse",
          ],
        },
      });
      expect(empty).toEqual({
        tag: "obstructed",
        obstruction:
          "The supplied canonical SRD stat-block catalog is missing one or more scenario-fixed combatant records.",
        observation: {
          ...expectedPrefix,
          missingStatBlockIds: [
            "stat_block_goblin_warrior",
            "stat_block_wolf",
            "stat_block_skeleton",
            "stat_block_riding_horse",
          ],
        },
      });
    } finally {
      rmSync(directory, { recursive: true });
    }
  });

  test("passes controller-authored Character Sheets into neutral setup", async () => {
    const directory = mkdtempSync(
      resolve(tmpdir(), "dnd-scenario-characters-"),
    );
    try {
      const unitCatalog = buildUnitCatalog({
        collections: [srdUnitCollection],
      });
      expect(unitCatalog.tag).toBe("ok");
      if (unitCatalog.tag === "invalid") return;
      const supportedMasteryWeaponIds = [
        PHASE1_WEAPON_LONGSWORD_UNIT_ID,
        PHASE1_WEAPON_SPEAR_UNIT_ID,
        PHASE1_WEAPON_QUARTERSTAFF_UNIT_ID,
      ] as const;
      const controllerDraft = {
        ...FIGHTER_EXAMPLE_DRAFT,
        selections: {
          ...FIGHTER_EXAMPLE_DRAFT.selections,
          choices: FIGHTER_EXAMPLE_DRAFT.selections.choices.map((choice) =>
            choice.kind === "unitChoice" &&
            choice.source.choiceKey === WEAPON_MASTERY_OPTIONS_CHOICE_KEY
              ? {
                  ...choice,
                  options: supportedMasteryWeaponIds.map((unitId) => ({
                    optionId: creationChoiceOptionId(unitId),
                    unitRef: { unitId },
                  })),
                }
              : choice,
          ),
        },
      };
      const finalized = finalizeCharacterDraft({
        draft: controllerDraft,
        unitLibrary: unitCatalog.catalog,
      });
      expect(finalized.tag).toBe("ready");
      if (finalized.tag !== "ready") return;
      const createdSheet = createFreshCharacterSheet({
        characterId: characterSheetId("raw-swarm:test:external-fighter"),
        build: finalized.build,
        tempHp: Hp(0),
        hitPointMaximumReduction: Hp(0),
        conditions: [],
        unitLibrary: unitCatalog.catalog,
      });
      expect(Result.isSuccess(createdSheet)).toBe(true);
      if (Result.isFailure(createdSheet)) return;
      const charactersPath = resolve(directory, "characters.ts");
      const invalidCharactersPath = resolve(directory, "invalid-characters.ts");
      writeFileSync(
        invalidCharactersPath,
        `export const composeScenarioCharacters = () => ({
  kind: "ready",
  characterSheets: ${JSON.stringify([createdSheet.success, {}, createdSheet.success])},
  observation: { attempted: 3 },
});
`,
      );
      await expect(
        evaluateScenarioCharacters(invalidCharactersPath),
      ).resolves.toEqual({
        tag: "invalid",
        message:
          "Character Sheet 2 is invalid. Scenario characters returned duplicate Character Sheet ids.",
      });
      writeFileSync(
        charactersPath,
        `export const composeScenarioCharacters = () => ({
  kind: "ready",
  characterSheets: ${JSON.stringify([createdSheet.success])},
  observation: { characterIds: [${JSON.stringify(createdSheet.success.characterId)}] },
});
`,
      );
      const setupPath = resolve(directory, "setup.ts");
      writeFileSync(
        setupPath,
        readFileSync(
          resolve(
            repoRoot,
            "scripts/raw-swarm/sdk-player/test-fixtures/ready-mixed.setup.ts",
          ),
          "utf8",
        ),
      );

      const characters = await evaluateScenarioCharacters(charactersPath);
      expect(characters).toMatchObject({
        tag: "ready",
        characterSheets: [{ characterId: createdSheet.success.characterId }],
      });
      if (characters.tag !== "ready") return;

      const readySetup = await evaluateScenarioSetup(
        setupPath,
        characters.characterSheets,
      );
      expect(readySetup.tag).toBe("ready");
      if (readySetup.tag !== "ready") return;

      const foreignContextBattle =
        battleRuntimeSessionWithRetainedCompanionTransition(
          readySetup.session.battle,
          combatantId("external-fighter"),
          readySetup.session.battle.state,
          {
            formAccess: "spawnedCompanion",
            selectedForm: { tag: "normalNamedForm", formId: "cat" },
          },
        );
      expect(foreignContextBattle).toBeDefined();
      if (foreignContextBattle === undefined) return;
      expect(foreignContextBattle.context).not.toBe(
        readySetup.session.battle.context,
      );
      expect(
        scenarioSessionWithBattleResult(
          readySetup.session,
          resolvedScenarioBattleFixture(foreignContextBattle),
        ),
      ).toMatchObject({
        _tag: "Failure",
        failure: {
          tag: "spatial-decision-lineage-conflict",
          decisionId: "scenario-session",
          message:
            "ScenarioSession cannot adopt a same-battle BattleRuntime session from a different admitted context.",
        },
      });

      const ready = await evaluateScenarioSetup(
        setupPath,
        characters.characterSheets,
      );
      expect(ready).toMatchObject({
        tag: "ready",
        observation: { combatants: 2 },
      });
      await expect(
        evaluateScenarioSetup(setupPath, characters.characterSheets),
      ).resolves.toBe(ready);
      await expect(evaluateScenarioSetup(setupPath, [])).resolves.toEqual({
        tag: "obstructed",
        obstruction:
          "Mixed setup requires exactly one controller-authored Character Sheet.",
        observation: { phase: "character-cardinality", count: 0 },
      });
    } finally {
      rmSync(directory, { recursive: true });
    }
  });

  test("preserves the authored tracer's sixty-foot Table relations", async () => {
    const setupPath = resolve(
      repoRoot,
      "scripts/raw-swarm/sdk-player/scenarios/goblin-warrior-skeleton-tracer.setup.ts",
    );
    const setup = await evaluateScenarioSetup(setupPath, []);
    expect(setup.tag).toBe("ready");
    if (setup.tag !== "ready") return;
    expect(setup.session.battlefield.spatial.kind).toBe("tableAuthored");
    for (const [sourceId, targetId] of [
      [combatantId("goblin-warrior"), combatantId("skeleton")],
      [combatantId("skeleton"), combatantId("goblin-warrior")],
    ]) {
      const relation = scenarioRelation({
        session: setup.session,
        sourceId,
        targetId,
      });
      expect(relation.tag).toBe("relation");
      if (relation.tag !== "relation") continue;
      expect(Number(relation.relation.distanceFeet)).toBe(60);
      expect(relation.relation.spatialSource.kind).toBe("tableAuthored");
      expect(relation.relation.attackerCanSeeTarget).toBe(true);
      expect(relation.relation.cover).toBe("none");
      expect(relation.relation.traversal).toBe("open");
      expect(
        scenarioEnemyWithinFiveFeetCanSeeAttacker(setup.session, sourceId),
      ).toBe(false);
    }
  }, 120_000);

  test.each([
    {
      scenario: "synthetic-help-attack-held-advantage-retry-002",
      actors: ["goblin-warrior", "skeleton", "wolf"],
      firstActors: ["goblin-warrior", "skeleton", "wolf"],
      relations: [
        ["goblin-warrior", "wolf", 5],
        ["skeleton", "wolf", 10],
      ],
    },
    {
      scenario: "synthetic-wolf-bite-prone-prefix-001",
      actors: ["biting-wolf", "target-wolf"],
      firstActors: [],
      relations: [["biting-wolf", "target-wolf", 5]],
    },
    {
      scenario: "synthetic-dodge-defense-lifetime-retry-002",
      actors: ["skeleton", "goblin-warrior"],
      firstActors: ["skeleton"],
      relations: [["skeleton", "goblin-warrior", 15]],
    },
    {
      scenario: "synthetic-shortbow-long-range-disadvantage-retry-002",
      actors: ["skeleton", "wolf"],
      firstActors: ["skeleton"],
      relations: [["skeleton", "wolf", 100]],
    },
    {
      scenario: "synthetic-disengage-crossing-001",
      actors: ["skeleton", "wolf", "goblin-warrior"],
      firstActors: [],
      relations: [["skeleton", "wolf", 5]],
    },
    {
      scenario: "synthetic-disengage-multiple-reactors-001",
      actors: ["wolf", "skeleton", "goblin-warrior"],
      firstActors: [],
      relations: [
        ["wolf", "skeleton", 5],
        ["wolf", "goblin-warrior", 5],
      ],
    },
  ] as const)(
    "preserves the authored initial actors and distances for $scenario",
    async ({ scenario, actors, firstActors, relations }) => {
      const setup = await evaluateScenarioSetup(
        resolve(
          repoRoot,
          `scripts/raw-swarm/sdk-player/scenarios/rs48h-20260824t155852z-${scenario}.setup.ts`,
        ),
        [],
      );
      expect(setup.tag).toBe("ready");
      if (setup.tag !== "ready") return;
      expect([...setup.session.battle.state.combatants.keys()].sort()).toEqual(
        [...actors].sort(),
      );
      expect(
        initiativeEntries(setup.session.battle.state.initiative)
          .slice(0, firstActors.length)
          .map(({ creature }) => creature),
      ).toEqual(firstActors);
      expect(setup.session.battlefield.spatial.kind).toBe("geometryDerived");
      for (const [sourceId, targetId, expectedDistance] of relations) {
        const relation = scenarioRelation({
          session: setup.session,
          sourceId: combatantId(sourceId),
          targetId: combatantId(targetId),
        });
        expect(relation.tag).toBe("relation");
        if (relation.tag !== "relation") continue;
        expect(Number(relation.relation.distanceFeet)).toBe(expectedDistance);
        expect(relation.relation.attackerCanSeeTarget).toBe(true);
        expect(relation.relation.cover).toBe("none");
        expect(relation.relation.traversal).toBe("open");
      }
    },
    120_000,
  );

  test("executes the authored 50-foot Dash route and retains 10 feet", async () => {
    const setup = await evaluateScenarioSetup(
      resolve(
        repoRoot,
        "scripts/raw-swarm/sdk-player/scenarios/rs48h-20260824t155852z-synthetic-dash-extended-route-001.setup.ts",
      ),
      [],
    );
    expect(setup.tag).toBe("ready");
    if (setup.tag !== "ready") return;
    const actorId = combatantId("skeleton");
    const route = Array.from({ length: 10 }, (_, index) => ({
      x: index + 3,
      y: 12,
    }));
    const subject = {
      tag: "runtimeCommand",
      actorId,
      command: "move",
    } as const;
    const beforeDash = planScenarioMovement({
      session: setup.session,
      subject,
      route,
      speedKind: "walk",
      fills: [],
    });
    expect(Result.isSuccess(beforeDash)).toBe(true);
    if (Result.isFailure(beforeDash)) return;
    expect(
      resolveBattleRuntimeSubject({
        session: beforeDash.success.session.battle,
        subject: beforeDash.success.subject,
        fills: beforeDash.success.fills,
      }).tag,
    ).toBe("invalid");
    const dash = scenarioBattleActs(setup.session).find(
      ({ subject: candidate }) =>
        candidate.tag === "action" &&
        candidate.action === "dash" &&
        candidate.actorId === actorId,
    );
    expect(dash).toBeDefined();
    if (dash === undefined) return;
    const dashed = resolveBattleRuntimeSubject({
      session: setup.session.battle,
      subject: dash.subject,
      fills: [],
    });
    expect(dashed.tag).toBe("resolved");
    if (dashed.tag !== "resolved") return;
    const afterDash = scenarioSessionWithBattleResult(setup.session, dashed);
    expect(Result.isSuccess(afterDash)).toBe(true);
    if (Result.isFailure(afterDash)) return;
    const overBudget = planScenarioMovement({
      session: afterDash.success,
      subject,
      route: Array.from({ length: 13 }, (_, index) => ({
        x: index + 3,
        y: 12,
      })),
      speedKind: "walk",
      fills: [],
    });
    expect(Result.isSuccess(overBudget)).toBe(true);
    if (Result.isFailure(overBudget)) return;
    expect(
      resolveBattleRuntimeSubject({
        session: overBudget.success.session.battle,
        subject: overBudget.success.subject,
        fills: overBudget.success.fills,
      }).tag,
    ).toBe("invalid");
    const plan = planScenarioMovement({
      session: afterDash.success,
      subject,
      route,
      speedKind: "walk",
      fills: [],
    });
    expect(Result.isSuccess(plan)).toBe(true);
    if (Result.isFailure(plan)) return;
    const moved = resolveBattleRuntimeSubject({
      session: plan.success.session.battle,
      subject: plan.success.subject,
      fills: plan.success.fills,
    });
    expect(moved.tag).toBe("resolved");
    if (moved.tag !== "resolved") return;
    expect(moved.envelope.checkpoint.combatants).toContainEqual(
      expect.objectContaining({
        combatantId: actorId,
        movement: expect.objectContaining({
          speedFeet: 30,
          spentFeet: 50,
          remainingFeet: 10,
        }),
      }),
    );
    const committed = scenarioSessionWithBattleResult(
      plan.success.session,
      moved,
    );
    expect(Result.isSuccess(committed)).toBe(true);
    if (Result.isFailure(committed)) return;
    expect(committed.success.movementResolution.kind).toBe("idle");
    expect(setup.observation).toMatchObject({
      blockingPosition: { x: 12, y: 12 },
      fixedDistanceFeet: 50,
    });
    expect(committed.success.battlefield.spatial).toMatchObject({
      kind: "geometryDerived",
      space: {
        placements: expect.arrayContaining([
          { token: actorId, coordinate: { x: 12, y: 12 } },
        ]),
      },
    });
    const relation = scenarioRelation({
      session: committed.success,
      sourceId: actorId,
      targetId: combatantId("wolf"),
    });
    expect(relation).toMatchObject({
      tag: "relation",
      relation: { distanceFeet: 60 },
    });
  }, 120_000);

  test("retains the authored Dodge effect through End Turn into the Goblin attack frontier", async () => {
    const setup = await evaluateScenarioSetup(
      resolve(
        repoRoot,
        "scripts/raw-swarm/sdk-player/scenarios/rs48h-20260824t155852z-synthetic-dodge-defense-lifetime-retry-002.setup.ts",
      ),
      [],
    );
    expect(setup.tag).toBe("ready");
    if (setup.tag !== "ready") return;
    const skeletonId = combatantId("skeleton");
    const goblinId = combatantId("goblin-warrior");
    const initialBattlefield = setup.session.battlefield;

    const goblinAttackRoll = (session: ScenarioSession) => {
      const ended = endBattleRuntimeTurn({
        session: session.battle,
        actorId: skeletonId,
        fills: [],
      });
      expect(ended.tag).toBe("resolved");
      if (ended.tag !== "resolved") throw new Error("Expected End Turn.");
      const successor = scenarioSessionWithBattleResult(session, ended);
      expect(Result.isSuccess(successor)).toBe(true);
      if (Result.isFailure(successor)) throw new Error("Expected a successor.");
      expect(successor.success.battlefield).toEqual(initialBattlefield);
      const rangedTargets = scenarioBattleActs(successor.success).flatMap(
        (act) =>
          act.subject.tag === "action" &&
          act.subject.action === "attack" &&
          act.subject.actorId === goblinId
            ? act.initialHoles.flatMap((target) =>
                target.kind === "targetChoice" &&
                target.attack?.targetConstraint.kind === "rangedRange"
                  ? [{ act, target }]
                  : [],
              )
            : [],
      );
      expect(rangedTargets).toHaveLength(1);
      const selectedTarget = rangedTargets[0];
      if (selectedTarget === undefined)
        throw new Error("Expected one ranged target.");
      const { act: rangedAttack, target } = selectedTarget;
      if (target.attack === undefined)
        throw new Error("Expected attack facts.");
      const enemyRelation = scenarioRelation({
        session: successor.success,
        sourceId: skeletonId,
        targetId: goblinId,
      });
      expect(enemyRelation.tag).toBe("relation");
      if (enemyRelation.tag !== "relation")
        throw new Error("Expected enemy geometry.");
      const selected = scenarioAttackTargetFills({
        session: successor.success,
        subject: rangedAttack.subject,
        fills: [
          {
            kind: "targetChoice",
            holeId: target.holeId,
            value: skeletonId,
            spatialFacts: [
              {
                kind: "rangedAttackEnemyProximity",
                attackerId: goblinId,
                procedureRef: target.attack.selection.procedureRef,
                enemies: [
                  {
                    enemyId: skeletonId,
                    distanceFeet: movementFeet(
                      Number(enemyRelation.relation.distanceFeet),
                    ),
                    enemyCanSeeAttacker:
                      enemyRelation.relation.attackerCanSeeTarget,
                  },
                ],
              },
            ],
          },
        ],
      });
      expect(Result.isSuccess(selected), JSON.stringify(selected)).toBe(true);
      if (Result.isFailure(selected)) throw new Error("Expected target facts.");
      const attack = resolveBattleRuntimeSubject({
        session: successor.success.battle,
        subject: rangedAttack.subject,
        fills: selected.success,
      });
      expect(attack.tag).toBe("needsHoles");
      if (attack.tag !== "needsHoles")
        throw new Error("Expected a roll frontier.");
      const roll = requireBattleHoles(attack).find(
        (hole) => hole.kind === "attackRoll",
      );
      expect(roll?.kind).toBe("attackRoll");
      if (roll?.kind !== "attackRoll")
        throw new Error("Expected an attack roll.");
      return roll;
    };

    expect(goblinAttackRoll(setup.session).rollMode).toBeUndefined();
    const dodged = resolveBattleRuntimeSubject({
      session: setup.session.battle,
      subject: { tag: "action", actorId: skeletonId, action: "dodge" },
      fills: [],
    });
    expect(dodged.tag).toBe("resolved");
    if (dodged.tag !== "resolved") return;
    const dodgingSession = scenarioSessionWithBattleResult(
      setup.session,
      dodged,
    );
    expect(Result.isSuccess(dodgingSession)).toBe(true);
    if (Result.isFailure(dodgingSession)) return;
    expect(goblinAttackRoll(dodgingSession.success).rollMode).toBe(
      "disadvantage",
    );
  }, 120_000);

  test("preserves the crank scenario's authored actors, order and five Table decisions", async () => {
    const setup = await evaluateScenarioSetup(
      resolve(
        repoRoot,
        "scripts/raw-swarm/sdk-player/scenarios/four-way-crank-control-cycle.setup.ts",
      ),
      [],
    );
    expect(setup.tag).toBe("ready");
    if (setup.tag !== "ready") return;
    expect([...setup.session.battle.state.combatants.keys()].sort()).toEqual([
      "brine",
      "rivet",
      "soot",
      "tangle",
    ]);
    expect(
      initiativeEntries(setup.session.battle.state.initiative).map(
        ({ creature }) => creature,
      ),
    ).toEqual(["brine", "rivet", "soot", "tangle"]);
    expect(setup.session.battlefield.ambientIllumination).toBe("brightLight");
    const spatial = setup.session.battlefield.spatial;
    expect(spatial.kind).toBe("tableAuthored");
    if (spatial.kind !== "tableAuthored") return;
    expect(
      spatial.tableAuthoredDecisions.map(({ decision }) => decision.question),
    ).toEqual([
      { kind: "shoveTarget", shoverId: "brine", targetId: "rivet" },
      { kind: "grappleTarget", grapplerId: "rivet", targetId: "soot" },
      { kind: "shoveTarget", shoverId: "soot", targetId: "tangle" },
      { kind: "shoveTarget", shoverId: "tangle", targetId: "brine" },
      { kind: "shoveTarget", shoverId: "tangle", targetId: "soot" },
    ]);
    for (const { decision } of spatial.tableAuthoredDecisions) {
      expect(decision.answer).toMatchObject({ distanceFeet: 5 });
    }
  });

  test("evaluates an adjacent ordinary TypeScript setup", async () => {
    const setupPath = ADJACENT_STAT_BLOCK_SETUP;
    const result = await evaluateScenarioSetup(setupPath, []);

    expect(result).toMatchObject({
      tag: "ready",
      observation: {
        combatants: ["goblin-warrior", "skeleton"],
        initiatives: [15, 10],
      },
    });
    if (result.tag === "ready") {
      await expect(evaluateScenarioSetup(setupPath, [])).resolves.toBe(result);
      expect(
        scenarioEnemyWithinFiveFeetCanSeeAttacker(
          result.session,
          combatantId("goblin-warrior"),
        ),
      ).toBe(true);
    }
  }, 120_000);

  test("uses the Battle Runtime five-foot projection for table reach facts", async () => {
    const result = await evaluateScenarioSetup(ADJACENT_STAT_BLOCK_SETUP, []);
    expect(result.tag).toBe("ready");
    if (result.tag !== "ready") return;

    const grappleAct = discoverBattleActs(result.session.battle).find(
      ({ subject }) => subject.tag === "action" && subject.action === "grapple",
    );
    expect(grappleAct).toBeDefined();
    if (grappleAct === undefined || grappleAct.subject.tag !== "action") {
      return;
    }
    const frontier = resolveBattleRuntimeSubject({
      session: result.session.battle,
      subject: grappleAct.subject,
      fills: [],
    });
    expect(frontier.tag).toBe("needsHoles");
    if (frontier.tag !== "needsHoles") return;
    const targetHole = requireBattleHoles(frontier).find(
      (hole) => hole.kind === "targetChoice",
    );
    expect(targetHole?.kind).toBe("targetChoice");
    if (targetHole?.kind !== "targetChoice") return;
    const targetId = targetHole.choices[0];
    expect(targetId).toBeDefined();
    if (targetId === undefined) return;
    const relation = scenarioRelation({
      session: result.session,
      sourceId: grappleAct.subject.actorId,
      targetId,
    });
    expect(relation.tag).toBe("relation");
    if (relation.tag !== "relation") return;

    const tableSessionAtDistance = (distanceFeet: number) => {
      const authoredDistance = scenarioDistanceFeet(distanceFeet);
      expect(Result.isSuccess(authoredDistance)).toBe(true);
      if (Result.isFailure(authoredDistance)) return undefined;
      return createScenarioSession({
        battle: result.session.battle,
        ...result.session.battlefield,
        spatial: {
          kind: "tableAuthored",
          spatialDecisions: [
            {
              decisionId: `table-grapple-${distanceFeet}`,
              question: {
                kind: "grappleTarget" as const,
                grapplerId: grappleAct.subject.actorId,
                targetId,
              },
              answer: {
                direction: relation.relation.direction,
                distanceFeet: authoredDistance.success,
                attackerCanSeeTarget: relation.relation.attackerCanSeeTarget,
                cover: relation.relation.cover,
                traversal: relation.relation.traversal,
              },
            },
          ],
        },
      });
    };

    const atLimit = tableSessionAtDistance(Number(GRAPPLE_TARGET_REACH_FEET));
    expect(atLimit).toMatchObject({ _tag: "Success" });
    if (atLimit === undefined || Result.isFailure(atLimit)) return;
    expect(
      scenarioTableSpatialFactFills({
        session: atLimit.success,
        subject: grappleAct.subject,
        fills: [
          {
            kind: "targetChoice",
            holeId: targetHole.holeId,
            value: targetId,
            spatialFacts: [],
          },
        ],
      }),
    ).toMatchObject({
      _tag: "Success",
      success: [{ spatialFacts: [{ kind: "grappleTargetWithinReach" }] }],
    });

    const beyondLimit = tableSessionAtDistance(
      Number(GRAPPLE_TARGET_REACH_FEET) + 1,
    );
    expect(beyondLimit).toMatchObject({ _tag: "Success" });
    if (beyondLimit === undefined || Result.isFailure(beyondLimit)) return;
    expect(
      scenarioTableSpatialFactFills({
        session: beyondLimit.success,
        subject: grappleAct.subject,
        fills: [
          {
            kind: "targetChoice",
            holeId: targetHole.holeId,
            value: targetId,
            spatialFacts: [],
          },
        ],
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message: expect.stringContaining("outside the supported 5-foot"),
      },
    });
  });

  test("projects geometry-derived melee target candidates from current reach", async () => {
    const setup = await evaluateScenarioSetup(
      resolve(
        repoRoot,
        "scripts/raw-swarm/sdk-player/scenarios/lantern-intercept-pairwise-control.setup.ts",
      ),
      [],
    );
    expect(setup).toMatchObject({ tag: "ready" });
    if (setup.tag !== "ready") return;

    const wolf = combatantId("wolf");
    const hawk = combatantId("hawk");
    const skeleton = combatantId("skeleton");
    expect(
      scenarioRelation({
        session: setup.session,
        sourceId: wolf,
        targetId: hawk,
      }),
    ).toMatchObject({
      tag: "relation",
      relation: { distanceFeet: 30 },
    });
    expect(
      scenarioRelation({
        session: setup.session,
        sourceId: wolf,
        targetId: skeleton,
      }),
    ).toMatchObject({
      tag: "relation",
      relation: { distanceFeet: 55 },
    });

    const attackActs = scenarioBattleActs(setup.session).filter(
      ({ subject }) =>
        subject.tag === "action" &&
        subject.actorId === wolf &&
        subject.action === "attack",
    );
    expect(attackActs.map(({ presentation }) => presentation)).toEqual([
      expect.objectContaining({ name: "Bite" }),
      expect.objectContaining({ name: "Unarmed Strike" }),
    ]);
    for (const attackAct of attackActs) {
      const targetHole = attackAct.initialHoles.find(
        (hole) => hole.kind === "targetChoice",
      );
      expect(targetHole).toMatchObject({
        kind: "targetChoice",
        choices: [],
      });
      expect(targetHole).not.toHaveProperty("requiresTableSpatialFact");
    }

    const adjacentScenario = createScenarioSession({
      battle: setup.session.battle,
      spatial: {
        kind: "geometryDerived",
        arena: {
          cells: Array.from({ length: 12 }, (_, x) => ({
            x,
            y: 0,
            terrain: "ordinary" as const,
          })),
          boundaries: [],
        },
        placements: [
          { tokenId: wolf, coordinate: { x: 0, y: 0 } },
          { tokenId: hawk, coordinate: { x: 1, y: 0 } },
          { tokenId: skeleton, coordinate: { x: 11, y: 0 } },
        ],
        spatialDecisions: [],
      },
      ambientIllumination: setup.session.battlefield.ambientIllumination,
      statBlockDamageSelectionPolicy:
        setup.session.battlefield.statBlockDamageSelectionPolicy,
      environment: {
        overhead: setup.session.battlefield.environment.overhead,
        barrierHeights: [],
      },
      initialRangedAttackEnemyRelationships:
        setup.session.battlefield.initialRangedAttackEnemyRelationships,
      movementAllyRelationships:
        setup.session.battlefield.movementAllyRelationships,
      opportunityAttackEnemyRelationships:
        setup.session.battlefield.opportunityAttackEnemyRelationships,
      objects: setup.session.battlefield.objects,
    });
    expect(Result.isSuccess(adjacentScenario)).toBe(true);
    if (Result.isFailure(adjacentScenario)) return;

    const adjacentAttackActs = scenarioBattleActs(
      adjacentScenario.success,
    ).filter(
      ({ subject }) =>
        subject.tag === "action" &&
        subject.actorId === wolf &&
        subject.action === "attack",
    );
    for (const attackAct of adjacentAttackActs) {
      const targetHole = attackAct.initialHoles.find(
        (hole) => hole.kind === "targetChoice",
      );
      expect(targetHole).toMatchObject({
        kind: "targetChoice",
        choices: [hawk],
      });
      expect(targetHole).not.toHaveProperty("requiresTableSpatialFact");
    }
  });

  test("projects geometry-derived Grapple and Shove target candidates from current reach", async () => {
    const setup = await evaluateScenarioSetup(
      resolve(
        repoRoot,
        "scripts/raw-swarm/sdk-player/scenarios/open-grid-wolf-skeleton-pursuit.setup.ts",
      ),
      [],
    );
    expect(setup).toMatchObject({ tag: "ready" });
    if (setup.tag !== "ready") return;

    const wolf = combatantId("wolf");
    const skeleton = combatantId("skeleton");
    const geometryActs = scenarioBattleActs(setup.session).filter(
      ({ subject }) =>
        subject.tag === "action" &&
        subject.actorId === wolf &&
        (subject.action === "grapple" || subject.action === "shove"),
    );
    expect(geometryActs).toHaveLength(2);
    for (const act of geometryActs) {
      const targetHole = act.initialHoles.find(
        (hole) => hole.kind === "targetChoice",
      );
      expect(targetHole).toMatchObject({
        kind: "targetChoice",
        choices: [],
      });
      expect(targetHole).not.toHaveProperty("requiresTableSpatialFact");
    }

    const adjacentScenario = createScenarioSession({
      battle: setup.session.battle,
      spatial: {
        kind: "geometryDerived",
        arena: {
          cells: Array.from({ length: 7 * 7 }, (_, index) => ({
            x: index % 7,
            y: Math.floor(index / 7),
            terrain: "ordinary" as const,
          })),
          boundaries: [],
        },
        placements: [
          { tokenId: wolf, coordinate: { x: 3, y: 3 } },
          { tokenId: skeleton, coordinate: { x: 3, y: 4 } },
        ],
        spatialDecisions: [],
      },
      ambientIllumination: setup.session.battlefield.ambientIllumination,
      statBlockDamageSelectionPolicy:
        setup.session.battlefield.statBlockDamageSelectionPolicy,
      environment: setup.session.battlefield.environment,
      initialRangedAttackEnemyRelationships:
        setup.session.battlefield.initialRangedAttackEnemyRelationships,
      movementAllyRelationships:
        setup.session.battlefield.movementAllyRelationships,
      opportunityAttackEnemyRelationships:
        setup.session.battlefield.opportunityAttackEnemyRelationships,
      objects: setup.session.battlefield.objects,
    });
    expect(Result.isSuccess(adjacentScenario)).toBe(true);
    if (Result.isFailure(adjacentScenario)) return;

    const adjacentActs = scenarioBattleActs(adjacentScenario.success).filter(
      ({ subject }) =>
        subject.tag === "action" &&
        subject.actorId === wolf &&
        (subject.action === "grapple" || subject.action === "shove"),
    );
    expect(adjacentActs).toHaveLength(2);
    for (const act of adjacentActs) {
      const targetHole = act.initialHoles.find(
        (hole) => hole.kind === "targetChoice",
      );
      expect(targetHole).toMatchObject({
        kind: "targetChoice",
        choices: [skeleton],
      });
      expect(targetHole).not.toHaveProperty("requiresTableSpatialFact");
    }

    const tableSetup = await evaluateScenarioSetup(
      resolve(
        repoRoot,
        "scripts/raw-swarm/sdk-player/scenarios/four-way-crank-control-cycle.setup.ts",
      ),
      [],
    );
    expect(tableSetup).toMatchObject({ tag: "ready" });
    if (tableSetup.tag !== "ready") return;
    const tableActs = scenarioBattleActs(tableSetup.session).filter(
      ({ subject }) =>
        subject.tag === "action" &&
        subject.actorId === combatantId("brine") &&
        (subject.action === "grapple" || subject.action === "shove"),
    );
    expect(tableActs).toHaveLength(2);
    for (const act of tableActs) {
      const targetHole = act.initialHoles.find(
        (hole) => hole.kind === "targetChoice",
      );
      expect(targetHole).toMatchObject({
        kind: "targetChoice",
        requiresTableSpatialFact: true,
        choices: [
          combatantId("rivet"),
          combatantId("soot"),
          combatantId("tangle"),
        ],
      });
    }
  });

  test("binds the issue 279 Table decision to the Wolf's exact first attack-roll test", async () => {
    const setup = await evaluateScenarioSetup(
      resolve(
        repoRoot,
        "scripts/raw-swarm/sdk-player/scenarios/table-d20-circumstance-advantage-probe-repair-retry.setup.ts",
      ),
      [],
    );
    expect(setup).toMatchObject({
      tag: "ready",
      observation: { issue: 279, status: "bound-to-next-matching-d20-test" },
    });
    if (setup.tag !== "ready") return;

    const wolfId = combatantId("wolf");
    const horseId = combatantId("riding-horse");
    const adjacentScenario = createScenarioSession({
      battle: setup.session.battle,
      spatial: {
        kind: "geometryDerived",
        arena: {
          cells: Array.from({ length: 4 }, (_, x) => ({
            x,
            y: 0,
            terrain: "ordinary" as const,
          })),
          boundaries: [],
        },
        placements: [
          { tokenId: wolfId, coordinate: { x: 1, y: 0 } },
          { tokenId: horseId, coordinate: { x: 2, y: 0 } },
        ],
        spatialDecisions: [],
      },
      ambientIllumination: "brightLight",
      statBlockDamageSelectionPolicy: { preferredComponentNotation: "rolled" },
      environment: { overhead: { kind: "open" }, barrierHeights: [] },
      initialRangedAttackEnemyRelationships: [],
      movementAllyRelationships: [],
      opportunityAttackEnemyRelationships: [],
      objects: [],
    });
    expect(Result.isSuccess(adjacentScenario)).toBe(true);
    if (Result.isFailure(adjacentScenario)) return;
    const boundScenario = scenarioSessionWithTableD20TestCircumstance({
      session: adjacentScenario.success,
      binding: {
        selection: {
          kind: "nextD20TestForActor",
          testKind: "attackRoll",
          actorId: wolfId,
        },
        targetId: horseId,
        source: "disadvantage",
      },
    });
    expect(Result.isSuccess(boundScenario)).toBe(true);
    if (Result.isFailure(boundScenario)) return;
    const horseTurnEnded = endBattleRuntimeTurn({
      session: boundScenario.success.battle,
      actorId: horseId,
      fills: [],
    });
    expect(horseTurnEnded.tag).toBe("resolved");
    if (horseTurnEnded.tag !== "resolved") return;
    const wolfTurnSession = scenarioSessionWithBattleResult(
      boundScenario.success,
      horseTurnEnded,
    );
    expect(Result.isSuccess(wolfTurnSession)).toBe(true);
    if (Result.isFailure(wolfTurnSession)) return;
    const session = wolfTurnSession.success;
    const attackAct = scenarioBattleActs(session).find(
      ({ subject }) =>
        subject.tag === "action" &&
        subject.action === "attack" &&
        subject.actorId === wolfId,
    );
    expect(attackAct).toBeDefined();
    if (attackAct === undefined) return;
    const targetHole = attackAct.initialHoles.find(
      (hole) => hole.kind === "targetChoice",
    );
    expect(targetHole?.kind).toBe("targetChoice");
    if (targetHole?.kind !== "targetChoice") return;
    const targetFills = scenarioAttackTargetFills({
      session,
      subject: attackAct.subject,
      fills: [
        {
          kind: "targetChoice",
          holeId: targetHole.holeId,
          value: horseId,
          spatialFacts: [],
        },
      ],
    });
    expect(Result.isSuccess(targetFills)).toBe(true);
    if (Result.isFailure(targetFills)) return;

    const preliminary =
      resolveBattleRuntimeSubjectWithTableD20TestCircumstances({
        session: session.battle,
        subject: attackAct.subject,
        fills: targetFills.success,
        d20TestResolutionId: scenarioD20TestResolutionId(session),
        tableD20TestCircumstanceDecisions: [],
      });
    expect(preliminary.tag).toBe("needsHoles");
    if (preliminary.tag !== "needsHoles") return;
    expect(preliminary.d20TestCircumstanceRequests).toMatchObject([
      { testKind: "attackRoll", targetId: horseId },
    ]);
    const preparation = scenarioD20TestCircumstancePreparation({
      session,
      subject: attackAct.subject,
      fills: targetFills.success,
      requests: preliminary.d20TestCircumstanceRequests,
    });
    expect(preparation.decisions).toHaveLength(1);
    expect(preparation.decisions[0]).toMatchObject({
      testKind: "attackRoll",
      source: "disadvantage",
    });

    const admitted = resolveBattleRuntimeSubjectWithTableD20TestCircumstances({
      session: session.battle,
      subject: attackAct.subject,
      fills: targetFills.success,
      d20TestResolutionId: scenarioD20TestResolutionId(session),
      tableD20TestCircumstanceDecisions: preparation.decisions,
    });
    const projected = scenarioBattleResultWithD20TestCircumstances({
      result: admitted,
      decisions: preparation.decisions,
    });
    expect(projected.tag).toBe("needsHoles");
    if (projected.tag !== "needsHoles") return;
    const attackRoll = requireBattleHoles(projected).find(
      (hole) => hole.kind === "attackRoll",
    );
    expect(attackRoll).toMatchObject({
      kind: "attackRoll",
      rollMode: "disadvantage",
    });
    if (attackRoll?.kind !== "attackRoll") return;

    const rolled = resolveBattleRuntimeSubjectWithTableD20TestCircumstances({
      session: session.battle,
      subject: attackAct.subject,
      fills: [
        ...targetFills.success,
        {
          kind: "attackRoll",
          holeId: attackRoll.holeId,
          value: {
            total: 30,
            d20TestRoll: {
              tag: "multiple",
              first: DieRollResult(18),
              second: DieRollResult(18),
              rollMode: "disadvantage",
            },
          },
        },
      ],
      d20TestResolutionId: scenarioD20TestResolutionId(session),
      tableD20TestCircumstanceDecisions: preparation.decisions,
    });
    expect(rolled.tag).toBe("needsHoles");
    if (rolled.tag === "needsHoles") {
      expect(
        requireBattleHoles(rolled).some((hole) => hole.kind === "rolledDice"),
      ).toBe(true);
    }
  }, 120_000);

  test("reconstructs an equivalent SDK successor with the same transcript lineage", async () => {
    const setup = await evaluateScenarioSetup(
      resolve(
        repoRoot,
        "scripts/raw-swarm/sdk-player/scenarios/four-way-crank-control-cycle.setup.ts",
      ),
      [],
    );
    expect(setup.tag).toBe("ready");
    if (setup.tag !== "ready") return;

    const subject = {
      tag: "action" as const,
      actorId: combatantId("brine"),
      action: "shove" as const,
    };
    const fill = {
      kind: "targetChoice" as const,
      holeId: "battle:shove:target",
      value: combatantId("rivet"),
      spatialFacts: [],
    };
    const resolveRetainedCall = () => {
      const canonicalSubject = scenarioBattleSubject(setup.session, subject);
      const projected = scenarioTableSpatialFactFills({
        session: setup.session,
        subject: canonicalSubject,
        fills: scenarioBattleFills(setup.session, canonicalSubject, [fill]),
      });
      expect(Result.isSuccess(projected)).toBe(true);
      if (Result.isFailure(projected)) return undefined;
      return resolveBattleRuntimeSubject({
        session: setup.session.battle,
        subject: canonicalSubject,
        fills: projected.success,
      });
    };
    const firstBattleResolution = resolveRetainedCall();
    const replayedBattleResolution = resolveRetainedCall();
    expect(firstBattleResolution?.tag).toBe("needsHoles");
    expect(replayedBattleResolution?.tag).toBe("needsHoles");
    if (
      firstBattleResolution?.tag !== "needsHoles" ||
      replayedBattleResolution?.tag !== "needsHoles"
    ) {
      return;
    }
    const firstSuccessor = scenarioSessionWithBattleResult(
      setup.session,
      firstBattleResolution,
    );
    const replayedSuccessor = scenarioSessionWithBattleResult(
      setup.session,
      replayedBattleResolution,
    );
    expect(Result.isSuccess(firstSuccessor)).toBe(true);
    expect(Result.isSuccess(replayedSuccessor)).toBe(true);
    if (
      Result.isFailure(firstSuccessor) ||
      Result.isFailure(replayedSuccessor)
    ) {
      return;
    }

    expect(sha256Canonical(jsonValue(replayedSuccessor.success))).toBe(
      sha256Canonical(jsonValue(firstSuccessor.success)),
    );

    const foreignContext = battleRuntimeContextFromCharacterAdmission(
      setup.session.battle.context.characters,
      setup.session.battle.context.statBlocks,
    );
    const foreignContextBattle = battleRuntimeSessionFromAdmittedContext(
      setup.session.battle.state,
      foreignContext,
    );
    expect(foreignContextBattle.context).not.toBe(setup.session.battle.context);
    expect(
      scenarioSessionWithBattleResult(
        setup.session,
        resolvedScenarioBattleFixture(foreignContextBattle),
      ),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "spatial-decision-lineage-conflict",
        decisionId: "scenario-session",
        message:
          "ScenarioSession cannot adopt an unrelated same-battle BattleRuntime session; results must follow the current runtime session directly.",
      },
    });
  });

  test("accepts a table-authored exact relation without tactical-space", async () => {
    const setup = await evaluateScenarioSetup(ADJACENT_STAT_BLOCK_SETUP, []);
    expect(setup.tag).toBe("ready");
    if (setup.tag !== "ready") return;

    const sourceId = combatantId("goblin-warrior");
    const targetId = combatantId("skeleton");
    const geometryRelation = scenarioRelation({
      session: setup.session,
      sourceId,
      targetId,
    });
    expect(geometryRelation.tag).toBe("relation");
    if (geometryRelation.tag !== "relation") return;
    const authoredDistance = scenarioDistanceFeet(
      Number(geometryRelation.relation.distanceFeet),
    );
    expect(Result.isSuccess(authoredDistance)).toBe(true);
    if (Result.isFailure(authoredDistance)) return;

    const ordinaryAttack = discoverBattleActs(setup.session.battle).find(
      ({ subject }) => subject.tag === "action" && subject.action === "attack",
    );
    expect(ordinaryAttack).toBeDefined();
    if (ordinaryAttack === undefined) return;
    const attackFrontier = resolveBattleRuntimeSubject({
      session: setup.session.battle,
      subject: ordinaryAttack.subject,
      fills: [],
    });
    expect(attackFrontier.tag).toBe("needsHoles");
    if (attackFrontier.tag !== "needsHoles") return;
    const attackTargetHole = requireBattleHoles(attackFrontier).find(
      (hole) => hole.kind === "targetChoice" && hole.attack !== undefined,
    );
    expect(attackTargetHole?.kind).toBe("targetChoice");
    if (
      attackTargetHole?.kind !== "targetChoice" ||
      attackTargetHole.attack === undefined
    ) {
      return;
    }
    const attackTarget = attackTargetHole.choices[0];
    expect(attackTarget).toBeDefined();
    if (attackTarget === undefined) return;
    const projectedAttack = scenarioAttackTargetFills({
      session: setup.session,
      subject: ordinaryAttack.subject,
      fills: [
        {
          kind: "targetChoice",
          holeId: attackTargetHole.holeId,
          value: attackTarget,
          spatialFacts: [],
        },
      ],
    });
    expect(Result.isSuccess(projectedAttack)).toBe(true);
    if (Result.isFailure(projectedAttack)) return;
    expect(projectedAttack.success).toEqual([
      expect.objectContaining({
        kind: "targetChoice",
        holeId: attackTargetHole.holeId,
        value: attackTarget,
        spatialFacts: [
          expect.objectContaining({
            kind: "attackTargetDistance",
            actorId: attackTargetHole.attack.actorId,
            targetId: attackTarget,
            distanceFeet: authoredDistance.success,
          }),
        ],
      }),
    ]);
    const playerSightOverride = scenarioAttackTargetFills({
      session: setup.session,
      subject: ordinaryAttack.subject,
      fills: [
        {
          kind: "targetChoice",
          holeId: attackTargetHole.holeId,
          value: attackTarget,
          spatialFacts: [
            {
              kind: "attackAttackerCannotSeeTarget" as const,
              attackerId: attackTargetHole.attack.actorId,
              targetId: attackTarget,
            },
            {
              kind: "attackTargetCannotSeeAttacker" as const,
              attackerId: attackTargetHole.attack.actorId,
              targetId: attackTarget,
            },
          ],
        },
      ],
    });
    expect(playerSightOverride).toMatchObject({ _tag: "Success" });
    if (Result.isSuccess(playerSightOverride)) {
      expect(playerSightOverride.success[0]?.spatialFacts).not.toEqual(
        expect.arrayContaining([
          expect.objectContaining({ kind: "attackAttackerCannotSeeTarget" }),
          expect.objectContaining({ kind: "attackTargetCannotSeeAttacker" }),
        ]),
      );
    }

    const tableRelationDecision = {
      decisionId: "table-relation",
      question: { kind: "relation" as const, sourceId, targetId },
      answer: {
        direction: geometryRelation.relation.direction,
        distanceFeet: authoredDistance.success,
        attackerCanSeeTarget: geometryRelation.relation.attackerCanSeeTarget,
        cover: geometryRelation.relation.cover,
        traversal: geometryRelation.relation.traversal,
      },
    };
    const tableSessionInput = {
      battle: setup.session.battle,
      ambientIllumination: setup.session.battlefield.ambientIllumination,
      statBlockDamageSelectionPolicy:
        setup.session.battlefield.statBlockDamageSelectionPolicy,
      environment: setup.session.battlefield.environment,
      initialRangedAttackEnemyRelationships: [],
      movementAllyRelationships: [],
      opportunityAttackEnemyRelationships: [],
      objects: [],
    } as const;
    const tableSession = createScenarioSession({
      ...tableSessionInput,
      spatial: {
        kind: "tableAuthored",
        spatialDecisions: [tableRelationDecision],
      },
    });
    expect(Result.isSuccess(tableSession)).toBe(true);
    if (Result.isFailure(tableSession)) return;

    expect(tableSession.success.battlefield.spatial).toMatchObject({
      kind: "tableAuthored",
      tableAuthoredDecisions: [
        {
          source: "tableAuthored",
          decision: { decisionId: "table-relation" },
          lineage: {
            battleId: setup.session.battle.state.battleId,
            spatialFingerprint: expect.any(String),
          },
        },
      ],
    });
    expect(Object.keys(tableSession.success.battlefield)).not.toEqual(
      expect.arrayContaining(["arena", "space"]),
    );
    expect(
      scenarioRelation({
        session: tableSession.success,
        sourceId,
        targetId,
      }),
    ).toMatchObject({
      tag: "relation",
      relation: {
        distanceFeet: geometryRelation.relation.distanceFeet,
        spatialSource: {
          kind: "tableAuthored",
          decisionId: "table-relation",
        },
      },
    });
    const unrelatedSameBattleSession = battleRuntimeSessionFromAdmittedContext(
      tableSession.success.battle.state,
      tableSession.success.battle.context,
    );
    const unrelatedSessionResult = scenarioSessionWithBattleResult(
      tableSession.success,
      resolvedScenarioBattleFixture(unrelatedSameBattleSession),
    );
    expect(unrelatedSessionResult).toMatchObject({
      _tag: "Failure",
      failure: { tag: "spatial-decision-lineage-conflict" },
    });
    if (tableSession.success.battlefield.spatial.kind === "tableAuthored") {
      const staleDecision =
        tableSession.success.battlefield.spatial.tableAuthoredDecisions[0];
      expect(staleDecision).toBeDefined();
      if (staleDecision !== undefined) {
        const staleSession = {
          ...tableSession.success,
          battlefield: {
            ...tableSession.success.battlefield,
            spatial: {
              ...tableSession.success.battlefield.spatial,
              tableAuthoredDecisions: [
                {
                  ...staleDecision,
                  lineage: {
                    ...staleDecision.lineage,
                    spatialFingerprint: scenarioTableSpatialFingerprint(
                      "stale-spatial-revision",
                    ),
                  },
                },
              ],
            },
          },
        } as ScenarioSession;
        expect(
          scenarioRelation({
            session: staleSession,
            sourceId,
            targetId,
          }),
        ).toMatchObject({
          tag: "stale-spatial-decision",
          decisionId: "table-relation",
        });
      }
    }

    const duplicateDecision = createScenarioSession({
      ...tableSessionInput,
      spatial: {
        kind: "tableAuthored",
        spatialDecisions: [
          tableRelationDecision,
          { ...tableRelationDecision, decisionId: "table-relation-duplicate" },
        ],
      },
    });
    expect(duplicateDecision).toMatchObject({
      _tag: "Failure",
      failure: {
        issues: [{ tag: "duplicate-spatial-decision" }],
      },
    });
    const contradictoryDecision = createScenarioSession({
      ...tableSessionInput,
      spatial: {
        kind: "tableAuthored",
        spatialDecisions: [
          tableRelationDecision,
          {
            ...tableRelationDecision,
            decisionId: "table-relation-contradiction",
            answer: {
              ...tableRelationDecision.answer,
              direction:
                tableRelationDecision.answer.direction === "north"
                  ? "south"
                  : "north",
            },
          },
        ],
      },
    });
    expect(contradictoryDecision).toMatchObject({
      _tag: "Failure",
      failure: {
        issues: [{ tag: "contradictory-spatial-decision" }],
      },
    });
    const malformedDecision = createScenarioSession({
      ...tableSessionInput,
      spatial: {
        kind: "tableAuthored",
        spatialDecisions: [{ ...tableRelationDecision, decisionId: "  " }],
      },
    });
    expect(malformedDecision).toMatchObject({
      _tag: "Failure",
      failure: {
        issues: [{ tag: "invalid-spatial-decision" }],
      },
    });
    const blankRelationIdentity = tableAuthoredSpatialDecision({
      ...tableRelationDecision,
      decisionId: "blank-relation-identity",
      question: { ...tableRelationDecision.question, sourceId: "" },
    });
    expect(blankRelationIdentity).toMatchObject({
      _tag: "Failure",
      failure: { tag: "invalid-spatial-decision" },
    });

    const tableRoute = [{ x: 1, y: 0 }] as const;
    const postMoveFingerprint = scenarioTableSpatialFingerprint({
      kind: "table-post-move",
      battleId: String(setup.session.battle.state.battleId),
      route: tableRoute,
    });
    const tableMovementDecision = {
      decisionId: "table-movement",
      question: {
        kind: "movementRoute" as const,
        moverId: sourceId,
        route: tableRoute,
        speedKind: "walk" as const,
      },
      answer: {
        kind: "movementRoute" as const,
        path: ordinaryMovementPath(movementFeet(5)),
        provokedOpportunityAttacks: [],
        creatureSpaceTraversal: { kind: "notRequired" as const },
        postMoveSpatialState: {
          kind: "tableAuthored" as const,
          spatialFingerprint: postMoveFingerprint,
          tableAuthoredDecisions: [],
        },
      },
    };
    const tableMovementSession = createScenarioSession({
      battle: setup.session.battle,
      spatial: {
        kind: "tableAuthored",
        spatialDecisions: [tableMovementDecision],
      },
      ambientIllumination: setup.session.battlefield.ambientIllumination,
      statBlockDamageSelectionPolicy:
        setup.session.battlefield.statBlockDamageSelectionPolicy,
      environment: setup.session.battlefield.environment,
      initialRangedAttackEnemyRelationships: [],
      movementAllyRelationships: [],
      opportunityAttackEnemyRelationships: [],
      objects: [],
    });
    expect(Result.isSuccess(tableMovementSession)).toBe(true);
    if (Result.isFailure(tableMovementSession)) return;

    const malformedMovementPath = tableAuthoredSpatialDecision({
      decisionId: "malformed-movement-path",
      question: tableMovementDecision.question,
      answer: {
        ...tableMovementDecision.answer,
        path: [{ distanceFeet: "5" }],
      },
    });
    expect(malformedMovementPath).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "invalid-spatial-decision",
        message: expect.stringContaining("nonempty path of segments"),
      },
    });
    const fractionalMovementPath = tableAuthoredSpatialDecision({
      decisionId: "fractional-movement-path",
      question: tableMovementDecision.question,
      answer: {
        ...tableMovementDecision.answer,
        path: [
          {
            distanceFeet: 2.5,
            activity: "ordinary",
            difficultTerrain: "none",
            movesCloserThroughDirectionalArea: false,
            draggedGrappledTargetIds: [],
          },
        ],
      },
    });
    expect(fractionalMovementPath).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "invalid-spatial-decision",
        message: expect.stringContaining("positive whole-foot distance"),
      },
    });
    const malformedMovementThreat = tableAuthoredSpatialDecision({
      decisionId: "malformed-movement-threat",
      question: tableMovementDecision.question,
      answer: {
        ...tableMovementDecision.answer,
        provokedOpportunityAttacks: [
          {
            reactorId: sourceId,
            procedureRef: "movement-threat-procedure",
            selection: { procedureRef: "nested-selection" },
          },
        ],
      },
    });
    expect(malformedMovementThreat).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "invalid-spatial-decision",
        message: expect.stringContaining("malformed Opportunity Attack threat"),
      },
    });
    const blankThreatReactor = tableAuthoredSpatialDecision({
      decisionId: "blank-threat-reactor",
      question: tableMovementDecision.question,
      answer: {
        ...tableMovementDecision.answer,
        provokedOpportunityAttacks: [
          { reactorId: "", procedureRef: "movement-threat-procedure" },
        ],
      },
    });
    expect(blankThreatReactor).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "invalid-spatial-decision",
        message: expect.stringContaining("malformed Opportunity Attack threat"),
      },
    });
    const characterAttackProcedureRef = battleAttackProcedureExecutionRef(
      battleAttackExecutionScopeRef(
        battleId("mixed-threat-fields"),
        sourceId,
        battleExecutionScopeOrdinal(0),
      ),
      NonNegativeInteger(0),
    );
    const mixedThreatFields = tableAuthoredSpatialDecision({
      decisionId: "mixed-threat-fields",
      question: tableMovementDecision.question,
      answer: {
        ...tableMovementDecision.answer,
        provokedOpportunityAttacks: [
          {
            reactorId: sourceId,
            procedureRef: characterAttackProcedureRef,
            attackAbility: "strength",
            attackDamageType: "slashing",
            statBlockDamageSelection: [
              {
                componentRef: {
                  kind: "baseDamageComponent",
                  ordinal: 1,
                },
                notation: "static",
              },
            ],
          },
        ],
      },
    });
    expect(mixedThreatFields).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "invalid-spatial-decision",
        message: expect.stringContaining("malformed Opportunity Attack threat"),
      },
    });
    // A "Melee or Ranged" Stat Block attack's selection names its chosen type.
    const chosenTypeThreat = (
      decisionId: string,
      threat: Readonly<Record<string, unknown>>,
    ) =>
      tableAuthoredSpatialDecision({
        decisionId,
        question: tableMovementDecision.question,
        answer: {
          ...tableMovementDecision.answer,
          provokedOpportunityAttacks: [
            { reactorId: sourceId, distanceFeet: 5, ...threat },
          ],
        },
      });
    const statBlockThreatFields = {
      procedureRef: battleStatBlockProcedureExecutionRef(
        battleStatBlockExecutionScopeRef(
          battleId("chosen-type-threat"),
          sourceId,
          battleExecutionScopeOrdinal(0),
        ),
        NonNegativeInteger(0),
      ),
      statBlockDamageSelection: [
        {
          componentRef: { kind: "baseDamageComponent", ordinal: 1 },
          notation: "static",
        },
      ],
    };
    expect(
      chosenTypeThreat("chosen-type-threat", {
        ...statBlockThreatFields,
        statBlockAttackType: "melee",
      }),
    ).toMatchObject({
      _tag: "Success",
      success: {
        answer: {
          provokedOpportunityAttacks: [
            {
              reactorId: sourceId,
              distanceFeet: 5,
              ...statBlockThreatFields,
              statBlockAttackType: "melee",
            },
          ],
        },
      },
    });
    // The Unarmed Strike of a Monk's Wild Shape form names its damage type.
    expect(
      chosenTypeThreat("chosen-damage-type-threat", {
        ...statBlockThreatFields,
        attackDamageType: "force",
      }),
    ).toMatchObject({
      _tag: "Success",
      success: {
        answer: {
          provokedOpportunityAttacks: [
            {
              reactorId: sourceId,
              distanceFeet: 5,
              ...statBlockThreatFields,
              attackDamageType: "force",
            },
          ],
        },
      },
    });
    for (const [decisionId, threat] of [
      [
        "unknown-type-threat",
        { ...statBlockThreatFields, statBlockAttackType: "thrown" },
      ],
      [
        "unknown-damage-type-threat",
        { ...statBlockThreatFields, attackDamageType: "loud" },
      ],
      [
        "character-type-threat",
        {
          procedureRef: characterAttackProcedureRef,
          attackAbility: "str",
          attackDamageType: "slashing",
          statBlockAttackType: "melee",
        },
      ],
    ] as const) {
      expect(chosenTypeThreat(decisionId, threat)).toMatchObject({
        _tag: "Failure",
        failure: {
          tag: "invalid-spatial-decision",
          message: expect.stringContaining(
            "malformed Opportunity Attack threat",
          ),
        },
      });
    }
    const threatWithSightFacts = (moverSightFacts: unknown) =>
      tableAuthoredSpatialDecision({
        decisionId: "threat-sight-facts",
        question: tableMovementDecision.question,
        answer: {
          ...tableMovementDecision.answer,
          provokedOpportunityAttacks: [
            {
              reactorId: sourceId,
              distanceFeet: 5,
              procedureRef: characterAttackProcedureRef,
              attackAbility: "str",
              attackDamageType: "slashing",
              moverSightFacts,
            },
          ],
        },
      });
    const darkSightFacts = { hasSightLine: true, illumination: "darkness" };
    expect(threatWithSightFacts(darkSightFacts)).toMatchObject({
      _tag: "Success",
      success: {
        answer: {
          provokedOpportunityAttacks: [{ moverSightFacts: darkSightFacts }],
        },
      },
    });
    expect(
      threatWithSightFacts({ ...darkSightFacts, seesMover: true }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "invalid-spatial-decision",
        message: expect.stringContaining("malformed Opportunity Attack threat"),
      },
    });
    const malformedTraversalIdentity = tableAuthoredSpatialDecision({
      decisionId: "malformed-traversal-identity",
      question: tableMovementDecision.question,
      answer: {
        ...tableMovementDecision.answer,
        creatureSpaceTraversal: {
          kind: "fact",
          value: {
            kind: "occupiedCreatureSpaceTraversal",
            occupiedSpaces: [
              { occupantId: " ", positionId: "occupied-position" },
            ],
            destination: {
              kind: "unoccupiedSpace",
              positionId: "destination-position",
            },
          },
        },
      },
    });
    expect(malformedTraversalIdentity).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "invalid-spatial-decision",
        message: expect.stringContaining("invalid occupied-space"),
      },
    });
    const malformedPostMoveFingerprint = tableAuthoredSpatialDecision({
      decisionId: "malformed-post-move-fingerprint",
      question: tableMovementDecision.question,
      answer: {
        ...tableMovementDecision.answer,
        postMoveSpatialState: {
          ...tableMovementDecision.answer.postMoveSpatialState,
          spatialFingerprint: "not-a-canonical-state-fingerprint",
        },
      },
    });
    expect(malformedPostMoveFingerprint).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "invalid-spatial-decision",
        message: expect.stringContaining("canonical table spatial fingerprint"),
      },
    });
    const trimmedProcedureRef = tableAuthoredSpatialDecision({
      decisionId: "trimmed-procedure-ref",
      question: {
        kind: "attackTarget",
        actorId: sourceId,
        targetId,
        sourceProcedureRef: ` ${String(characterAttackProcedureRef)} `,
        targetConstraint: "meleeReach",
      },
      answer: {
        direction: geometryRelation.relation.direction,
        distanceFeet: geometryRelation.relation.distanceFeet,
        attackerCanSeeTarget: geometryRelation.relation.attackerCanSeeTarget,
        cover: "none",
        traversal: geometryRelation.relation.traversal,
      },
    });
    expect(trimmedProcedureRef).toMatchObject({ _tag: "Success" });
    if (Result.isSuccess(trimmedProcedureRef)) {
      expect(trimmedProcedureRef.success.question).toMatchObject({
        sourceProcedureRef: String(characterAttackProcedureRef),
      });
    }
    const whitespaceProcedureRef = tableAuthoredSpatialDecision({
      decisionId: "whitespace-procedure-ref",
      question: {
        kind: "attackTarget",
        actorId: sourceId,
        targetId,
        sourceProcedureRef: " \t\n ",
        targetConstraint: "meleeReach",
      },
      answer: {
        direction: geometryRelation.relation.direction,
        distanceFeet: geometryRelation.relation.distanceFeet,
        attackerCanSeeTarget: geometryRelation.relation.attackerCanSeeTarget,
        cover: "none",
        traversal: geometryRelation.relation.traversal,
      },
    });
    expect(whitespaceProcedureRef).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "invalid-spatial-decision",
        message: expect.stringContaining(
          "canonical Battle procedure execution reference",
        ),
      },
    });
    if (
      tableMovementSession.success.battlefield.spatial.kind === "tableAuthored"
    ) {
      const acceptedMovement =
        tableMovementSession.success.battlefield.spatial
          .tableAuthoredDecisions[0];
      expect(acceptedMovement).toBeDefined();
      if (acceptedMovement !== undefined) {
        expect(Object.isFrozen(acceptedMovement)).toBe(true);
        expect(Object.isFrozen(acceptedMovement.decision)).toBe(true);
        expect(Object.isFrozen(acceptedMovement.decision.question.route)).toBe(
          true,
        );
        expect(Object.isFrozen(acceptedMovement.decision.answer)).toBe(true);
        if (acceptedMovement.decision.answer.kind === "movementRoute") {
          expect(
            Object.isFrozen(
              acceptedMovement.decision.answer.provokedOpportunityAttacks,
            ),
          ).toBe(true);
          expect(
            Object.isFrozen(
              acceptedMovement.decision.answer.postMoveSpatialState,
            ),
          ).toBe(true);
          expect(
            Object.isFrozen(
              acceptedMovement.decision.answer.postMoveSpatialState
                .tableAuthoredDecisions,
            ),
          ).toBe(true);
        }
      }
    }

    const duplicateDecisionIdAcrossQuestions = createScenarioSession({
      ...tableSessionInput,
      spatial: {
        kind: "tableAuthored",
        spatialDecisions: [
          tableRelationDecision,
          {
            ...tableRelationDecision,
            question: {
              kind: "relation" as const,
              sourceId: targetId,
              targetId: sourceId,
            },
          },
        ],
      },
    });
    expect(duplicateDecisionIdAcrossQuestions).toMatchObject({
      _tag: "Failure",
      failure: {
        issues: [
          {
            tag: "duplicate-spatial-decision",
            decisionId: "table-relation",
            message: expect.stringContaining("reused"),
          },
        ],
      },
    });
    const duplicateNestedDecisionId = createScenarioSession({
      ...tableSessionInput,
      spatial: {
        kind: "tableAuthored",
        spatialDecisions: [
          tableRelationDecision,
          {
            ...tableMovementDecision,
            decisionId: "table-movement-with-nested-id-reuse",
            answer: {
              ...tableMovementDecision.answer,
              postMoveSpatialState: {
                ...tableMovementDecision.answer.postMoveSpatialState,
                tableAuthoredDecisions: [tableRelationDecision],
              },
            },
          },
        ],
      },
    });
    expect(duplicateNestedDecisionId).toMatchObject({
      _tag: "Failure",
      failure: {
        issues: [
          {
            tag: "duplicate-spatial-decision",
            decisionId: "table-relation",
            message: expect.stringContaining("reused"),
          },
        ],
      },
    });

    const unknownNestedPostMoveTarget = createScenarioSession({
      battle: setup.session.battle,
      spatial: {
        kind: "tableAuthored",
        spatialDecisions: [
          {
            ...tableMovementDecision,
            decisionId: "table-movement-unknown-post-move-target",
            answer: {
              ...tableMovementDecision.answer,
              postMoveSpatialState: {
                ...tableMovementDecision.answer.postMoveSpatialState,
                tableAuthoredDecisions: [
                  {
                    ...tableRelationDecision,
                    decisionId: "nested-unknown-target",
                    question: {
                      ...tableRelationDecision.question,
                      targetId: combatantId("missing-post-move-target"),
                    },
                  },
                ],
              },
            },
          },
        ],
      },
      ambientIllumination: setup.session.battlefield.ambientIllumination,
      statBlockDamageSelectionPolicy:
        setup.session.battlefield.statBlockDamageSelectionPolicy,
      environment: setup.session.battlefield.environment,
      initialRangedAttackEnemyRelationships: [],
      movementAllyRelationships: [],
      opportunityAttackEnemyRelationships: [],
      objects: [],
    });
    expect(unknownNestedPostMoveTarget).toMatchObject({
      _tag: "Failure",
      failure: {
        issues: [
          {
            tag: "invalid-spatial-decision",
            decisionId: "table-movement-unknown-post-move-target",
            message: expect.stringContaining("missing-post-move-target"),
          },
        ],
      },
    });

    const lineageConflictSession = {
      ...tableMovementSession.success,
      lineage: {
        ...tableMovementSession.success.lineage,
        battleRuntimeSessionIdentity: `${tableMovementSession.success.lineage.battleRuntimeSessionIdentity}:foreign`,
      },
    } as ScenarioSession;
    const lineageConflictMovementPlan = planScenarioMovement({
      session: lineageConflictSession,
      subject: {
        tag: "runtimeCommand",
        actorId: sourceId,
        command: "move",
      },
      route: tableRoute,
      speedKind: "walk",
      fills: [],
    });
    expect(lineageConflictMovementPlan).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "spatial-decision-lineage-conflict",
        decisionId: "table-movement",
        question: { kind: "movementRoute", moverId: sourceId },
        message: expect.stringContaining(
          "different ScenarioSession/BattleRuntime lineage",
        ),
      },
    });

    const tableMovementPlan = planScenarioMovement({
      session: tableMovementSession.success,
      subject: {
        tag: "runtimeCommand",
        actorId: sourceId,
        command: "move",
      },
      route: tableRoute,
      speedKind: "walk",
      fills: [],
    });
    expect(tableMovementPlan).toMatchObject({
      _tag: "Success",
      success: {
        fills: [
          {
            kind: "movement",
            value: { path: [{ distanceFeet: 5, difficultTerrain: "none" }] },
          },
        ],
        session: {
          movementResolution: { kind: "tableAuthoredPending" },
        },
      },
    });
    if (Result.isFailure(tableMovementPlan)) return;
    const resolvedTableMovement = resolveBattleRuntimeSubject({
      session: tableMovementPlan.success.session.battle,
      subject: tableMovementPlan.success.subject,
      fills: tableMovementPlan.success.fills,
    });
    expect(resolvedTableMovement.tag).toBe("resolved");
    if (resolvedTableMovement.tag !== "resolved") return;
    const committedTableMovement = scenarioSessionWithBattleResult(
      tableMovementPlan.success.session,
      resolvedTableMovement,
    );
    expect(committedTableMovement).toMatchObject({
      _tag: "Success",
      success: {
        movementResolution: { kind: "idle" },
        battlefield: {
          spatial: {
            kind: "tableAuthored",
            spatialFingerprint: postMoveFingerprint,
          },
        },
      },
    });

    const mixedGeometrySpatial = {
      kind: "geometryDerived" as const,
      arena: {
        cells: [
          { x: 0, y: 0, terrain: "ordinary" as const },
          { x: 1, y: 0, terrain: "ordinary" as const },
        ],
        boundaries: [],
      },
      placements: [
        { tokenId: sourceId, coordinate: { x: 0, y: 0 } },
        { tokenId: targetId, coordinate: { x: 1, y: 0 } },
      ],
      spatialDecisions: [tableRelationDecision],
    } as ScenarioSpatialSetupInput;
    const mixedGeometry = createScenarioSession({
      ...tableSessionInput,
      spatial: mixedGeometrySpatial,
    });
    expect(mixedGeometry).toMatchObject({
      _tag: "Failure",
      failure: {
        issues: [
          {
            tag: "contradictory-spatial-decision",
            decisionId: "table-relation",
            message: expect.stringContaining("geometry-derived"),
          },
        ],
      },
    });
  }, 120_000);

  test("crosses dead and Incapacitated creature spaces without ending there", async () => {
    const setup = await evaluateScenarioSetup(ADJACENT_STAT_BLOCK_SETUP, []);
    expect(setup.tag).toBe("ready");
    if (setup.tag !== "ready") return;

    const moverId = combatantId("goblin-warrior");
    const occupantId = combatantId("skeleton");
    const occupant = setup.session.battle.state.combatants.get(occupantId);
    expect(occupant).toBeDefined();
    if (occupant === undefined) return;
    const movementSubject = {
      tag: "runtimeCommand" as const,
      actorId: moverId,
      command: "move" as const,
    };
    const scenarioWithOccupant = (
      battle: typeof setup.session.battle,
      allies: boolean = false,
    ) =>
      createScenarioSession({
        battle,
        spatial: {
          kind: "geometryDerived",
          arena: {
            cells: [0, 1, 2].map((x) => ({
              x,
              y: 0,
              terrain: "ordinary" as const,
            })),
            boundaries: [],
          },
          placements: [
            { tokenId: moverId, coordinate: { x: 0, y: 0 } },
            { tokenId: occupantId, coordinate: { x: 1, y: 0 } },
          ],
          spatialDecisions: [],
        },
        ambientIllumination: "brightLight",
        statBlockDamageSelectionPolicy: {
          preferredComponentNotation: "rolled",
        },
        environment: { overhead: { kind: "open" }, barrierHeights: [] },
        initialRangedAttackEnemyRelationships: [],
        movementAllyRelationships: allies
          ? [{ moverId, allyId: occupantId }]
          : [],
        opportunityAttackEnemyRelationships: [],
        objects: [],
      });
    const plan = (session: typeof setup.session) =>
      planScenarioMovement({
        session,
        subject: movementSubject,
        route: [
          { x: 1, y: 0 },
          { x: 2, y: 0 },
        ],
        speedKind: "walk",
        fills: [],
      });

    const liveScenario = scenarioWithOccupant(setup.session.battle);
    expect(Result.isSuccess(liveScenario)).toBe(true);
    if (Result.isFailure(liveScenario)) return;
    expect(plan(liveScenario.success)).toMatchObject({
      _tag: "Failure",
      failure: { message: expect.stringContaining("skeleton") },
    });

    const incapacitatedBattle = battleRuntimeSessionWithState(
      setup.session.battle,
      {
        ...setup.session.battle.state,
        combatants: new Map(setup.session.battle.state.combatants).set(
          occupantId,
          {
            ...occupant,
            standaloneConditions: applyCondition(
              occupant.standaloneConditions,
              "incapacitated",
            ),
          },
        ),
      },
    );
    const incapacitatedScenario = scenarioWithOccupant(incapacitatedBattle);
    expect(Result.isSuccess(incapacitatedScenario)).toBe(true);
    if (Result.isFailure(incapacitatedScenario)) return;
    const incapacitatedPlan = plan(incapacitatedScenario.success);
    expect(incapacitatedPlan).toMatchObject({
      _tag: "Success",
      success: {
        fills: [
          {
            kind: "movement",
            value: {
              path: [
                { distanceFeet: 5, difficultTerrain: "tableTerrain" },
                { distanceFeet: 5, difficultTerrain: "none" },
              ],
              creatureSpaceTraversal: {
                occupiedSpaces: [{ occupantId: "skeleton" }],
                destination: { kind: "unoccupiedSpace" },
              },
            },
          },
        ],
      },
    });
    if (Result.isSuccess(incapacitatedPlan)) {
      expect(
        resolveBattleRuntimeSubject({
          session: incapacitatedPlan.success.session.battle,
          subject: incapacitatedPlan.success.subject,
          fills: incapacitatedPlan.success.fills,
        }),
      ).toMatchObject({
        tag: "resolved",
        movements: [
          {
            movementCostFeet: 15,
            creatureSpaceTraversal: {
              occupiedSpaces: [{ occupantId: "skeleton" }],
            },
          },
        ],
      });
    }
    expect(
      planScenarioMovement({
        session: incapacitatedScenario.success,
        subject: movementSubject,
        route: [{ x: 1, y: 0 }],
        speedKind: "walk",
        fills: [],
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: { message: expect.stringContaining("cannot willingly end") },
    });

    const deadBattle = battleRuntimeSessionWithState(setup.session.battle, {
      ...setup.session.battle.state,
      combatants: new Map(setup.session.battle.state.combatants).set(
        occupantId,
        { ...occupant, hp: Hp(0) },
      ),
    });
    const deadScenario = scenarioWithOccupant(deadBattle);
    expect(Result.isSuccess(deadScenario)).toBe(true);
    if (Result.isFailure(deadScenario)) return;
    expect(plan(deadScenario.success)).toMatchObject({
      _tag: "Success",
      success: {
        fills: [
          {
            kind: "movement",
            value: {
              path: [
                { distanceFeet: 5, difficultTerrain: "none" },
                { distanceFeet: 5, difficultTerrain: "none" },
              ],
            },
          },
        ],
      },
    });
    expect(
      plan(
        scenarioWithOccupant(
          battleRuntimeSessionWithState(setup.session.battle, {
            ...setup.session.battle.state,
            combatants: new Map(setup.session.battle.state.combatants).set(
              occupantId,
              { ...occupant, size: "tiny" },
            ),
          }),
        ).pipe(Result.getOrThrow),
      ),
    ).toMatchObject({
      _tag: "Success",
      success: {
        fills: [
          {
            value: {
              path: [
                { distanceFeet: 5, difficultTerrain: "none" },
                { distanceFeet: 5, difficultTerrain: "none" },
              ],
            },
          },
        ],
      },
    });
    expect(
      plan(
        scenarioWithOccupant(setup.session.battle, true).pipe(
          Result.getOrThrow,
        ),
      ),
    ).toMatchObject({
      _tag: "Success",
      success: {
        fills: [
          {
            value: {
              path: [
                { distanceFeet: 5, difficultTerrain: "none" },
                { distanceFeet: 5, difficultTerrain: "none" },
              ],
            },
          },
        ],
      },
    });
    const deadAndIncapacitated = battleRuntimeSessionWithState(
      setup.session.battle,
      {
        ...setup.session.battle.state,
        combatants: new Map(setup.session.battle.state.combatants).set(
          occupantId,
          {
            ...occupant,
            hp: Hp(0),
            standaloneConditions: applyCondition(
              occupant.standaloneConditions,
              "incapacitated",
            ),
          },
        ),
      },
    );
    expect(
      plan(scenarioWithOccupant(deadAndIncapacitated).pipe(Result.getOrThrow)),
    ).toMatchObject({
      _tag: "Success",
      success: {
        fills: [
          {
            value: {
              path: [
                { distanceFeet: 5, difficultTerrain: "none" },
                { distanceFeet: 5, difficultTerrain: "none" },
              ],
            },
          },
        ],
      },
    });
    expect(
      planScenarioMovement({
        session: deadScenario.success,
        subject: movementSubject,
        route: [{ x: 1, y: 0 }],
        speedKind: "walk",
        fills: [],
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: { message: expect.stringContaining("corpse") },
    });
  }, 120_000);

  test("derives an ordinary Opportunity Attack threat when a visible enemy leaves reach", async () => {
    const setup = await evaluateScenarioSetup(ADJACENT_STAT_BLOCK_SETUP, []);
    expect(setup.tag).toBe("ready");
    if (setup.tag !== "ready") return;
    const moverId = combatantId("goblin-warrior");
    const reactorId = combatantId("skeleton");
    const scenarioInput = {
      battle: setup.session.battle,
      spatial: {
        kind: "geometryDerived" as const,
        arena: {
          cells: [-1, 0, 1].map((x) => ({
            x,
            y: 0,
            terrain: "ordinary" as const,
          })),
          boundaries: [],
        },
        placements: [
          { tokenId: moverId, coordinate: { x: 0, y: 0 } },
          { tokenId: reactorId, coordinate: { x: 1, y: 0 } },
        ],
        spatialDecisions: [],
      },
      ambientIllumination: "brightLight",
      statBlockDamageSelectionPolicy: { preferredComponentNotation: "rolled" },
      environment: { overhead: { kind: "open" }, barrierHeights: [] },
      initialRangedAttackEnemyRelationships: [],
      movementAllyRelationships: [],
      opportunityAttackEnemyRelationships: [{ reactorId, moverId }],
      objects: [],
    } as const;
    const scenario = createScenarioSession(scenarioInput);
    expect(Result.isSuccess(scenario)).toBe(true);
    if (Result.isFailure(scenario)) return;
    const planned = planScenarioMovement({
      session: scenario.success,
      subject: { tag: "runtimeCommand", actorId: moverId, command: "move" },
      route: [{ x: -1, y: 0 }],
      speedKind: "walk",
      fills: [],
    });
    const expectedThreats = scenarioOpportunityAttackExecutionCandidates({
      session: scenario.success,
      reactorId,
      moverId,
    }).map(({ reactorId: candidateReactorId, selection }) => ({
      reactorId: candidateReactorId,
      ...selection,
    }));
    expect(expectedThreats).toHaveLength(2);
    const staticScenario = createScenarioSession({
      ...scenarioInput,
      statBlockDamageSelectionPolicy: { preferredComponentNotation: "static" },
    });
    expect(Result.isSuccess(staticScenario)).toBe(true);
    if (Result.isSuccess(staticScenario)) {
      const staticThreats = scenarioOpportunityAttackExecutionCandidates({
        session: staticScenario.success,
        reactorId,
        moverId,
      });
      const staticStatBlockThreats = staticThreats.filter(
        ({ selection }) => selection.attackAbility === undefined,
      );
      expect(staticStatBlockThreats).not.toEqual([]);
      expect(
        staticStatBlockThreats.every(({ selection }) =>
          selectionUsesOnlyNotation(
            selection.statBlockDamageSelection,
            "static",
          ),
        ),
      ).toBe(true);
      const staticPlan = planScenarioMovement({
        session: staticScenario.success,
        subject: { tag: "runtimeCommand", actorId: moverId, command: "move" },
        route: [{ x: -1, y: 0 }],
        speedKind: "walk",
        fills: [],
      });
      expect(Result.isSuccess(staticPlan)).toBe(true);
      if (Result.isSuccess(staticPlan)) {
        const staticResolution = resolveBattleRuntimeSubject({
          session: staticPlan.success.session.battle,
          subject: staticPlan.success.subject,
          fills: staticPlan.success.fills,
        });
        expect(staticResolution).toMatchObject({
          tag: "needsHoles",
          envelope: {
            frontier: {
              kind: "interruptDecision",
              choices: expect.arrayContaining([
                expect.objectContaining({
                  kind: "nestedProcedure",
                  subject: expect.objectContaining({
                    command: "opportunityAttack",
                    statBlockDamageSelection: expect.arrayContaining([
                      expect.objectContaining({ notation: "static" }),
                    ]),
                  }),
                }),
              ]),
            },
          },
        });
      }
    }
    expect(planned).toMatchObject({
      _tag: "Success",
      success: {
        fills: [
          {
            kind: "movement",
            value: {
              provokedOpportunityAttacks: expectedThreats,
            },
          },
        ],
      },
    });
    if (Result.isFailure(planned)) return;
    const resolution = resolveBattleRuntimeSubject({
      session: planned.success.session.battle,
      subject: planned.success.subject,
      fills: planned.success.fills,
    });
    expect(resolution).toMatchObject({
      tag: "needsHoles",
      envelope: {
        frontier: {
          kind: "interruptDecision",
          trigger: "opportunityAttack",
        },
      },
    });
    if (
      resolution.tag !== "needsHoles" ||
      resolution.envelope.frontier.kind !== "interruptDecision"
    ) {
      throw new Error("Expected Opportunity Attack decision frontier.");
    }
    expect(resolution.envelope.frontier.choices).toHaveLength(
      expectedThreats.length,
    );
    expect(
      resolution.envelope.frontier.choices.map(({ subject, kind }) => ({
        reactorId: subject.reactorId,
        kind,
      })),
    ).toEqual(
      expectedThreats.map(({ reactorId: expectedReactorId }) => ({
        reactorId: expectedReactorId,
        kind: "nestedProcedure",
      })),
    );
  }, 120_000);

  test("reports every missing tactical placement at composition", async () => {
    const setup = await evaluateScenarioSetup(ADJACENT_STAT_BLOCK_SETUP, []);
    expect(setup.tag).toBe("ready");
    if (setup.tag !== "ready") return;

    const result = createScenarioSession({
      battle: setup.session.battle,
      spatial: {
        kind: "geometryDerived",
        arena: {
          cells: [
            { x: 0, y: 0, terrain: "ordinary" },
            { x: 1, y: 0, terrain: "ordinary" },
          ],
          boundaries: [],
        },
        placements: [],
        spatialDecisions: [],
      },
      ambientIllumination: "brightLight",
      statBlockDamageSelectionPolicy: { preferredComponentNotation: "rolled" },
      environment: { overhead: { kind: "open" }, barrierHeights: [] },
      initialRangedAttackEnemyRelationships: [],
      movementAllyRelationships: [],
      opportunityAttackEnemyRelationships: [],
      objects: [],
    });
    expect(Result.isFailure(result)).toBe(true);
    if (Result.isSuccess(result)) return;
    expect(result.failure.issues).toEqual([
      expect.objectContaining({
        tag: "missing-placement",
        tokenId: "goblin-warrior",
      }),
      expect.objectContaining({
        tag: "missing-placement",
        tokenId: "skeleton",
      }),
    ]);
  }, 120_000);

  test("accumulates independent arena, object, and placement issues", async () => {
    const setup = await evaluateScenarioSetup(ADJACENT_STAT_BLOCK_SETUP, []);
    expect(setup.tag).toBe("ready");
    if (setup.tag !== "ready") return;
    const collidingObjectId = battleObjectId("goblin-warrior");
    const object = {
      objectId: collidingObjectId,
      armorClass: armorClass(15),
      damageDisposition: { kind: "hitPoints" as const, hitPoints: Hp(5) },
      traversal: "blocked" as const,
      sight: "open" as const,
      interveningCover: "half" as const,
    };

    const result = createScenarioSession({
      battle: setup.session.battle,
      spatial: {
        kind: "geometryDerived",
        arena: {
          cells: [
            { x: 0, y: 0, terrain: "ordinary" },
            { x: 0, y: 0, terrain: "ordinary" },
          ],
          boundaries: [],
        },
        placements: [
          {
            tokenId: setup.session.battle.state.activeCombatantId,
            coordinate: { x: Number.NaN, y: 0 },
          },
        ],
        spatialDecisions: [],
      },
      ambientIllumination: "brightLight",
      statBlockDamageSelectionPolicy: { preferredComponentNotation: "rolled" },
      environment: { overhead: { kind: "open" }, barrierHeights: [] },
      initialRangedAttackEnemyRelationships: [],
      movementAllyRelationships: [],
      opportunityAttackEnemyRelationships: [],
      objects: [object, object],
    });
    expect(Result.isFailure(result)).toBe(true);
    if (Result.isSuccess(result)) return;
    expect(result.failure.issues.map(({ tag }) => tag)).toEqual([
      "arena-definition",
      "combatant-object-id-collision",
      "duplicate-object-id",
      "combatant-object-id-collision",
      "placement",
    ]);
  }, 120_000);

  /**
   * Every offered Stat Block attack with this choice is played as the player
   * chose it, on the turn and as a readied response. Returns the choices.
   */
  function expectChosenAttacksKept(
    session: ScenarioSession,
    choice: "statBlockAttackType" | "attackDamageType",
  ) {
    const acts = scenarioBattleActs(session);
    const attacks = acts.flatMap(({ subject }) =>
      subject.tag === "action" &&
      subject.action === "attack" &&
      subject.attackAbility === undefined &&
      subject[choice] !== undefined
        ? [subject]
        : [],
    );
    for (const attack of attacks) {
      expect(scenarioBattleSubject(session, attack)).toEqual(attack);
    }
    const ready = acts.find(
      ({ subject }) => subject.tag === "action" && subject.action === "ready",
    );
    const declaration = ready?.initialHoles.find(
      (hole) => hole.kind === "readyDeclaration",
    );
    if (ready === undefined || declaration === undefined) {
      throw new Error("Expected the Ready action.");
    }
    const responses = declaration.responseChoices.filter(
      (response) =>
        response.kind === "attack" &&
        response.selection.attackAbility === undefined &&
        response.selection[choice] !== undefined,
    );
    expect(responses).toHaveLength(attacks.length);
    for (const response of responses) {
      const fills = [
        {
          kind: "readyDeclaration" as const,
          holeId: declaration.holeId,
          value: {
            trigger: readyTriggerDescription("a target enters reach"),
            response,
          },
        },
      ];
      expect(scenarioBattleFills(session, ready.subject, fills)).toEqual(fills);
    }
    return attacks.map((attack) => attack[choice]);
  }

  test("plays a Javelin as melee or thrown, whichever the player chose", async () => {
    const directory = mkdtempSync(resolve(tmpdir(), "dnd-scenario-javelin-"));
    try {
      const setupPath = resolve(directory, "ogre-and-skeleton.setup.ts");
      writeFileSync(
        setupPath,
        readFileSync(ADJACENT_STAT_BLOCK_SETUP, "utf8").replaceAll(
          "stat_block_goblin_warrior",
          "stat_block_ogre",
        ),
      );
      const setup = await evaluateScenarioSetup(setupPath, []);
      if (setup.tag !== "ready") throw new Error(JSON.stringify(setup));
      expect(
        expectChosenAttacksKept(setup.session, "statBlockAttackType"),
      ).toEqual(["melee", "ranged"]);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  }, 120_000);

  test("plays the damage type the player chose for a form's Unarmed Strike", () => {
    const monk = wolfMonkBattle(true);
    const composed = createScenarioSession({
      battle: battleRuntimeSessionWithState(monk, assumeWolfForm(monk)),
      spatial: {
        kind: "geometryDerived",
        arena: {
          cells: [0, 1].map((x) => ({
            x,
            y: 0,
            terrain: "ordinary" as const,
          })),
          boundaries: [],
        },
        placements: [...monk.state.combatants.keys()].map((tokenId, x) => ({
          tokenId,
          coordinate: { x, y: 0 },
        })),
        spatialDecisions: [],
      },
      ambientIllumination: "brightLight",
      statBlockDamageSelectionPolicy: { preferredComponentNotation: "rolled" },
      environment: { overhead: { kind: "open" }, barrierHeights: [] },
      initialRangedAttackEnemyRelationships: [],
      movementAllyRelationships: [],
      opportunityAttackEnemyRelationships: [],
      objects: [],
    });
    if (Result.isFailure(composed)) {
      throw new Error(JSON.stringify(composed.failure));
    }
    expect(
      expectChosenAttacksKept(composed.success, "attackDamageType"),
    ).toEqual(["bludgeoning", "force"]);
  });

  test("filters canonical Total Cover before offering an attack and replays legal partial-cover choices", async () => {
    const setup = await evaluateScenarioSetup(ADJACENT_STAT_BLOCK_SETUP, []);
    if (setup.tag !== "ready") throw new Error("Expected the public setup.");
    const ranged = scenarioBattleActs(setup.session).flatMap((act) =>
      act.initialHoles.flatMap((hole) =>
        hole.kind === "targetChoice" &&
        hole.attack?.targetConstraint.kind === "rangedRange"
          ? [{ act, hole, attack: hole.attack }]
          : [],
      ),
    )[0];
    if (ranged === undefined)
      throw new Error("Expected an offered ranged attack.");
    const attackerId = ranged.attack.actorId;
    const targetId = ranged.hole.choices.find((id) => id !== attackerId);
    if (targetId === undefined) throw new Error("Expected another creature.");
    const objectId = battleObjectId("synthetic-cover-screen");
    const make = (
      cover: "none" | "half" | "three-quarters" | "total",
      x = 2,
    ) => {
      const result = createScenarioSession({
        battle: setup.session.battle,
        spatial: {
          kind: "geometryDerived",
          arena: {
            cells: Array.from({ length: x + 1 }, (_, column) => ({
              x: column,
              y: 0,
              terrain: "ordinary" as const,
            })),
            boundaries: [],
          },
          placements: [
            { tokenId: attackerId, coordinate: { x: 0, y: 0 } },
            { tokenId: objectId, coordinate: { x: 1, y: 0 } },
            { tokenId: targetId, coordinate: { x, y: 0 } },
          ],
          spatialDecisions: [],
        },
        ambientIllumination: "brightLight",
        statBlockDamageSelectionPolicy: {
          preferredComponentNotation: "rolled",
        },
        environment: { overhead: { kind: "open" }, barrierHeights: [] },
        initialRangedAttackEnemyRelationships: [
          { attackerId, enemyId: targetId },
        ],
        movementAllyRelationships: [],
        opportunityAttackEnemyRelationships: [],
        objects: [
          {
            objectId,
            armorClass: armorClass(17),
            damageDisposition: {
              kind: "hitPointsWithDamageThreshold",
              hitPoints: Hp(24),
              damageThreshold: damageAmount(6),
            },
            traversal: "blocked",
            sight: "blocked",
            interveningCover: cover,
          },
        ],
      });
      if (Result.isFailure(result))
        throw new Error(JSON.stringify(result.failure));
      return result.success;
    };
    const answer = (session: ScenarioSession) =>
      scenarioAttackTargetFills({
        session,
        subject: ranged.act.subject,
        fills: [
          {
            kind: "targetChoice",
            holeId: ranged.hole.holeId,
            value: targetId,
            spatialFacts: [
              {
                kind: "rangedAttackEnemyProximity",
                attackerId,
                procedureRef: ranged.attack.selection.procedureRef,
                enemies: [],
              },
            ],
          },
        ],
      });
    for (const cover of ["none", "half", "three-quarters", "total"] as const) {
      const session = make(cover);
      const before = sha256Canonical(jsonValue(session));
      const acts = scenarioBattleActs(session);
      const projected = acts
        .find(
          (act) =>
            JSON.stringify(act.subject) === JSON.stringify(ranged.act.subject),
        )
        ?.initialHoles.find((hole) => hole.kind === "targetChoice");
      if (projected?.kind !== "targetChoice")
        throw new Error("Expected target choices.");
      expect(projected.choices.includes(targetId)).toBe(cover !== "total");
      const selected = answer(session);
      expect(sha256Canonical(jsonValue(session))).toBe(before);
      if (cover === "total") {
        expect(selected).toEqual(
          Result.fail({
            tag: "attack-target-projection",
            message: "Target has Total Cover and cannot be targeted directly.",
          }),
        );
      } else {
        if (Result.isFailure(selected))
          throw new Error(JSON.stringify(selected.failure));
        const resolution = resolveBattleRuntimeSubject({
          session: session.battle,
          subject: ranged.act.subject,
          fills: selected.success,
        });
        expect(resolution.tag).toBe("needsHoles");
        if (resolution.tag !== "needsHoles")
          throw new Error("Expected an attack roll.");
        expect(
          requireBattleHoles(resolution).some(
            (hole) => hole.kind === "attackRoll",
          ),
        ).toBe(true);
        const replayedSession = make(cover);
        const replayed = answer(replayedSession);
        expect(replayed).toEqual(selected);
        if (Result.isFailure(replayed))
          throw new Error("Expected replayed target facts.");
        expect(
          jsonValue(
            resolveBattleRuntimeSubject({
              session: replayedSession.battle,
              subject: ranged.act.subject,
              fills: replayed.success,
            }),
          ),
        ).toEqual(jsonValue(resolution));
        expect(scenarioBattleActs(replayedSession)).toEqual(acts);
      }
    }
    // The same target can be corrected through fresh canonical geometry; no
    // caller-supplied distance/cover overrides the ScenarioSession's world.
    expect(Result.isSuccess(answer(make("half")))).toBe(true);
    const farTotal = answer(make("total", 200));
    const farOpen = answer(make("none", 200));
    expect(farTotal).toEqual(farOpen);
    if (Result.isSuccess(farTotal))
      throw new Error("Expected the range refusal.");
    expect(farTotal.failure.message).toContain("range");
  });

  test("projects object obstruction and attack facts from one scenario session", async () => {
    const setup = await evaluateScenarioSetup(ADJACENT_STAT_BLOCK_SETUP, []);
    expect(setup.tag).toBe("ready");
    if (setup.tag !== "ready") return;
    const objectId = battleObjectId("synthetic-intervening-object");
    const composed = createScenarioSession({
      battle: setup.session.battle,
      spatial: {
        kind: "geometryDerived",
        arena: {
          cells: [0, 1, 2].map((x) => ({
            x,
            y: 0,
            terrain: "ordinary" as const,
          })),
          boundaries: [],
        },
        placements: [
          {
            tokenId: combatantId("goblin-warrior"),
            coordinate: { x: 0, y: 0 },
          },
          { tokenId: objectId, coordinate: { x: 1, y: 0 } },
          { tokenId: combatantId("skeleton"), coordinate: { x: 2, y: 0 } },
        ],
        spatialDecisions: [],
      },
      ambientIllumination: "brightLight",
      statBlockDamageSelectionPolicy: { preferredComponentNotation: "rolled" },
      environment: { overhead: { kind: "open" }, barrierHeights: [] },
      initialRangedAttackEnemyRelationships: [
        {
          attackerId: combatantId("goblin-warrior"),
          enemyId: combatantId("skeleton"),
        },
      ],
      movementAllyRelationships: [],
      opportunityAttackEnemyRelationships: [],
      objects: [
        {
          objectId,
          armorClass: armorClass(17),
          damageDisposition: {
            kind: "hitPointsWithDamageThreshold",
            hitPoints: Hp(24),
            damageThreshold: damageAmount(6),
          },
          traversal: "blocked",
          sight: "blocked",
          interveningCover: "three-quarters",
        },
      ],
    });
    expect(Result.isSuccess(composed)).toBe(true);
    if (Result.isFailure(composed)) return;

    expect(
      scenarioRelation({
        session: composed.success,
        sourceId: combatantId("goblin-warrior"),
        targetId: combatantId("skeleton"),
      }),
    ).toMatchObject({
      tag: "relation",
      relation: {
        attackerCanSeeTarget: false,
        cover: "threeQuarters",
        traversal: "blocked",
      },
    });

    const attack = discoverBattleActs(composed.success.battle).find(
      ({ subject }) => subject.tag === "action" && subject.action === "attack",
    );
    expect(attack).toBeDefined();
    if (attack === undefined) return;
    const scenarioActs = scenarioBattleActs(composed.success);
    expect(scenarioActs).not.toEqual([]);
    const rawReadyAct = discoverBattleActs(composed.success.battle).find(
      ({ subject }) => subject.tag === "action" && subject.action === "ready",
    );
    const rawReadyHole = rawReadyAct?.initialHoles.find(
      (hole) => hole.kind === "readyDeclaration",
    );
    const rawStaticResponse = rawReadyHole?.responseChoices.find(
      (response) =>
        response.kind === "attack" &&
        response.selection.attackAbility === undefined &&
        selectionUsesOnlyNotation(
          response.selection.statBlockDamageSelection,
          "static",
        ) &&
        rawReadyHole.responseChoices.some(
          (candidate) =>
            candidate.kind === "attack" &&
            candidate.selection.attackAbility === undefined &&
            candidate.selection.procedureRef ===
              response.selection.procedureRef &&
            selectionUsesOnlyNotation(
              candidate.selection.statBlockDamageSelection,
              "rolled",
            ),
        ),
    );
    const scenarioReadyAct = scenarioActs.find(
      ({ subject }) => subject.tag === "action" && subject.action === "ready",
    );
    const scenarioReadyHole = scenarioReadyAct?.initialHoles.find(
      (hole) => hole.kind === "readyDeclaration",
    );
    expect(rawStaticResponse).toBeDefined();
    expect(
      scenarioReadyHole?.responseChoices.some(
        (response) =>
          response.kind === "attack" &&
          response.selection.attackAbility === undefined &&
          response.selection.procedureRef ===
            rawStaticResponse?.selection.procedureRef &&
          selectionUsesOnlyNotation(
            response.selection.statBlockDamageSelection,
            "static",
          ),
      ),
    ).toBe(false);
    if (
      rawStaticResponse !== undefined &&
      scenarioReadyAct?.subject.tag === "action" &&
      scenarioReadyAct.subject.action === "ready" &&
      scenarioReadyHole !== undefined
    ) {
      const projectedReadyFills = scenarioBattleFills(
        composed.success,
        scenarioReadyAct.subject,
        [
          {
            kind: "readyDeclaration",
            holeId: scenarioReadyHole.holeId,
            value: {
              trigger: readyTriggerDescription("a target enters reach"),
              response: rawStaticResponse,
            },
          },
        ],
      );
      const projectedReadyFill = projectedReadyFills[0];
      expect(projectedReadyFill?.kind).toBe("readyDeclaration");
      if (
        projectedReadyFill?.kind === "readyDeclaration" &&
        projectedReadyFill.value.response.kind === "attack" &&
        projectedReadyFill.value.response.selection.attackAbility === undefined
      ) {
        expect(
          selectionUsesOnlyNotation(
            projectedReadyFill.value.response.selection
              .statBlockDamageSelection,
            "rolled",
          ),
        ).toBe(true);
      }
      expect(
        resolveBattleRuntimeSubject({
          session: composed.success.battle,
          subject: scenarioReadyAct.subject,
          fills: projectedReadyFills,
        }).tag,
      ).toBe("resolved");
    }
    if (
      attack.subject.tag === "action" &&
      attack.subject.action === "attack" &&
      !("attackAbility" in attack.subject)
    ) {
      const rawStatBlockAttacks = discoverBattleActs(
        composed.success.battle,
      ).flatMap(({ subject }) =>
        subject.tag === "action" &&
        subject.action === "attack" &&
        subject.attackAbility === undefined &&
        subject.procedureRef === attack.subject.procedureRef
          ? [subject]
          : [],
      );
      expect(
        scenarioActs.some(
          ({ subject }) =>
            subject.tag === "action" &&
            subject.action === "attack" &&
            subject.procedureRef === attack.subject.procedureRef &&
            subject.attackAbility === undefined &&
            selectionUsesOnlyNotation(
              subject.statBlockDamageSelection,
              "static",
            ),
        ),
      ).toBe(false);
      const rawStaticAttack = rawStatBlockAttacks.find((subject) =>
        selectionUsesOnlyNotation(subject.statBlockDamageSelection, "static"),
      );
      expect(rawStaticAttack).toBeDefined();
      if (rawStaticAttack !== undefined) {
        const projectedAttack = scenarioBattleSubject(
          composed.success,
          rawStaticAttack,
        );
        expect(
          projectedAttack.tag === "action" &&
            projectedAttack.action === "attack" &&
            projectedAttack.attackAbility === undefined &&
            selectionUsesOnlyNotation(
              projectedAttack.statBlockDamageSelection,
              "rolled",
            ),
        ).toBe(true);
      }
    }
    const frontier = resolveBattleRuntimeSubject({
      session: composed.success.battle,
      subject: attack.subject,
      fills: [],
    });
    expect(frontier.tag).toBe("needsHoles");
    if (frontier.tag !== "needsHoles") return;
    const targetHole = requireBattleHoles(frontier).find(
      (hole) =>
        hole.kind === "targetChoice" &&
        hole.attack?.acceptsObjectTarget === true,
    );
    expect(targetHole?.kind).toBe("targetChoice");
    if (targetHole?.kind !== "targetChoice") return;
    const projected = scenarioObjectAttackFills({
      session: composed.success,
      subject: attack.subject,
      fills: [
        {
          kind: "objectTargetChoice",
          holeId: targetHole.holeId,
          value: objectId,
          spatialFacts: [],
        },
      ],
    });
    expect(Result.isSuccess(projected)).toBe(true);
    if (Result.isFailure(projected)) return;
    expect(projected.success).toEqual([
      {
        kind: "objectTargetChoice",
        holeId: targetHole.holeId,
        value: objectId,
        spatialFacts: [
          {
            kind: "attackObjectTarget",
            actorId: "goblin-warrior",
            objectId,
            range: { kind: "meleeReach" },
            attackerCanSeeObject: true,
            cover: "none",
            armorClass: 17,
            damageDisposition: {
              kind: "hitPointsWithDamageThreshold",
              hitPoints: 24,
              damageThreshold: 6,
            },
          },
        ],
      },
    ]);
  }, 120_000);

  const beaconDefenseScenarioId = "synthetic-beacon-eight-round-defense";

  test(`retains ${beaconDefenseScenarioId} setup`, async () => {
    const scenarioDirectory = resolve(
      repoRoot,
      "scripts/raw-swarm/sdk-player/scenarios",
    );
    const characters = await evaluateScenarioCharacters(
      resolve(scenarioDirectory, `${beaconDefenseScenarioId}.characters.ts`),
    );
    expect(characters.tag).toBe("ready");
    if (characters.tag !== "ready") return;
    const result = await evaluateScenarioSetup(
      resolve(scenarioDirectory, `${beaconDefenseScenarioId}.setup.ts`),
      characters.characterSheets,
    );
    expect(result).toMatchObject({
      tag: "ready",
      observation: {
        setup: "ready",
        combatantCount: 10,
        arenaCellCount: 120,
        battlefieldObjectIds: ["beacon-crystal"],
      },
    });
    if (result.tag !== "ready") return;
    expect(result.session.battle.state.combatants.size).toBe(10);
    const resultSpatial = result.session.battlefield.spatial;
    expect(resultSpatial.kind).toBe("geometryDerived");
    if (resultSpatial.kind !== "geometryDerived") return;
    expect(result.session.battlefield).toMatchObject({
      spatial: {
        kind: "geometryDerived",
        arena: { cellSizeFeet: 5 },
        space: { revision: 11 },
      },
      ambientIllumination: "brightLight",
      statBlockDamageSelectionPolicy: { preferredComponentNotation: "rolled" },
      environment: {
        overhead: { kind: "open" },
        barrierHeights: expect.any(Array),
      },
      objects: [
        {
          objectId: "beacon-crystal",
          armorClass: 15,
          damageDisposition: { kind: "hitPoints", hitPoints: 30 },
          traversal: "blocked",
          sight: "open",
          interveningCover: "half",
        },
      ],
    });
    expect(resultSpatial.arena.cells).toHaveLength(120);
    expect(resultSpatial.arena.boundaries).toHaveLength(28);
    expect(resultSpatial.space.placements).toHaveLength(11);
    expect(result.session.battlefield.environment.barrierHeights).toHaveLength(
      20,
    );
    expect(
      result.session.battlefield.environment.barrierHeights.every(
        ({ heightFeet }) => heightFeet === 15,
      ),
    ).toBe(true);

    const crystalId = result.session.battlefield.objects[0]!.objectId;
    expect(
      scenarioRelation({
        session: result.session,
        sourceId: combatantId("beacon-warden-ember"),
        targetId: crystalId,
      }),
    ).toMatchObject({
      tag: "relation",
      relation: {
        source: "beacon-warden-ember",
        target: "beacon-crystal",
        distanceFeet: 5,
        attackerCanSeeTarget: true,
        cover: "none",
        traversal: "open",
      },
    });
    expect(
      scenarioRelation({
        session: result.session,
        sourceId: combatantId("missing-scout"),
        targetId: crystalId,
      }),
    ).toEqual({
      tag: "unknown-token",
      tokenId: "missing-scout",
      message: "Scenario token missing-scout has no current placement.",
    });

    const magicMissileAct = discoverBattleActs(result.session.battle).find(
      (act) =>
        battleActSpellPresentation(act)?.invocation.procedure ===
        "repeatedDamageAllocation",
    );
    expect(magicMissileAct).toBeDefined();
    if (magicMissileAct === undefined) return;
    const magicMissileFrontier = resolveBattleRuntimeSubject({
      session: result.session.battle,
      subject: magicMissileAct.subject,
      fills: [],
    });
    expect(magicMissileFrontier.tag).toBe("needsHoles");
    if (magicMissileFrontier.tag !== "needsHoles") return;
    const allocationHole = requireBattleHoles(magicMissileFrontier).find(
      (hole) => hole.kind === "spellTargetAllocation",
    );
    expect(allocationHole?.kind).toBe("spellTargetAllocation");
    if (allocationHole?.kind !== "spellTargetAllocation") return;
    expect(allocationHole.spellTargetSpatialFactRequest).toMatchObject({
      casterId: "beacon-warden-ember",
      rangeFeet: 120,
      visibility: "requiresSight",
    });

    const forgedOccludedTarget = scenarioCreatureSpellTargetFills({
      session: result.session,
      subject: magicMissileAct.subject,
      fills: [
        {
          kind: "spellTargetAllocation",
          holeId: allocationHole.holeId,
          value: {
            allocations: [{ targetId: combatantId("wolf-3b"), count: 3 }],
          },
          spatialFacts: [
            {
              kind: "spellTarget",
              casterId: combatantId("beacon-warden-ember"),
              targetId: combatantId("wolf-3b"),
              sourceProcedureRef:
                allocationHole.spellTargetSpatialFactRequest.sourceProcedureRef,
            },
          ],
        },
      ],
    });
    expect(forgedOccludedTarget).toMatchObject({
      _tag: "Success",
      success: [
        {
          kind: "spellTargetAllocation",
          spatialFacts: [],
        },
      ],
    });
    if (Result.isFailure(forgedOccludedTarget)) return;
    expect(
      resolveBattleRuntimeSubject({
        session: result.session.battle,
        subject: magicMissileAct.subject,
        fills: forgedOccludedTarget.success,
      }).tag,
    ).toBe("invalid");

    const projectedVisibleTarget = scenarioCreatureSpellTargetFills({
      session: result.session,
      subject: magicMissileAct.subject,
      fills: [
        {
          kind: "spellTargetAllocation",
          holeId: allocationHole.holeId,
          value: {
            allocations: [
              { targetId: combatantId("beacon-warden-aegis"), count: 3 },
            ],
          },
          spatialFacts: [],
        },
      ],
    });
    expect(projectedVisibleTarget).toMatchObject({
      _tag: "Success",
      success: [
        {
          kind: "spellTargetAllocation",
          spatialFacts: [
            {
              kind: "spellTarget",
              casterId: "beacon-warden-ember",
              targetId: "beacon-warden-aegis",
            },
          ],
        },
      ],
    });
    if (Result.isFailure(projectedVisibleTarget)) return;

    const genericTargetActs = discoverBattleActs(result.session.battle);
    const scalarTargetAct = genericTargetActs.find(
      (act) =>
        battleActSpellPresentation(act)?.invocation.procedure ===
        "persistentArmorEffect",
    );
    expect(scalarTargetAct).toBeDefined();
    if (scalarTargetAct === undefined) return;
    const scalarFrontier = resolveBattleRuntimeSubject({
      session: result.session.battle,
      subject: scalarTargetAct.subject,
      fills: [],
    });
    expect(scalarFrontier.tag).toBe("needsHoles");
    if (scalarFrontier.tag !== "needsHoles") return;
    const scalarTargetHole = requireBattleHoles(scalarFrontier).find(
      (hole) => hole.kind === "targetChoice",
    );
    expect(scalarTargetHole?.kind).toBe("targetChoice");
    if (scalarTargetHole?.kind !== "targetChoice") return;
    expect(scalarTargetHole.spellTargetSpatialFactRequest).toMatchObject({
      casterId: "beacon-warden-ember",
      visibility: "notSpecifiedByProcedure",
    });

    const pointOriginAct = genericTargetActs.find(
      (act) =>
        battleActSpellPresentation(act)?.invocation.procedure ===
        "persistentAreaSaveCondition",
    );
    expect(pointOriginAct).toBeDefined();
    if (pointOriginAct === undefined) return;
    const pointOriginFrontier = resolveBattleRuntimeSubject({
      session: result.session.battle,
      subject: pointOriginAct.subject,
      fills: [],
    });
    expect(pointOriginFrontier.tag).toBe("needsHoles");
    if (pointOriginFrontier.tag !== "needsHoles") return;
    expect(
      requireBattleHoles(pointOriginFrontier).some(
        (hole) => "spellTargetSpatialFactRequest" in hole,
      ),
    ).toBe(false);

    const ordinarySpellAttackAct = genericTargetActs.find(
      (act) =>
        battleActSpellPresentation(act)?.invocation.procedure ===
        "spellAttackDamage",
    );
    expect(ordinarySpellAttackAct).toBeDefined();
    if (ordinarySpellAttackAct === undefined) return;
    const ordinarySpellAttackFrontier = resolveBattleRuntimeSubject({
      session: result.session.battle,
      subject: ordinarySpellAttackAct.subject,
      fills: [],
    });
    expect(ordinarySpellAttackFrontier.tag).toBe("needsHoles");
    if (ordinarySpellAttackFrontier.tag !== "needsHoles") return;
    const ordinaryTargetHole = requireBattleHoles(
      ordinarySpellAttackFrontier,
    ).find((hole) => hole.kind === "targetChoice");
    expect(ordinaryTargetHole?.kind).toBe("targetChoice");
    if (
      ordinaryTargetHole?.kind !== "targetChoice" ||
      ordinaryTargetHole.spellTargetSpatialFactRequest === undefined
    ) {
      return;
    }
    const ordinaryRequest = ordinaryTargetHole.spellTargetSpatialFactRequest;
    expect(ordinaryRequest).toMatchObject({
      requiresExactDistance: true,
      requiresEnemyProximityQualification: true,
    });
    const tableWithoutSpellDecision = createScenarioSession({
      battle: result.session.battle,
      spatial: { kind: "tableAuthored", spatialDecisions: [] },
      ambientIllumination: result.session.battlefield.ambientIllumination,
      statBlockDamageSelectionPolicy:
        result.session.battlefield.statBlockDamageSelectionPolicy,
      environment: {
        ...result.session.battlefield.environment,
        barrierHeights: [],
      },
      initialRangedAttackEnemyRelationships:
        result.session.battlefield.initialRangedAttackEnemyRelationships,
      movementAllyRelationships:
        result.session.battlefield.movementAllyRelationships,
      opportunityAttackEnemyRelationships:
        result.session.battlefield.opportunityAttackEnemyRelationships,
      objects: result.session.battlefield.objects,
    });
    expect(tableWithoutSpellDecision).toMatchObject({ _tag: "Success" });
    if (Result.isSuccess(tableWithoutSpellDecision)) {
      const missingSpellDecision = scenarioCreatureSpellTargetFills({
        session: tableWithoutSpellDecision.success,
        subject: ordinarySpellAttackAct.subject,
        fills: [
          {
            kind: "targetChoice",
            holeId: ordinaryTargetHole.holeId,
            value: ordinaryTargetHole.choices[0]!,
            spatialFacts: [],
          },
        ],
      });
      expect(missingSpellDecision).toMatchObject({
        _tag: "Failure",
        failure: {
          tag: "spell-target-projection",
          message: expect.stringContaining("requires a Table-authored"),
        },
      });
    }
    const forgedOrdinaryTarget = scenarioCreatureSpellTargetFills({
      session: result.session,
      subject: ordinarySpellAttackAct.subject,
      fills: [
        {
          kind: "targetChoice",
          holeId: ordinaryTargetHole.holeId,
          value: combatantId("wolf-3b"),
          spatialFacts: [
            {
              kind: "spellTarget",
              casterId: ordinaryRequest.casterId,
              targetId: combatantId("wolf-3b"),
              sourceProcedureRef: ordinaryRequest.sourceProcedureRef,
            },
          ],
        },
      ],
    });
    expect(forgedOrdinaryTarget).toMatchObject({
      _tag: "Success",
      success: [
        {
          kind: "targetChoice",
          spatialFacts: [],
        },
      ],
    });
    if (Result.isFailure(forgedOrdinaryTarget)) return;

    const visibleOrdinaryTarget = ordinaryTargetHole.choices.find(
      (targetId) => {
        const relation = scenarioRelation({
          session: result.session,
          sourceId: ordinaryRequest.casterId,
          targetId,
        });
        return (
          relation.tag === "relation" &&
          relation.relation.cover !== "total" &&
          Number(relation.relation.distanceFeet) <=
            Number(ordinaryRequest.rangeFeet)
        );
      },
    );
    expect(visibleOrdinaryTarget).toBeDefined();
    if (visibleOrdinaryTarget === undefined) return;
    const visibleRelation = scenarioRelation({
      session: result.session,
      sourceId: ordinaryRequest.casterId,
      targetId: visibleOrdinaryTarget,
    });
    expect(visibleRelation.tag).toBe("relation");
    if (visibleRelation.tag !== "relation") return;
    const staleSpellDecisionSession = createScenarioSession({
      battle: result.session.battle,
      spatial: {
        kind: "tableAuthored",
        spatialDecisions: [
          {
            decisionId: "stale-spell-projection",
            question: {
              kind: "spellTarget" as const,
              casterId: ordinaryRequest.casterId,
              targetId: visibleOrdinaryTarget,
              sourceProcedureRef: ordinaryRequest.sourceProcedureRef,
            },
            answer: {
              direction: visibleRelation.relation.direction,
              distanceFeet: visibleRelation.relation.distanceFeet,
              attackerCanSeeTarget:
                visibleRelation.relation.attackerCanSeeTarget,
              cover: visibleRelation.relation.cover,
              traversal: visibleRelation.relation.traversal,
            },
          },
        ],
      },
      ambientIllumination: result.session.battlefield.ambientIllumination,
      statBlockDamageSelectionPolicy:
        result.session.battlefield.statBlockDamageSelectionPolicy,
      environment: {
        ...result.session.battlefield.environment,
        barrierHeights: [],
      },
      initialRangedAttackEnemyRelationships:
        result.session.battlefield.initialRangedAttackEnemyRelationships,
      movementAllyRelationships:
        result.session.battlefield.movementAllyRelationships,
      opportunityAttackEnemyRelationships:
        result.session.battlefield.opportunityAttackEnemyRelationships,
      objects: result.session.battlefield.objects,
    });
    expect(staleSpellDecisionSession).toMatchObject({ _tag: "Success" });
    if (Result.isSuccess(staleSpellDecisionSession)) {
      const spatial = staleSpellDecisionSession.success.battlefield.spatial;
      expect(spatial.kind).toBe("tableAuthored");
      if (spatial.kind === "tableAuthored") {
        const staleDecision = spatial.tableAuthoredDecisions[0];
        expect(staleDecision).toBeDefined();
        if (staleDecision !== undefined) {
          const staleSession = {
            ...staleSpellDecisionSession.success,
            battlefield: {
              ...staleSpellDecisionSession.success.battlefield,
              spatial: {
                ...spatial,
                tableAuthoredDecisions: [
                  {
                    ...staleDecision,
                    lineage: {
                      ...staleDecision.lineage,
                      spatialFingerprint: scenarioTableSpatialFingerprint(
                        "stale-spell-spatial-revision",
                      ),
                    },
                  },
                ],
              },
            },
          } as ScenarioSession;
          const staleSpellProjection = scenarioCreatureSpellTargetFills({
            session: staleSession,
            subject: ordinarySpellAttackAct.subject,
            fills: [
              {
                kind: "targetChoice",
                holeId: ordinaryTargetHole.holeId,
                value: visibleOrdinaryTarget,
                spatialFacts: [],
              },
            ],
          });
          expect(staleSpellProjection).toMatchObject({
            _tag: "Failure",
            failure: {
              tag: "spell-target-projection",
              message: expect.stringContaining("stale"),
            },
          });
        }
      }
    }
    const mismatchedSpellDecision = createScenarioSession({
      battle: result.session.battle,
      spatial: {
        kind: "tableAuthored",
        spatialDecisions: [
          {
            decisionId: "mismatched-spell-procedure",
            question: {
              kind: "spellTarget" as const,
              casterId: ordinaryRequest.casterId,
              targetId: visibleOrdinaryTarget,
              sourceProcedureRef: battleProcedureExecutionRef(
                battleStatBlockExecutionScopeRef(
                  battleId("mismatched-spell-procedure"),
                  ordinaryRequest.casterId,
                  battleExecutionScopeOrdinal(0),
                ),
                NonNegativeInteger(0),
              ),
            },
            answer: {
              direction: visibleRelation.relation.direction,
              distanceFeet: visibleRelation.relation.distanceFeet,
              attackerCanSeeTarget:
                visibleRelation.relation.attackerCanSeeTarget,
              cover: visibleRelation.relation.cover,
              traversal: visibleRelation.relation.traversal,
            },
          },
        ],
      },
      ambientIllumination: result.session.battlefield.ambientIllumination,
      statBlockDamageSelectionPolicy:
        result.session.battlefield.statBlockDamageSelectionPolicy,
      environment: {
        ...result.session.battlefield.environment,
        barrierHeights: [],
      },
      initialRangedAttackEnemyRelationships:
        result.session.battlefield.initialRangedAttackEnemyRelationships,
      movementAllyRelationships:
        result.session.battlefield.movementAllyRelationships,
      opportunityAttackEnemyRelationships:
        result.session.battlefield.opportunityAttackEnemyRelationships,
      objects: result.session.battlefield.objects,
    });
    expect(mismatchedSpellDecision).toMatchObject({ _tag: "Success" });
    if (Result.isSuccess(mismatchedSpellDecision)) {
      const mismatchedProjection = scenarioCreatureSpellTargetFills({
        session: mismatchedSpellDecision.success,
        subject: ordinarySpellAttackAct.subject,
        fills: [
          {
            kind: "targetChoice",
            holeId: ordinaryTargetHole.holeId,
            value: visibleOrdinaryTarget,
            spatialFacts: [],
          },
        ],
      });
      expect(mismatchedProjection).toMatchObject({
        _tag: "Failure",
        failure: {
          tag: "spell-target-projection",
          message: expect.stringContaining("requires a Table-authored"),
        },
      });
    }
    const unqualifiedSpellTarget = scenarioCreatureSpellTargetFills({
      session: result.session,
      subject: ordinarySpellAttackAct.subject,
      fills: [
        {
          kind: "targetChoice",
          holeId: ordinaryTargetHole.holeId,
          value: visibleOrdinaryTarget,
          spatialFacts: [],
        },
      ],
    });
    expect(unqualifiedSpellTarget).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "spell-target-projection",
        message: expect.stringContaining("rangedAttackEnemyProximity"),
      },
    });
    if (Result.isFailure(unqualifiedSpellTarget)) {
      expect(unqualifiedSpellTarget.failure.message).toContain(
        "requiresEnemyProximityQualification is true",
      );
      expect(unqualifiedSpellTarget.failure.message).toContain(
        String(ordinaryRequest.casterId),
      );
      expect(unqualifiedSpellTarget.failure.message).toContain(
        String(ordinaryRequest.sourceProcedureRef),
      );
    }
    const enemyRelation = scenarioRelation({
      session: result.session,
      sourceId: combatantId("wolf-3b"),
      targetId: ordinaryRequest.casterId,
    });
    expect(enemyRelation.tag).toBe("relation");
    if (enemyRelation.tag !== "relation") return;
    const qualification = {
      kind: "rangedAttackEnemyProximity" as const,
      attackerId: ordinaryRequest.casterId,
      procedureRef: ordinaryRequest.sourceProcedureRef,
      enemies: [
        {
          enemyId: combatantId("wolf-3b"),
          distanceFeet: movementFeet(
            Number(enemyRelation.relation.distanceFeet),
          ),
          enemyCanSeeAttacker: enemyRelation.relation.attackerCanSeeTarget,
        },
      ],
    };
    const qualifiedTargetFill = {
      kind: "targetChoice" as const,
      holeId: ordinaryTargetHole.holeId,
      value: visibleOrdinaryTarget,
      spatialFacts: [qualification],
    };
    const qualifiedProjection = scenarioCreatureSpellTargetFills({
      session: result.session,
      subject: ordinarySpellAttackAct.subject,
      fills: [qualifiedTargetFill],
    });
    expect(qualifiedProjection).toMatchObject({
      _tag: "Success",
      success: [
        {
          kind: "targetChoice",
          spatialFacts: [
            qualification,
            {
              kind: "spellTarget",
              casterId: ordinaryRequest.casterId,
              targetId: visibleOrdinaryTarget,
              sourceProcedureRef: ordinaryRequest.sourceProcedureRef,
              distanceFeet: movementFeet(
                Number(visibleRelation.relation.distanceFeet),
              ),
            },
          ],
        },
      ],
    });
    if (Result.isSuccess(qualifiedProjection)) {
      expect(qualifiedProjection.success[0]).toHaveProperty(
        "spatialFacts.0",
        qualification,
      );
      expect(
        resolveBattleRuntimeSubject({
          session: result.session.battle,
          subject: ordinarySpellAttackAct.subject,
          fills: qualifiedProjection.success,
        }).tag,
      ).toBe("needsHoles");
    }
    for (const spatialFacts of [
      [{ ...qualification, attackerId: combatantId("wolf-3b") }],
      [
        {
          ...qualification,
          procedureRef: battleProcedureExecutionRef(
            battleStatBlockExecutionScopeRef(
              battleId("stale-enemy-qualification"),
              ordinaryRequest.casterId,
              battleExecutionScopeOrdinal(0),
            ),
            NonNegativeInteger(0),
          ),
        },
      ],
      [qualification, qualification],
    ]) {
      expect(
        scenarioCreatureSpellTargetFills({
          session: result.session,
          subject: ordinarySpellAttackAct.subject,
          fills: [{ ...qualifiedTargetFill, spatialFacts }],
        }),
      ).toMatchObject({
        _tag: "Failure",
        failure: {
          tag: "spell-target-projection",
          message: expect.stringContaining("Supply exactly one"),
        },
      });
    }
    const damaged = scenarioSessionWithBattleResult(
      result.session,
      resolvedScenarioBattleFixture(result.session.battle, [
        crystalDamageFixture(crystalId, damageAmount(8), Hp(30), Hp(22)),
        crystalDamageFixture(crystalId, damageAmount(22), Hp(22), Hp(0)),
      ]),
    );
    expect(Result.isSuccess(damaged)).toBe(true);
    if (Result.isSuccess(damaged)) {
      expect(damaged.success.battlefield.objects[0]?.damageDisposition).toEqual(
        {
          kind: "hitPoints",
          hitPoints: 0,
        },
      );
      expect(result.session.battlefield.objects[0]?.damageDisposition).toEqual({
        kind: "hitPoints",
        hitPoints: 30,
      });
      expect(
        scenarioRelation({
          session: damaged.success,
          sourceId: combatantId("beacon-warden-ember"),
          targetId: crystalId,
        }),
      ).toMatchObject({
        tag: "relation",
        relation: {
          distanceFeet: 5,
          attackerCanSeeTarget: true,
          cover: "none",
        },
      });
    }

    const staleDamage = scenarioSessionWithBattleResult(
      result.session,
      resolvedScenarioBattleFixture(result.session.battle, [
        crystalDamageFixture(crystalId, damageAmount(1), Hp(22), Hp(21)),
      ]),
    );
    expect(staleDamage).toMatchObject({
      _tag: "Failure",
      failure: { tag: "object-damage-state-conflict" },
    });
    expect(
      resultSpatial.arena.cells
        .filter(({ terrain }) => terrain === "difficult")
        .map(({ coordinate }) => `${coordinate.x},${coordinate.y}`),
    ).toEqual(["8,3", "8,4", "13,3", "13,4"]);
    expect(
      Object.fromEntries(
        resultSpatial.space.placements.map(({ token, coordinate }) => [
          token,
          `${coordinate.x},${coordinate.y}`,
        ]),
      ),
    ).toEqual({
      "beacon-crystal": "11,3",
      "beacon-warden-aegis": "12,2",
      "beacon-warden-arc": "12,5",
      "beacon-warden-ember": "10,2",
      "beacon-warden-veil": "10,5",
      "goblin-warrior-2c": "2,3",
      "goblin-warrior-2d": "2,4",
      "goblin-warrior-5c": "5,3",
      "goblin-warrior-5d": "5,4",
      "wolf-3b": "3,2",
      "wolf-3e": "3,5",
    });
    const twoThreatMoverId = combatantId("beacon-warden-ember");
    const twoThreatReactorIds = [
      combatantId("beacon-warden-veil"),
      combatantId("beacon-warden-aegis"),
    ] as const;
    const reservedPlacements = new Map([
      [String(twoThreatMoverId), { x: 1, y: 1 }],
      [String(twoThreatReactorIds[0]), { x: 1, y: 0 }],
      [String(twoThreatReactorIds[1]), { x: 2, y: 1 }],
    ]);
    const remainingCoordinates = [
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 3, y: 0 },
      { x: 0, y: 1 },
      { x: 3, y: 1 },
      { x: 1, y: 2 },
      { x: 2, y: 2 },
    ];
    let remainingCoordinateIndex = 0;
    const twoThreatPlacements = [
      ...result.session.battle.state.combatants.keys(),
    ].map((tokenId) => {
      const reserved = reservedPlacements.get(String(tokenId));
      if (reserved !== undefined) return { tokenId, coordinate: reserved };
      const coordinate = remainingCoordinates[remainingCoordinateIndex];
      remainingCoordinateIndex += 1;
      if (coordinate === undefined) {
        throw new Error("Expected a tactical placement for every combatant.");
      }
      return { tokenId, coordinate };
    });
    const twoThreatArena = {
      cells: [0, 1, 2].flatMap((y) =>
        [0, 1, 2, 3].map((x) => ({
          x,
          y,
          terrain: "ordinary" as const,
        })),
      ),
      boundaries: [],
    };
    const twoThreatInput = {
      battle: result.session.battle,
      spatial: {
        kind: "geometryDerived" as const,
        arena: twoThreatArena,
        placements: twoThreatPlacements,
        spatialDecisions: [],
      },
      ambientIllumination: "brightLight" as const,
      statBlockDamageSelectionPolicy: { preferredComponentNotation: "rolled" },
      environment: { overhead: { kind: "open" }, barrierHeights: [] },
      initialRangedAttackEnemyRelationships: [],
      movementAllyRelationships: [],
      opportunityAttackEnemyRelationships: twoThreatReactorIds.map(
        (reactorId) => ({ reactorId, moverId: twoThreatMoverId }),
      ),
      objects: [],
    } as const;
    const twoThreatScenario = createScenarioSession(twoThreatInput);
    expect(Result.isSuccess(twoThreatScenario)).toBe(true);
    if (Result.isFailure(twoThreatScenario)) return;
    const twoThreatPlan = planScenarioMovement({
      session: twoThreatScenario.success,
      subject: {
        tag: "runtimeCommand",
        actorId: twoThreatMoverId,
        command: "move",
      },
      route: [{ x: 0, y: 2 }],
      speedKind: "walk",
      fills: [],
    });
    expect(Result.isSuccess(twoThreatPlan)).toBe(true);
    const expectedThreats = twoThreatReactorIds.flatMap((reactorId) =>
      scenarioOpportunityAttackExecutionCandidates({
        session: twoThreatScenario.success,
        reactorId,
        moverId: twoThreatMoverId,
      }).map(({ reactorId: candidateReactorId, selection }) => ({
        reactorId: candidateReactorId,
        distanceFeet: movementFeet(5),
        moverSightFacts: { hasSightLine: true, illumination: "brightLight" },
        ...selection,
      })),
    );
    if (Result.isSuccess(twoThreatPlan)) {
      const movementFill = twoThreatPlan.success.fills[0];
      expect(movementFill?.kind).toBe("movement");
      if (movementFill?.kind !== "movement") return;
      expect(expectedThreats).toHaveLength(4);
      expect(movementFill.value.provokedOpportunityAttacks).toEqual(
        expectedThreats,
      );
    }
    const knownThreat = expectedThreats[0];
    expect(knownThreat).toBeDefined();
    if (knownThreat === undefined) return;
    const unknownTableMovementThreat = createScenarioSession({
      ...twoThreatInput,
      spatial: {
        kind: "tableAuthored",
        spatialDecisions: [
          {
            decisionId: "table-movement-unknown-threat-reactor",
            question: {
              kind: "movementRoute" as const,
              moverId: twoThreatMoverId,
              route: [{ x: 0, y: 2 }],
              speedKind: "walk" as const,
            },
            answer: {
              kind: "movementRoute" as const,
              path: ordinaryMovementPath(movementFeet(5)),
              provokedOpportunityAttacks: [
                {
                  ...knownThreat,
                  reactorId: combatantId("missing-threat-reactor"),
                },
              ],
              creatureSpaceTraversal: { kind: "notRequired" as const },
              postMoveSpatialState: {
                kind: "tableAuthored" as const,
                spatialFingerprint: scenarioTableSpatialFingerprint({
                  kind: "unknown-threat-post-move",
                }),
                tableAuthoredDecisions: [],
              },
            },
          },
        ],
      },
      opportunityAttackEnemyRelationships: [],
    });
    expect(unknownTableMovementThreat).toMatchObject({
      _tag: "Failure",
      failure: {
        issues: [
          {
            tag: "invalid-spatial-decision",
            decisionId: "table-movement-unknown-threat-reactor",
            message: expect.stringContaining("missing-threat-reactor"),
          },
        ],
      },
    });
    const invalidRelationshipCases = [
      {
        expectedTag: "unknown-opportunity-attack-enemy-relationship-combatant",
        relationships: [
          {
            reactorId: combatantId("unknown-reactor"),
            moverId: twoThreatMoverId,
          },
        ],
      },
      {
        expectedTag: "self-opportunity-attack-enemy-relationship",
        relationships: [
          { reactorId: twoThreatMoverId, moverId: twoThreatMoverId },
        ],
      },
      {
        expectedTag: "duplicate-opportunity-attack-enemy-relationship",
        relationships: [
          { reactorId: twoThreatReactorIds[0], moverId: twoThreatMoverId },
          { reactorId: twoThreatReactorIds[0], moverId: twoThreatMoverId },
        ],
      },
    ] as const;
    for (const relationshipCase of invalidRelationshipCases) {
      expect(
        createScenarioSession({
          ...twoThreatInput,
          opportunityAttackEnemyRelationships: relationshipCase.relationships,
        }),
      ).toMatchObject({
        _tag: "Failure",
        failure: {
          issues: [{ tag: relationshipCase.expectedTag }],
        },
      });
    }
    const reverseRelationshipScenario = createScenarioSession({
      ...twoThreatInput,
      opportunityAttackEnemyRelationships: [
        {
          reactorId: twoThreatMoverId,
          moverId: twoThreatReactorIds[0],
        },
      ],
    });
    expect(Result.isSuccess(reverseRelationshipScenario)).toBe(true);
    if (Result.isSuccess(reverseRelationshipScenario)) {
      const reversePlan = planScenarioMovement({
        session: reverseRelationshipScenario.success,
        subject: {
          tag: "runtimeCommand",
          actorId: twoThreatMoverId,
          command: "move",
        },
        route: [{ x: 0, y: 2 }],
        speedKind: "walk",
        fills: [],
      });
      expect(reversePlan).toMatchObject({
        _tag: "Success",
        success: {
          fills: [{ value: { provokedOpportunityAttacks: [] } }],
        },
      });
    }
    const blockedSightScenario = createScenarioSession({
      ...twoThreatInput,
      spatial: {
        ...twoThreatInput.spatial,
        arena: {
          ...twoThreatArena,
          boundaries: [
            {
              between: [
                { x: 1, y: 0 },
                { x: 1, y: 1 },
              ] as const,
              traversal: "open" as const,
              sight: "blocked" as const,
              cover: { kind: "intervening" as const, degree: "total" as const },
            },
          ],
        },
      },
      opportunityAttackEnemyRelationships: [
        { reactorId: twoThreatReactorIds[0], moverId: twoThreatMoverId },
      ],
    });
    expect(Result.isSuccess(blockedSightScenario)).toBe(true);
    if (Result.isSuccess(blockedSightScenario)) {
      expect(
        planScenarioMovement({
          session: blockedSightScenario.success,
          subject: {
            tag: "runtimeCommand",
            actorId: twoThreatMoverId,
            command: "move",
          },
          route: [{ x: 0, y: 2 }],
          speedKind: "walk",
          fills: [],
        }),
      ).toMatchObject({
        _tag: "Success",
        success: { fills: [{ value: { provokedOpportunityAttacks: [] } }] },
      });
    }
    const dimScenario = createScenarioSession({
      ...twoThreatInput,
      ambientIllumination: "dimLight",
      statBlockDamageSelectionPolicy: { preferredComponentNotation: "rolled" },
    });
    expect(Result.isSuccess(dimScenario)).toBe(true);
    if (Result.isSuccess(dimScenario)) {
      expect(
        planScenarioMovement({
          session: dimScenario.success,
          subject: {
            tag: "runtimeCommand",
            actorId: twoThreatMoverId,
            command: "move",
          },
          route: [{ x: 0, y: 2 }],
          speedKind: "walk",
          fills: [],
        }),
      ).toMatchObject({
        _tag: "Failure",
        failure: { message: expect.stringContaining("bright-light") },
      });
    }
    const largeReactor = result.session.battle.state.combatants.get(
      twoThreatReactorIds[0],
    );
    expect(largeReactor).toBeDefined();
    if (largeReactor === undefined) return;
    const largeScenario = createScenarioSession({
      ...twoThreatInput,
      battle: battleRuntimeSessionWithState(result.session.battle, {
        ...result.session.battle.state,
        combatants: new Map(result.session.battle.state.combatants).set(
          twoThreatReactorIds[0],
          { ...largeReactor, size: "large" },
        ),
      }),
      opportunityAttackEnemyRelationships: [
        { reactorId: twoThreatReactorIds[0], moverId: twoThreatMoverId },
      ],
    });
    expect(Result.isSuccess(largeScenario)).toBe(true);
    if (Result.isSuccess(largeScenario)) {
      expect(
        planScenarioMovement({
          session: largeScenario.success,
          subject: {
            tag: "runtimeCommand",
            actorId: twoThreatMoverId,
            command: "move",
          },
          route: [{ x: 0, y: 2 }],
          speedKind: "walk",
          fills: [],
        }),
      ).toMatchObject({
        _tag: "Failure",
        failure: { message: expect.stringContaining("Small or Medium") },
      });
    }
    expect(
      planScenarioMovement({
        session: twoThreatScenario.success,
        subject: {
          tag: "runtimeCommand",
          actorId: twoThreatMoverId,
          command: "move",
        },
        route: [
          { x: 0, y: 2 },
          { x: 1, y: 1 },
          { x: 0, y: 2 },
        ],
        speedKind: "walk",
        fills: [],
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: { message: expect.stringContaining("more than once") },
    });
    const moveSubject = {
      tag: "runtimeCommand" as const,
      actorId: combatantId("beacon-warden-ember"),
      command: "move" as const,
    };
    const plannedMove = planScenarioMovement({
      session: result.session,
      subject: moveSubject,
      route: [{ x: 9, y: 2 }],
      speedKind: "walk",
      fills: [],
    });
    expect(Result.isSuccess(plannedMove)).toBe(true);
    if (Result.isSuccess(plannedMove)) {
      expect(plannedMove.success.fills[0]).toMatchObject({
        kind: "movement",
        value: { path: [{ distanceFeet: 5, difficultTerrain: "none" }] },
      });
      const pendingAfterNoMovement = scenarioSessionWithBattleResult(
        plannedMove.success.session,
        resolvedScenarioBattleFixture(plannedMove.success.session.battle),
      );
      expect(pendingAfterNoMovement).toMatchObject({
        _tag: "Success",
        success: {
          movementResolution: { kind: "geometryDerivedPending" },
          battlefield: {
            spatial: { kind: "geometryDerived", space: { revision: 11 } },
          },
        },
      });
      if (Result.isSuccess(pendingAfterNoMovement)) {
        const resumed = continueScenarioMovement({
          session: pendingAfterNoMovement.success,
          fills: [
            {
              kind: "rolledDice",
              holeId: "battle:spike-growth-movement-damage",
              value: [{ results: [DieRollResult(3)] }],
            },
          ],
        });
        expect(resumed).toMatchObject({
          _tag: "Success",
          success: {
            subject: moveSubject,
            fills: [
              {
                kind: "movement",
                value: {
                  path: [{ distanceFeet: 5, difficultTerrain: "none" }],
                },
              },
              {
                kind: "rolledDice",
                holeId: "battle:spike-growth-movement-damage",
              },
            ],
            session: {
              movementResolution: { kind: "geometryDerivedPending" },
              battlefield: {
                spatial: { kind: "geometryDerived", space: { revision: 11 } },
              },
            },
          },
        });
      }
      const battleMove = resolveBattleRuntimeSubject({
        session: plannedMove.success.session.battle,
        subject: moveSubject,
        fills: plannedMove.success.fills,
      });
      expect(battleMove).toMatchObject({
        tag: "resolved",
        movements: [{ moverId: "beacon-warden-ember", movementCostFeet: 5 }],
      });
      if (battleMove.tag === "resolved") {
        const moved = scenarioSessionWithBattleResult(
          plannedMove.success.session,
          battleMove,
        );
        expect(Result.isSuccess(moved)).toBe(true);
        if (Result.isSuccess(moved)) {
          expect(
            scenarioRelation({
              session: moved.success,
              sourceId: moveSubject.actorId,
              targetId: crystalId,
            }),
          ).toMatchObject({
            tag: "relation",
            relation: { distanceFeet: 10 },
          });
          expect(resultSpatial.space.revision).toBe(11);
          const movedSpatial = moved.success.battlefield.spatial;
          expect(movedSpatial.kind).toBe("geometryDerived");
          if (movedSpatial.kind !== "geometryDerived") return;
          expect(movedSpatial.space.revision).toBe(12);
        }
      }
    }
    const blockedByCrystal = planScenarioMovement({
      session: result.session,
      subject: moveSubject,
      route: [{ x: 11, y: 3 }],
      speedKind: "walk",
      fills: [],
    });
    expect(blockedByCrystal).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "scenario-movement-rejected",
        message: expect.stringContaining("beacon-crystal"),
      },
    });
    const difficultTerrain = planScenarioMovement({
      session: result.session,
      subject: moveSubject,
      route: [
        { x: 9, y: 2 },
        { x: 8, y: 3 },
      ],
      speedKind: "walk",
      fills: [],
    });
    expect(difficultTerrain).toMatchObject({
      _tag: "Success",
      success: {
        fills: [
          {
            kind: "movement",
            value: {
              path: [
                { distanceFeet: 5, difficultTerrain: "none" },
                { distanceFeet: 5, difficultTerrain: "tableTerrain" },
              ],
            },
          },
        ],
      },
    });
    const totalCoverBoundaries = resultSpatial.arena.boundaries.filter(
      ({ cover }) => cover.kind === "intervening" && cover.degree === "total",
    );
    const barricadeBoundaries = resultSpatial.arena.boundaries.filter(
      ({ cover }) =>
        cover.kind === "protected-occupant" && cover.degree === "half",
    );
    expect(totalCoverBoundaries).toHaveLength(20);
    expect(barricadeBoundaries).toHaveLength(8);
    expect(barricadeBoundaries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          between: [
            expect.objectContaining({ x: 7, y: 3 }),
            expect.objectContaining({ x: 8, y: 3 }),
          ],
          traversal: "open",
          sight: "open",
          cover: expect.objectContaining({
            kind: "protected-occupant",
            protectedCell: expect.objectContaining({ x: 8, y: 3 }),
          }),
        }),
        expect.objectContaining({
          between: [
            expect.objectContaining({ x: 13, y: 4 }),
            expect.objectContaining({ x: 14, y: 4 }),
          ],
          traversal: "open",
          sight: "open",
          cover: expect.objectContaining({
            kind: "protected-occupant",
            protectedCell: expect.objectContaining({ x: 13, y: 4 }),
          }),
        }),
      ]),
    );
    expect(totalCoverBoundaries).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          between: [
            expect.objectContaining({ x: 6, y: 3 }),
            expect.objectContaining({ x: 7, y: 3 }),
          ],
        }),
      ]),
    );
  }, 120_000);

  test("projects Table-authored attack, spell, and object decisions deterministically", async () => {
    const scenarioDirectory = resolve(
      repoRoot,
      "scripts/raw-swarm/sdk-player/scenarios",
    );
    const characters = await evaluateScenarioCharacters(
      resolve(
        scenarioDirectory,
        "synthetic-beacon-eight-round-defense.characters.ts",
      ),
    );
    expect(characters.tag).toBe("ready");
    if (characters.tag !== "ready") return;
    const result = await evaluateScenarioSetup(
      resolve(
        scenarioDirectory,
        "synthetic-beacon-eight-round-defense.setup.ts",
      ),
      characters.characterSheets,
    );
    expect(result.tag).toBe("ready");
    if (result.tag !== "ready") return;
    const geometrySession = result.session;
    const crystalId = battleObjectId("beacon-crystal");
    const attackActs = discoverBattleActs(geometrySession.battle).filter(
      ({ subject }) => subject.tag === "action" && subject.action === "attack",
    );
    expect(attackActs).not.toEqual([]);
    const creatureAttack = attackActs
      .map((act) => {
        const frontier = resolveBattleRuntimeSubject({
          session: geometrySession.battle,
          subject: act.subject,
          fills: [],
        });
        if (frontier.tag !== "needsHoles") return undefined;
        const hole = requireBattleHoles(frontier).find(
          (candidate) =>
            candidate.kind === "targetChoice" &&
            candidate.attack !== undefined &&
            candidate.choices.some(
              (choice) => String(choice) === "beacon-warden-aegis",
            ),
        );
        return hole?.kind === "targetChoice" && hole.attack !== undefined
          ? { act, hole }
          : undefined;
      })
      .find((value) => value !== undefined);
    expect(creatureAttack).toBeDefined();
    if (creatureAttack === undefined) return;
    const attackTarget = combatantId("beacon-warden-aegis");
    expect(attackTarget).toBeDefined();
    if (attackTarget === undefined) return;
    const attackAnswer = scenarioRelation({
      session: geometrySession,
      sourceId: creatureAttack.hole.attack.actorId,
      targetId: attackTarget,
    });
    expect(attackAnswer.tag).toBe("relation");
    if (attackAnswer.tag !== "relation") return;
    const authoredAttackDistance = scenarioDistanceFeet(
      Number(GRAPPLE_TARGET_REACH_FEET),
    );
    expect(Result.isSuccess(authoredAttackDistance)).toBe(true);
    if (Result.isFailure(authoredAttackDistance)) return;

    const objectAttack = attackActs
      .map((act) => {
        const frontier = resolveBattleRuntimeSubject({
          session: geometrySession.battle,
          subject: act.subject,
          fills: [],
        });
        if (frontier.tag !== "needsHoles") return undefined;
        const hole = requireBattleHoles(frontier).find(
          (candidate) =>
            candidate.kind === "targetChoice" &&
            candidate.attack?.acceptsObjectTarget === true,
        );
        return hole?.kind === "targetChoice" && hole.attack !== undefined
          ? { act, hole }
          : undefined;
      })
      .find((value) => value !== undefined);
    expect(objectAttack).toBeDefined();
    if (objectAttack === undefined) return;
    const objectAnswer = scenarioRelation({
      session: geometrySession,
      sourceId: objectAttack.hole.attack.actorId,
      targetId: crystalId,
    });
    expect(objectAnswer.tag).toBe("relation");
    if (objectAnswer.tag !== "relation") return;

    const ordinarySpellAttackAct = discoverBattleActs(
      geometrySession.battle,
    ).find(
      (act) =>
        battleActSpellPresentation(act)?.invocation.procedure ===
        "spellAttackDamage",
    );
    expect(ordinarySpellAttackAct).toBeDefined();
    if (ordinarySpellAttackAct === undefined) return;
    const ordinarySpellFrontier = resolveBattleRuntimeSubject({
      session: geometrySession.battle,
      subject: ordinarySpellAttackAct.subject,
      fills: [],
    });
    expect(ordinarySpellFrontier.tag).toBe("needsHoles");
    if (ordinarySpellFrontier.tag !== "needsHoles") return;
    const ordinarySpellHole = requireBattleHoles(ordinarySpellFrontier).find(
      (candidate) => candidate.kind === "targetChoice",
    );
    expect(ordinarySpellHole?.kind).toBe("targetChoice");
    if (
      ordinarySpellHole?.kind !== "targetChoice" ||
      ordinarySpellHole.spellTargetSpatialFactRequest === undefined
    ) {
      return;
    }
    const spellRequest = ordinarySpellHole.spellTargetSpatialFactRequest;
    const spellTarget = ordinarySpellHole.choices.find((candidate) => {
      const relation = scenarioRelation({
        session: geometrySession,
        sourceId: spellRequest.casterId,
        targetId: candidate,
      });
      return (
        relation.tag === "relation" &&
        relation.relation.cover !== "total" &&
        relation.relation.attackerCanSeeTarget &&
        Number(relation.relation.distanceFeet) <= Number(spellRequest.rangeFeet)
      );
    });
    expect(spellTarget).toBeDefined();
    if (spellTarget === undefined) return;
    const spellAnswer = scenarioRelation({
      session: geometrySession,
      sourceId: spellRequest.casterId,
      targetId: spellTarget,
    });
    expect(spellAnswer.tag).toBe("relation");
    if (spellAnswer.tag !== "relation") return;

    const grappleAct = discoverBattleActs(geometrySession.battle).find(
      ({ subject }) => subject.tag === "action" && subject.action === "grapple",
    );
    const shoveAct = discoverBattleActs(geometrySession.battle).find(
      ({ subject }) => subject.tag === "action" && subject.action === "shove",
    );
    expect(grappleAct).toBeDefined();
    expect(shoveAct).toBeDefined();
    if (grappleAct === undefined || shoveAct === undefined) return;
    if (grappleAct.subject.tag !== "action") return;
    const factSourceId = grappleAct.subject.actorId;
    const grappleFrontier = resolveBattleRuntimeSubject({
      session: geometrySession.battle,
      subject: grappleAct.subject,
      fills: [],
    });
    const shoveFrontier = resolveBattleRuntimeSubject({
      session: geometrySession.battle,
      subject: shoveAct.subject,
      fills: [],
    });
    expect(grappleFrontier.tag).toBe("needsHoles");
    expect(shoveFrontier.tag).toBe("needsHoles");
    if (
      grappleFrontier.tag !== "needsHoles" ||
      shoveFrontier.tag !== "needsHoles"
    )
      return;
    const closeTargetForFact = requireBattleHoles(grappleFrontier).find(
      (hole) => hole.kind === "targetChoice",
    )?.choices[0];
    const shoveTargetForFact = requireBattleHoles(shoveFrontier).find(
      (hole) => hole.kind === "targetChoice",
    )?.choices[0];
    expect(closeTargetForFact).toBeDefined();
    expect(shoveTargetForFact).toBeDefined();
    if (closeTargetForFact === undefined || shoveTargetForFact === undefined)
      return;
    const grappleRelation = {
      direction: "east" as const,
      distanceFeet: authoredAttackDistance.success,
      attackerCanSeeTarget: true,
      cover: "none" as const,
      traversal: "open" as const,
    };

    const decisions = [
      {
        decisionId: "table-attack-target",
        question: {
          kind: "attackTarget" as const,
          actorId: creatureAttack.hole.attack.actorId,
          targetId: attackTarget,
          sourceProcedureRef: creatureAttack.hole.attack.selection.procedureRef,
          targetConstraint: creatureAttack.hole.attack.targetConstraint.kind,
        },
        answer: {
          direction: attackAnswer.relation.direction,
          distanceFeet: authoredAttackDistance.success,
          attackerCanSeeTarget: attackAnswer.relation.attackerCanSeeTarget,
          cover: attackAnswer.relation.cover,
          traversal: attackAnswer.relation.traversal,
        },
      },
      {
        decisionId: "table-spell-target",
        question: {
          kind: "spellTarget" as const,
          casterId: spellRequest.casterId,
          targetId: spellTarget,
          sourceProcedureRef: spellRequest.sourceProcedureRef,
        },
        answer: {
          direction: spellAnswer.relation.direction,
          distanceFeet: spellAnswer.relation.distanceFeet,
          attackerCanSeeTarget: spellAnswer.relation.attackerCanSeeTarget,
          cover: spellAnswer.relation.cover,
          traversal: spellAnswer.relation.traversal,
        },
      },
      {
        decisionId: "table-object-target",
        question: {
          kind: "objectTarget" as const,
          actorId: objectAttack.hole.attack.actorId,
          objectId: crystalId,
          sourceProcedureRef: objectAttack.hole.attack.selection.procedureRef,
        },
        answer: {
          direction: objectAnswer.relation.direction,
          distanceFeet: objectAnswer.relation.distanceFeet,
          attackerCanSeeTarget: objectAnswer.relation.attackerCanSeeTarget,
          cover: objectAnswer.relation.cover,
          traversal: objectAnswer.relation.traversal,
        },
      },
      {
        decisionId: "table-grapple-target",
        question: {
          kind: "grappleTarget" as const,
          grapplerId: factSourceId,
          targetId: closeTargetForFact,
        },
        answer: {
          ...grappleRelation,
        },
      },
      {
        decisionId: "table-shove-target",
        question: {
          kind: "shoveTarget" as const,
          shoverId: factSourceId,
          targetId: shoveTargetForFact,
        },
        answer: {
          ...grappleRelation,
        },
      },
    ];
    const tableSession = createScenarioSession({
      battle: geometrySession.battle,
      spatial: { kind: "tableAuthored", spatialDecisions: decisions },
      ambientIllumination: geometrySession.battlefield.ambientIllumination,
      statBlockDamageSelectionPolicy:
        geometrySession.battlefield.statBlockDamageSelectionPolicy,
      environment: {
        overhead: geometrySession.battlefield.environment.overhead,
        barrierHeights: [],
      },
      initialRangedAttackEnemyRelationships:
        geometrySession.battlefield.initialRangedAttackEnemyRelationships,
      movementAllyRelationships:
        geometrySession.battlefield.movementAllyRelationships,
      opportunityAttackEnemyRelationships:
        geometrySession.battlefield.opportunityAttackEnemyRelationships,
      objects: geometrySession.battlefield.objects,
    });
    expect(Result.isSuccess(tableSession)).toBe(true);
    if (Result.isFailure(tableSession)) return;

    const tableGrappleFrontier = resolveBattleRuntimeSubject({
      session: tableSession.success.battle,
      subject: grappleAct.subject,
      fills: [],
    });
    const tableShoveFrontier = resolveBattleRuntimeSubject({
      session: tableSession.success.battle,
      subject: shoveAct.subject,
      fills: [],
    });
    expect(tableGrappleFrontier.tag).toBe("needsHoles");
    expect(tableShoveFrontier.tag).toBe("needsHoles");
    if (
      tableGrappleFrontier.tag !== "needsHoles" ||
      tableShoveFrontier.tag !== "needsHoles"
    )
      return;
    const grappleHole = requireBattleHoles(tableGrappleFrontier).find(
      (hole) => hole.kind === "targetChoice",
    );
    const shoveHole = requireBattleHoles(tableShoveFrontier).find(
      (hole) => hole.kind === "targetChoice",
    );
    expect(grappleHole?.kind).toBe("targetChoice");
    expect(shoveHole?.kind).toBe("targetChoice");
    if (
      grappleHole?.kind !== "targetChoice" ||
      shoveHole?.kind !== "targetChoice"
    )
      return;
    for (const [subject, hole, targetId, expectedKind] of [
      [
        grappleAct.subject,
        grappleHole,
        closeTargetForFact,
        "grappleTargetWithinReach",
      ],
      [
        shoveAct.subject,
        shoveHole,
        shoveTargetForFact,
        "shoveTargetWithinReach",
      ],
    ] as const) {
      const projectedSpatialFact = scenarioTableSpatialFactFills({
        session: tableSession.success,
        subject,
        fills: [
          {
            kind: "targetChoice" as const,
            holeId: hole.holeId,
            value: targetId,
            spatialFacts: [],
          },
        ],
      });
      expect(projectedSpatialFact).toMatchObject({
        _tag: "Success",
        success: [{ spatialFacts: [{ kind: expectedKind }] }],
      });
    }

    const attackFill = {
      kind: "targetChoice" as const,
      holeId: creatureAttack.hole.holeId,
      value: attackTarget,
      spatialFacts: [],
    };
    const projectedAttack = scenarioAttackTargetFills({
      session: tableSession.success,
      subject: creatureAttack.act.subject,
      fills: [attackFill],
    });
    expect(Result.isSuccess(projectedAttack)).toBe(true);
    if (Result.isFailure(projectedAttack)) return;
    expect(projectedAttack.success[0]).toMatchObject({
      spatialFacts: [
        expect.objectContaining({
          kind: "attackTargetDistance",
          targetId: attackTarget,
          distanceFeet: authoredAttackDistance.success,
        }),
      ],
    });
    expect(
      scenarioAttackTargetFills({
        session: tableSession.success,
        subject: creatureAttack.act.subject,
        fills: [attackFill],
      }),
    ).toEqual(projectedAttack);

    const tableCheckedNoEnemies = {
      kind: "rangedAttackEnemyProximity" as const,
      attackerId: spellRequest.casterId,
      procedureRef: spellRequest.sourceProcedureRef,
      enemies: [],
    };
    const projectedSpell = scenarioCreatureSpellTargetFills({
      session: tableSession.success,
      subject: ordinarySpellAttackAct.subject,
      fills: [
        {
          kind: "targetChoice",
          holeId: ordinarySpellHole.holeId,
          value: spellTarget,
          spatialFacts: [tableCheckedNoEnemies],
        },
      ],
    });
    expect(projectedSpell).toMatchObject({
      _tag: "Success",
      success: [
        {
          spatialFacts: [
            tableCheckedNoEnemies,
            {
              kind: "spellTarget",
              casterId: spellRequest.casterId,
              targetId: spellTarget,
              sourceProcedureRef: spellRequest.sourceProcedureRef,
              distanceFeet: movementFeet(
                Number(spellAnswer.relation.distanceFeet),
              ),
            },
          ],
        },
      ],
    });
    if (Result.isFailure(projectedSpell)) return;

    const projectedObject = scenarioObjectAttackFills({
      session: tableSession.success,
      subject: objectAttack.act.subject,
      fills: [
        {
          kind: "objectTargetChoice",
          holeId: objectAttack.hole.holeId,
          value: crystalId,
          spatialFacts: [],
        },
      ],
    });
    expect(Result.isSuccess(projectedObject)).toBe(true);
    if (Result.isFailure(projectedObject)) return;
    expect(projectedObject.success[0]).toMatchObject({
      spatialFacts: [
        {
          kind: "attackObjectTarget",
          actorId: objectAttack.hole.attack.actorId,
          objectId: crystalId,
        },
      ],
    });

    const alternateAttack = attackActs.find(
      (act) =>
        act.subject.tag === "action" &&
        act.subject.action === "attack" &&
        act.subject.procedureRef !==
          creatureAttack.hole.attack?.selection.procedureRef,
    );
    expect(alternateAttack).toBeDefined();
    if (alternateAttack === undefined) return;
    const mismatchedSession = createScenarioSession({
      battle: geometrySession.battle,
      spatial: {
        kind: "tableAuthored",
        spatialDecisions: [
          {
            ...decisions[0]!,
            question: {
              ...decisions[0]!.question,
              sourceProcedureRef: alternateAttack.subject.procedureRef,
            },
          },
        ],
      },
      ambientIllumination: geometrySession.battlefield.ambientIllumination,
      statBlockDamageSelectionPolicy:
        geometrySession.battlefield.statBlockDamageSelectionPolicy,
      environment: {
        overhead: geometrySession.battlefield.environment.overhead,
        barrierHeights: [],
      },
      initialRangedAttackEnemyRelationships: [],
      movementAllyRelationships: [],
      opportunityAttackEnemyRelationships: [],
      objects: geometrySession.battlefield.objects,
    });
    expect(Result.isSuccess(mismatchedSession)).toBe(true);
    if (Result.isFailure(mismatchedSession)) return;
    expect(
      scenarioAttackTargetFills({
        session: mismatchedSession.success,
        subject: creatureAttack.act.subject,
        fills: [attackFill],
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: { message: expect.stringContaining("requires") },
    });
  }, 120_000);

  test("retains the pursuit scenario's authored Skeleton initiative and ammunition", async () => {
    const scenarioDirectory = resolve(
      repoRoot,
      "scripts/raw-swarm/sdk-player/scenarios",
    );
    const characters = await evaluateScenarioCharacters(
      resolve(
        scenarioDirectory,
        "sand-band-four-skeleton-skirmish.characters.ts",
      ),
    );
    expect(characters.tag).toBe("ready");
    if (characters.tag !== "ready") return;
    expect(characters.observation).toMatchObject({
      characters: [
        {
          magicInitiate: {
            cantrips: ["Chill Touch", "Shocking Grasp"],
            levelOneSpell: "Burning Hands",
            spellcastingAbility: "int",
          },
        },
        {
          magicInitiate: {
            cantrips: ["Ray of Frost", "Minor Illusion"],
            levelOneSpell: "Shield",
            spellcastingAbility: "int",
          },
        },
      ],
    });
    expect(
      characters.characterSheets.map(
        ({ build }) => build.equipment.startingEquipmentCurrencyRemainderCp,
      ),
    ).toEqual([1100, 1100]);

    const result = await evaluateScenarioSetup(
      resolve(scenarioDirectory, "sand-band-four-skeleton-skirmish.setup.ts"),
      characters.characterSheets,
    );
    expect(result).toMatchObject({
      tag: "ready",
      observation: {
        scenarioId: "sand-band-four-skeleton-skirmish",
        skeletonAmmunition: {
          ammunition: "arrow",
          quantityPerSkeleton: 20,
        },
        initiativeRolls: {
          skeletonGroup: { d20: 14, modifier: 3, total: 17 },
        },
      },
    });
    if (result.tag !== "ready") return;

    expect(result.session.battle.state.combatants.size).toBe(6);
    for (const skeletonId of [
      "arena-skeleton-1",
      "arena-skeleton-2",
      "arena-skeleton-3",
      "arena-skeleton-4",
    ]) {
      expect(
        result.session.battle.state.combatants.get(combatantId(skeletonId))
          ?.ammunitionStocks,
      ).toEqual([{ ammunition: "arrow", remaining: 20 }]);
      expect(
        result.session.battle.state.combatants.get(combatantId(skeletonId))
          ?.initiative,
      ).toBe(17);
    }
  }, 120_000);

  test("retains an authored setup obstruction", async () => {
    const directory = mkdtempSync(
      resolve(tmpdir(), "dnd-scenario-obstruction-"),
    );
    try {
      const setupPath = resolve(directory, "setup.ts");
      writeFileSync(
        setupPath,
        `export const setupScenario = () => ({
  kind: "obstructed",
  obstruction: "The required character-build setup is not exposed.",
  observation: { missing: "character-build" },
});
`,
      );
      await expect(evaluateScenarioSetup(setupPath, [])).resolves.toEqual({
        tag: "obstructed",
        obstruction: "The required character-build setup is not exposed.",
        observation: { missing: "character-build" },
      });
      writeFileSync(
        setupPath,
        `export const setupScenario = () => ({
  kind: "obstructed",
  obstruction: "The changed setup is unavailable.",
  observation: { missing: "changed-setup" },
});
`,
      );
      await expect(evaluateScenarioSetup(setupPath, [])).resolves.toEqual({
        tag: "obstructed",
        obstruction: "The changed setup is unavailable.",
        observation: { missing: "changed-setup" },
      });
    } finally {
      rmSync(directory, { recursive: true });
    }
  });

  test("rejects a non-JSON setup observation", async () => {
    const directory = mkdtempSync(
      resolve(tmpdir(), "dnd-scenario-observation-"),
    );
    try {
      const setupPath = resolve(directory, "setup.ts");
      writeFileSync(
        setupPath,
        `export const setupScenario = () => ({
  kind: "obstructed",
  obstruction: "Unavailable.",
  observation: new Map([["not", "json"]]),
});
`,
      );
      await expect(evaluateScenarioSetup(setupPath, [])).resolves.toEqual({
        tag: "invalid",
        message: "Scenario setup observation must be JSON data.",
      });
    } finally {
      rmSync(directory, { recursive: true });
    }
  });

  test("returns a typed setup failure for an unreadable source", async () => {
    const directory = mkdtempSync(resolve(tmpdir(), "dnd-missing-setup-"));
    try {
      await expect(
        evaluateScenarioSetup(resolve(directory, "missing.ts"), []),
      ).resolves.toMatchObject({
        tag: "invalid",
        message: expect.stringContaining(
          `Scenario setup source ${resolve(directory, "missing.ts")} is unreadable`,
        ),
      });
    } finally {
      rmSync(directory, { recursive: true });
    }
  });

  test("rejects a forbidden module edge before setup source evaluation", async () => {
    const directory = mkdtempSync(resolve(tmpdir(), "dnd-setup-admission-"));
    const sentinel = "__dnd_setup_admission_evaluation_sentinel__";
    Reflect.deleteProperty(globalThis, sentinel);
    try {
      const setupPath = resolve(directory, "setup.ts");
      writeFileSync(
        setupPath,
        `const dependency = require("node:fs");
Reflect.set(globalThis, ${JSON.stringify(sentinel)}, dependency !== undefined);
export const setupScenario = () => ({
  kind: "obstructed",
  obstruction: "This source must never evaluate.",
  observation: {},
});
`,
      );
      await expect(evaluateScenarioSetup(setupPath, [])).resolves.toMatchObject(
        {
          tag: "invalid",
          message: expect.stringContaining("forbidden requireCall"),
        },
      );
      expect(Reflect.get(globalThis, sentinel)).toBeUndefined();
    } finally {
      rmSync(directory, { recursive: true });
    }
  });

  test("evaluates and caches the admitted setup source bytes after the source path changes", async () => {
    const directory = mkdtempSync(resolve(tmpdir(), "dnd-setup-snapshot-"));
    const sourcePath = resolve(directory, "setup.ts");
    try {
      writeFileSync(
        sourcePath,
        `export const setupScenario = () => ({
  kind: "obstructed",
  obstruction: "ADMITTED",
  observation: {},
});
`,
      );
      const admitted = readAuthoredSource({
        role: "scenarioSetup",
        sourcePath,
      });
      expect(admitted.tag).toBe("admitted");
      if (admitted.tag !== "admitted") return;
      writeFileSync(
        sourcePath,
        `export const setupScenario = () => ({
  kind: "obstructed",
  obstruction: "REPLACED",
  observation: {},
});
`,
      );
      const first = await evaluateAdmittedScenarioSetup(admitted, []);
      const second = await evaluateAdmittedScenarioSetup(admitted, []);
      expect(first).toMatchObject({
        tag: "obstructed",
        obstruction: "ADMITTED",
      });
      expect(second).toBe(first);
    } finally {
      rmSync(directory, { recursive: true });
    }
  });
});
