import type { ScenarioSetup } from "@dnd/scenario-setup-sdk";

export const setupScenario: ScenarioSetup = (context) => {
  const { sdk, statBlocks } = context;
  const goblinStatBlock = statBlocks.find(
    ({ id }) => id === "stat_block_goblin_warrior",
  );
  if (goblinStatBlock === undefined) {
    return {
      kind: "obstructed",
      obstruction: "The public catalog has no Goblin Warrior Stat Block.",
      observation: { statBlockId: "stat_block_goblin_warrior" },
    };
  }
  const goblin = {
    combatantId: sdk.combatantId("goblin-warrior"),
    initiative: sdk.initiativeScore(15),
    statBlock: goblinStatBlock,
    unitCatalog: context.unitCatalog,
    ammunitionStocks: [sdk.battleAmmunitionStock("arrow", 20)],
    conditions: [],
  };
  const skeletonStatBlock = statBlocks.find(
    ({ id }) => id === "stat_block_skeleton",
  );
  if (skeletonStatBlock === undefined) {
    return {
      kind: "obstructed",
      obstruction: "The public catalog has no Skeleton Stat Block.",
      observation: { statBlockId: "stat_block_skeleton" },
    };
  }
  const skeleton = {
    combatantId: sdk.combatantId("skeleton"),
    initiative: sdk.initiativeScore(10),
    statBlock: skeletonStatBlock,
    unitCatalog: context.unitCatalog,
    ammunitionStocks: [sdk.battleAmmunitionStock("arrow", 20)],
    conditions: [],
  };
  const started = sdk.startBattle({
    battleId: sdk.battleId("goblin-warrior-skeleton-tracer"),
    combatants: [goblin, skeleton],
  });
  if (sdk.isFailure(started)) {
    return {
      kind: "obstructed",
      obstruction: sdk.battleInitializationIssueMessage(started.failure),
      observation: { operation: "startBattle" },
    };
  }
  const initialDistance = sdk.scenarioDistanceFeet(60);
  if (sdk.isFailure(initialDistance)) {
    return {
      kind: "obstructed",
      obstruction: initialDistance.failure.message,
      observation: { operation: "initialRelationDistance" },
    };
  }
  const initialRelation = {
    distanceFeet: initialDistance.success,
    attackerCanSeeTarget: true,
    cover: "none",
    traversal: "open",
  } as const;
  const directions = [
    {
      sourceId: goblin.combatantId,
      targetId: skeleton.combatantId,
      direction: "east",
    },
    {
      sourceId: skeleton.combatantId,
      targetId: goblin.combatantId,
      direction: "west",
    },
  ] as const;
  const decisions = directions.map(({ sourceId, targetId, direction }) =>
    sdk.tableAuthoredSpatialDecision({
      decisionId: `${sourceId}-to-${targetId}-initial-relation`,
      question: { kind: "relation", sourceId, targetId },
      answer: { ...initialRelation, direction },
    }),
  );
  const issues = decisions.flatMap((decision) =>
    sdk.isFailure(decision) ? [decision.failure.message] : [],
  );
  if (issues.length > 0) {
    return {
      kind: "obstructed",
      obstruction: issues.join("; "),
      observation: { operation: "initialRelations", issues },
    };
  }
  const spatialDecisions = decisions.flatMap((decision) =>
    sdk.isFailure(decision) ? [] : [decision.success],
  );
  const session = sdk.createScenarioSession({
    battle: started.success,
    spatial: {
      kind: "tableAuthored",
      spatialDecisions,
    },
    ambientIllumination: "brightLight",
    statBlockDamageSelectionPolicy: { preferredComponentNotation: "rolled" },
    environment: { overhead: { kind: "open" }, barrierHeights: [] },
    initialRangedAttackEnemyRelationships: [
      {
        attackerId: goblin.combatantId,
        enemyId: skeleton.combatantId,
      },
      {
        attackerId: skeleton.combatantId,
        enemyId: goblin.combatantId,
      },
    ],
    movementAllyRelationships: [],
    opportunityAttackEnemyRelationships: [
      {
        reactorId: goblin.combatantId,
        moverId: skeleton.combatantId,
      },
      {
        reactorId: skeleton.combatantId,
        moverId: goblin.combatantId,
      },
    ],
    objects: [],
  });
  return sdk.isFailure(session)
    ? {
        kind: "obstructed",
        obstruction: sdk.scenarioSessionIssueMessage(session.failure),
        observation: { operation: "createScenarioSession" },
      }
    : {
        kind: "ready",
        session: session.success,
        observation: {
          combatants: ["goblin-warrior", "skeleton"],
          initiatives: [15, 10],
        },
      };
};
