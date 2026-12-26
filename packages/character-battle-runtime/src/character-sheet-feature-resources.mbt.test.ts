import type { BattleSheetHistory as FixtureHistory } from "./battle-creature-init.ts";
import type { FixtureBuild } from "./sdk-integration.test-support.ts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
// KERNEL-COVERAGE: parity-witness SHEET.FEATURE_RESOURCES.TRANSITIONS
import { statBlockId as authoredStatBlockId } from "@dnd/shared/game-facts";
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";

import {
  battleId,
  characterBattleResourceIsPointPool,
  combatantId,
  initiativeScore,
  spendCharacterPointPoolResource,
  startBattle,
  type BattleCreatureState,
  type BattleState,
} from "@dnd/battle-runtime";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import {
  abilityScoreAssignment,
  classUnitId,
  copperPieceAmount,
  DRUID_WILD_SHAPE_UNIT_ID,
  MONK_MONKS_FOCUS_UNIT_ID,
  SORCERER_FONT_OF_MAGIC_UNIT_ID,
  sorcererMetamagicOptionId,
} from "@dnd/character-creation-runtime";

import {
  applyLayOnHands,
  characterSheetCurrentHp,
  characterSheetHitPointMaximum,
  characterSheetId,
  characterSheetResources,
  characterSheetSpellSlotSourceState,
  characterSheetTempHp,
  completeLongRest,
  completeShortRest,
  convertFontOfMagicSpellSlotToSorceryPoints,
  convertFontOfMagicSorceryPointsToSpellSlot,
  rebuildCharacterSheet as rebuildCharacterSheetCore,
  finishLongRest,
  finishShortRest,
  startLongRest,
  startShortRest,
  useMonkUncannyMetabolismWhenRollingInitiative,
  type CharacterSheet,
  type CharacterSheetRebuildInput,
} from "@dnd/character-sheet-runtime";
import { elapsedTimeTicks } from "@dnd/shared/elapsed-time";
import {
  DieRollResult,
  Hp,
  resourceCount,
  spellSlotLevel,
} from "@dnd/shared/types";
import { srdStatBlockCollection } from "@dnd/surface/surface/stat-block-catalog";
import { buildStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { defineDriver, stateCheck } from "@firfi/quint-connect";
import { Result } from "effect";
import { describe, expect, it } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

import {
  characterSheetBattleInit,
  settleCharacterSheetFromBattle,
} from "./index.ts";

import { authoredStatBlockBattleInit } from "./ammunition-stock.test-support.ts";
import { requireResultSuccess as requireSuccess } from "./result.test-support.ts";
const featureResourceScenarios = [
  "init",
  "lay-on-hands-restores-hp-and-removes-poisoned",
  "lay-on-hands-overspend-rejected",
  "long-rest-clears-lay-on-hands-pool",
  "short-rest-recovers-use-count-pools",
  "long-rest-clears-point-pool-and-use-state",
  "font-of-magic-slot-to-points",
  "font-of-magic-ambiguous-slot-source-rejected",
  "font-of-magic-points-to-slot",
  "font-of-magic-insufficient-points-rejected",
  "short-rest-preserves-uncanny-use-state",
  "long-rest-clears-uncanny-use-state",
  "uncanny-metabolism-recovers-focus-and-heals",
  "uncanny-metabolism-repeat-use-rejected",
  "metamagic-bridge-uses-shared-point-pool",
] as const;
type FeatureResourceScenario = (typeof featureResourceScenarios)[number];
const featureResourceReplayStepCount = featureResourceScenarios.length - 1;

type FeatureResourceProjection = {
  readonly outcome: FeatureResourceScenario;
  readonly accepted: boolean;
  readonly message: string;
  readonly sourceCurrentHp: number;
  readonly targetCurrentHp: number;
  readonly temporaryHitPoints: number;
  readonly targetPoisoned: boolean;
  readonly layOnHandsCapacity: number;
  readonly layOnHandsExpended: number;
  readonly druidWildShapeExpended: number;
  readonly monkFocusExpended: number;
  readonly sorceryPointCapacity: number;
  readonly sorceryPointExpended: number;
  readonly ordinaryLevel2Expended: number;
  readonly createdLevel3Capacity: number;
  readonly createdLevel3Expended: number;
  readonly uncannyUsedSinceLongRest: boolean;
  readonly metamagicKnownOptions: number;
  readonly metamagicSharedResourceExpended: number;
  readonly replayIndex: number;
};

const driverSchema = {
  init: {},
  doLayOnHandsRestoresHpAndRemovesPoisoned: {},
  doRejectLayOnHandsOverspend: {},
  doLongRestClearsLayOnHandsPool: {},
  doShortRestRecoversUseCountPools: {},
  doLongRestClearsPointPoolAndUseState: {},
  doFontOfMagicSlotToPoints: {},
  doRejectFontOfMagicAmbiguousSlotSource: {},
  doFontOfMagicPointsToSlot: {},
  doRejectFontOfMagicInsufficientPoints: {},
  doShortRestPreservesUncannyUseState: {},
  doLongRestClearsUncannyUseState: {},
  doUncannyMetabolismRecoversFocusAndHeals: {},
  doRejectUncannyMetabolismRepeatUse: {},
  doMetamagicBridgeUsesSharedPointPool: {},
  step: {},
} as const;

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
const statBlockCatalogResult = buildStatBlockCatalog({
  collections: [srdStatBlockCollection],
});
if (unitCatalogResult.tag !== "ok" || statBlockCatalogResult.tag !== "ok") {
  throw new Error("Character Sheet feature-resource Unit catalog must build.");
}
const unitLibrary = unitCatalogResult.catalog;
const statBlockCatalog = statBlockCatalogResult.catalog;
const featureResourceStateCheck = stateCheck(
  normalizeFeatureResourceQuintState,
  compareFeatureResourceState,
);

describe("Character Sheet feature-resource deterministic QNT replay", () => {
  it(
    "replays non-slot feature-resource spend, recovery, reset, and bridge cases",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "character-sheet-feature-resources.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createFeatureResourceDriver(),
        maxSteps: featureResourceReplayStepCount,
        stateCheck: featureResourceStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function createFeatureResourceDriver() {
  return defineDriver(driverSchema, () => {
    let projection = initialProjection();

    function reset(): void {
      projection = initialProjection();
    }

    return {
      init: reset,
      doLayOnHandsRestoresHpAndRemovesPoisoned: () => {
        projection = layOnHandsRestoresHpAndRemovesPoisonedProjection();
      },
      doRejectLayOnHandsOverspend: () => {
        projection = rejectLayOnHandsOverspendProjection();
      },
      doLongRestClearsLayOnHandsPool: () => {
        projection = longRestClearsLayOnHandsPoolProjection();
      },
      doShortRestRecoversUseCountPools: () => {
        projection = shortRestRecoversUseCountPoolsProjection();
      },
      doLongRestClearsPointPoolAndUseState: () => {
        projection = longRestClearsPointPoolAndUseStateProjection();
      },
      doFontOfMagicSlotToPoints: () => {
        projection = fontOfMagicSlotToPointsProjection();
      },
      doRejectFontOfMagicAmbiguousSlotSource: () => {
        projection = rejectFontOfMagicAmbiguousSlotSourceProjection();
      },
      doFontOfMagicPointsToSlot: () => {
        projection = fontOfMagicPointsToSlotProjection();
      },
      doRejectFontOfMagicInsufficientPoints: () => {
        projection = rejectFontOfMagicInsufficientPointsProjection();
      },
      doShortRestPreservesUncannyUseState: () => {
        projection = shortRestPreservesUncannyUseStateProjection();
      },
      doLongRestClearsUncannyUseState: () => {
        projection = longRestClearsUncannyUseStateProjection();
      },
      doUncannyMetabolismRecoversFocusAndHeals: () => {
        projection = uncannyMetabolismRecoversFocusAndHealsProjection();
      },
      doRejectUncannyMetabolismRepeatUse: () => {
        projection = rejectUncannyMetabolismRepeatUseProjection();
      },
      doMetamagicBridgeUsesSharedPointPool: () => {
        projection = metamagicBridgeUsesSharedPointPoolProjection();
      },
      step: () => {},
      getState: () => projection,
    };
  });
}

function layOnHandsRestoresHpAndRemovesPoisonedProjection(): FeatureResourceProjection {
  const source = sheetFixture({
    characterIdText: "character:lay-on-hands-source",
    build: baseBuild({
      startingClass: "class_paladin",
      advancements: ["class_paladin"],
    }),
    currentHp: 12,
  });
  const target = sheetFixture({
    characterIdText: "character:lay-on-hands-target",
    build: baseBuild({ startingClass: "class_fighter" }),
    currentHp: 3,
    conditions: ["poisoned"],
  });
  const result = requireSuccess(
    applyLayOnHands({
      source,
      target,
      unitLibrary,
      restoreHp: Hp(2),
      removePoisoned: true,
    }),
  );
  return projectFromParts({
    outcome: "lay-on-hands-restores-hp-and-removes-poisoned",
    accepted: true,
    message: "none",
    sourceCurrentHp: characterSheetCurrentHp(result.source),
    targetCurrentHp: characterSheetCurrentHp(result.target),
    targetPoisoned: result.target.conditions.some(
      (condition) => condition === "poisoned",
    ),
    layOnHandsCapacity: resourceCapacity(
      result.source,
      "layOnHandsHealingPool",
    ),
    layOnHandsExpended: resourceExpended(
      result.source,
      "layOnHandsHealingPool",
    ),
    replayIndex: 1,
  });
}

function rejectLayOnHandsOverspendProjection(): FeatureResourceProjection {
  const sheet = sheetFixture({
    characterIdText: "character:lay-on-hands-overspend",
    build: baseBuild({ startingClass: "class_paladin" }),
    currentHp: 6,
    conditions: ["poisoned"],
  });
  const result = applyLayOnHands({
    source: sheet,
    target: sheet,
    unitLibrary,
    restoreHp: Hp(1),
    removePoisoned: true,
  });
  if (Result.isSuccess(result)) {
    throw new Error("Expected Lay On Hands over-spend rejection.");
  }
  return projectFromParts({
    outcome: "lay-on-hands-overspend-rejected",
    accepted: false,
    message: result.failure.message,
    sourceCurrentHp: characterSheetCurrentHp(sheet),
    targetCurrentHp: characterSheetCurrentHp(sheet),
    targetPoisoned: sheet.conditions.some(
      (condition) => condition === "poisoned",
    ),
    layOnHandsCapacity: resourceCapacity(sheet, "layOnHandsHealingPool"),
    layOnHandsExpended: resourceExpended(sheet, "layOnHandsHealingPool"),
    replayIndex: 2,
  });
}

function longRestClearsLayOnHandsPoolProjection(): FeatureResourceProjection {
  const source = sheetFixture({
    characterIdText: "character:lay-on-hands-long-rest",
    build: baseBuild({ startingClass: "class_paladin" }),
    currentHp: 6,
  });
  const spent = requireSuccess(
    applyLayOnHands({
      source,
      target: source,
      unitLibrary,
      restoreHp: Hp(4),
      removePoisoned: false,
    }),
  ).source;
  const rested = requireSuccess(completeLongRestForSheet(spent));
  return projectFromParts({
    outcome: "long-rest-clears-lay-on-hands-pool",
    accepted: true,
    message: "none",
    sourceCurrentHp: characterSheetCurrentHp(rested),
    targetCurrentHp: characterSheetCurrentHp(rested),
    layOnHandsCapacity: resourceCapacity(rested, "layOnHandsHealingPool"),
    layOnHandsExpended: resourceExpended(rested, "layOnHandsHealingPool"),
    replayIndex: 3,
  });
}

function shortRestRecoversUseCountPoolsProjection(): FeatureResourceProjection {
  const druid = sheetFixture({
    characterIdText: "character:druid-use-count-short-rest",
    build: baseBuild({
      startingClass: "class_druid",
      advancements: ["class_druid"],
    }),
    currentHp: 15,
    druidWildShapeKnownFormStatBlockIds: [
      authoredStatBlockId("stat_block_rat"),
      authoredStatBlockId("stat_block_riding_horse"),
      authoredStatBlockId("stat_block_spider"),
      authoredStatBlockId("stat_block_wolf"),
    ],
    resourceExpenditures: [
      {
        tag: "useCountResource",
        unitId: DRUID_WILD_SHAPE_UNIT_ID,
        expended: resourceCount(2),
      },
    ],
  });
  const monk = sheetFixture({
    characterIdText: "character:monk-focus-short-rest",
    build: monkBuild(2),
    currentHp: 15,
    resourceExpenditures: [
      {
        tag: "useCountResource",
        unitId: MONK_MONKS_FOCUS_UNIT_ID,
        expended: resourceCount(2),
      },
    ],
  });
  const restedDruid = requireSuccess(completeShortRestForSheet(druid));
  const restedMonk = requireSuccess(completeShortRestForSheet(monk));
  return projectFromParts({
    outcome: "short-rest-recovers-use-count-pools",
    accepted: true,
    message: "none",
    druidWildShapeExpended: resourceExpended(
      restedDruid,
      "useCountResource",
      DRUID_WILD_SHAPE_UNIT_ID,
    ),
    monkFocusExpended: resourceExpended(
      restedMonk,
      "useCountResource",
      MONK_MONKS_FOCUS_UNIT_ID,
    ),
    replayIndex: 4,
  });
}

function longRestClearsPointPoolAndUseStateProjection(): FeatureResourceProjection {
  const sheet = sheetFixture({
    characterIdText: "character:sorcerer-point-pool-long-rest",
    build: sorcererFontOfMagicBuild({ level: 2 }),
    currentHp: 12,
    resourceExpenditures: [
      {
        tag: "pointPoolResource",
        unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
        expended: resourceCount(2),
      },
    ],
  });
  const rested = requireSuccess(completeLongRestForSheet(sheet));
  return projectFromParts({
    outcome: "long-rest-clears-point-pool-and-use-state",
    accepted: true,
    message: "none",
    sorceryPointCapacity: resourceCapacity(
      rested,
      "pointPoolResource",
      SORCERER_FONT_OF_MAGIC_UNIT_ID,
    ),
    sorceryPointExpended: resourceExpended(
      rested,
      "pointPoolResource",
      SORCERER_FONT_OF_MAGIC_UNIT_ID,
    ),
    uncannyUsedSinceLongRest: hasUncannyUse(rested),
    replayIndex: 5,
  });
}

function fontOfMagicSlotToPointsProjection(): FeatureResourceProjection {
  const sheet = sheetFixture({
    characterIdText: "character:font-slot-to-points",
    build: sorcererFontOfMagicBuild({
      level: 3,
      spellSlots: [
        { spellLevel: 1, count: 4 },
        { spellLevel: 2, count: 2 },
      ],
    }),
    currentHp: 17,
    spellSlotExpenditures: [
      { spellLevel: spellSlotLevel(2), expended: resourceCount(1) },
    ],
    resourceExpenditures: [
      {
        tag: "pointPoolResource",
        unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
        expended: resourceCount(3),
      },
    ],
  });
  const converted = requireSuccess(
    convertFontOfMagicSpellSlotToSorceryPoints({
      sheet,
      unitLibrary,
      spellLevel: spellSlotLevel(2),
    }),
  );
  return projectFromParts({
    outcome: "font-of-magic-slot-to-points",
    accepted: true,
    message: "none",
    sorceryPointCapacity: resourceCapacity(
      converted,
      "pointPoolResource",
      SORCERER_FONT_OF_MAGIC_UNIT_ID,
    ),
    sorceryPointExpended: resourceExpended(
      converted,
      "pointPoolResource",
      SORCERER_FONT_OF_MAGIC_UNIT_ID,
    ),
    ordinaryLevel2Expended: ordinarySpellSlotExpended(converted, 2),
    replayIndex: 6,
  });
}

function rejectFontOfMagicAmbiguousSlotSourceProjection(): FeatureResourceProjection {
  const created = fontOfMagicCreatedLevel3Sheet();
  const result = convertFontOfMagicSpellSlotToSorceryPoints({
    sheet: created,
    unitLibrary,
    spellLevel: spellSlotLevel(3),
  });
  if (Result.isSuccess(result)) {
    throw new Error("Expected Font of Magic ambiguous slot-source rejection.");
  }
  return projectFromParts({
    outcome: "font-of-magic-ambiguous-slot-source-rejected",
    accepted: false,
    message: result.failure.message,
    sorceryPointCapacity: resourceCapacity(
      created,
      "pointPoolResource",
      SORCERER_FONT_OF_MAGIC_UNIT_ID,
    ),
    sorceryPointExpended: resourceExpended(
      created,
      "pointPoolResource",
      SORCERER_FONT_OF_MAGIC_UNIT_ID,
    ),
    createdLevel3Capacity: createdSpellSlotCapacity(created, 3),
    createdLevel3Expended: createdSpellSlotExpended(created, 3),
    replayIndex: 7,
  });
}

function fontOfMagicPointsToSlotProjection(): FeatureResourceProjection {
  const created = fontOfMagicCreatedLevel3Sheet();
  return projectFromParts({
    outcome: "font-of-magic-points-to-slot",
    accepted: true,
    message: "none",
    sorceryPointCapacity: resourceCapacity(
      created,
      "pointPoolResource",
      SORCERER_FONT_OF_MAGIC_UNIT_ID,
    ),
    sorceryPointExpended: resourceExpended(
      created,
      "pointPoolResource",
      SORCERER_FONT_OF_MAGIC_UNIT_ID,
    ),
    createdLevel3Capacity: createdSpellSlotCapacity(created, 3),
    createdLevel3Expended: createdSpellSlotExpended(created, 3),
    replayIndex: 8,
  });
}

function rejectFontOfMagicInsufficientPointsProjection(): FeatureResourceProjection {
  const sheet = sheetFixture({
    characterIdText: "character:font-insufficient-points",
    build: sorcererFontOfMagicBuild({
      level: 3,
      spellSlots: [
        { spellLevel: 1, count: 4 },
        { spellLevel: 2, count: 2 },
      ],
    }),
    currentHp: 17,
    resourceExpenditures: [
      {
        tag: "pointPoolResource",
        unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
        expended: resourceCount(1),
      },
    ],
  });
  const result = convertFontOfMagicSorceryPointsToSpellSlot({
    sheet,
    unitLibrary,
    spellLevel: spellSlotLevel(2),
  });
  if (Result.isSuccess(result)) {
    throw new Error("Expected Font of Magic insufficient-points rejection.");
  }
  return projectFromParts({
    outcome: "font-of-magic-insufficient-points-rejected",
    accepted: false,
    message: result.failure.message,
    sorceryPointCapacity: resourceCapacity(
      sheet,
      "pointPoolResource",
      SORCERER_FONT_OF_MAGIC_UNIT_ID,
    ),
    sorceryPointExpended: resourceExpended(
      sheet,
      "pointPoolResource",
      SORCERER_FONT_OF_MAGIC_UNIT_ID,
    ),
    replayIndex: 9,
  });
}

function shortRestPreservesUncannyUseStateProjection(): FeatureResourceProjection {
  const sheet = sheetFixture({
    characterIdText: "character:uncanny-short-rest",
    build: monkBuild(2),
    currentHp: 15,
    restFeatureUses: [
      {
        tag: "resourceRecovery",
        featureUnitId: authoredUnitId("monk_uncanny_metabolism"),
        usedSinceLongRest: true,
      },
    ],
    resourceExpenditures: [
      {
        tag: "useCountResource",
        unitId: MONK_MONKS_FOCUS_UNIT_ID,
        expended: resourceCount(2),
      },
    ],
  });
  const rested = requireSuccess(completeShortRestForSheet(sheet));
  return projectFromParts({
    outcome: "short-rest-preserves-uncanny-use-state",
    accepted: true,
    message: "none",
    monkFocusExpended: resourceExpended(
      rested,
      "useCountResource",
      MONK_MONKS_FOCUS_UNIT_ID,
    ),
    uncannyUsedSinceLongRest: hasUncannyUse(rested),
    replayIndex: 10,
  });
}

function longRestClearsUncannyUseStateProjection(): FeatureResourceProjection {
  const sheet = sheetFixture({
    characterIdText: "character:uncanny-long-rest",
    build: monkBuild(2),
    currentHp: 15,
    restFeatureUses: [
      {
        tag: "resourceRecovery",
        featureUnitId: authoredUnitId("monk_uncanny_metabolism"),
        usedSinceLongRest: true,
      },
    ],
    resourceExpenditures: [
      {
        tag: "useCountResource",
        unitId: MONK_MONKS_FOCUS_UNIT_ID,
        expended: resourceCount(2),
      },
    ],
  });
  const rested = requireSuccess(completeLongRestForSheet(sheet));
  return projectFromParts({
    outcome: "long-rest-clears-uncanny-use-state",
    accepted: true,
    message: "none",
    monkFocusExpended: resourceExpended(
      rested,
      "useCountResource",
      MONK_MONKS_FOCUS_UNIT_ID,
    ),
    uncannyUsedSinceLongRest: hasUncannyUse(rested),
    replayIndex: 11,
  });
}

function uncannyMetabolismRecoversFocusAndHealsProjection(): FeatureResourceProjection {
  const sheet = sheetFixture({
    characterIdText: "character:uncanny-use",
    build: monkBuild(2),
    currentHp: 8,
    tempHp: 3,
    resourceExpenditures: [
      {
        tag: "useCountResource",
        unitId: MONK_MONKS_FOCUS_UNIT_ID,
        expended: resourceCount(2),
      },
    ],
  });
  const recovered = requireSuccess(
    useMonkUncannyMetabolismWhenRollingInitiative({
      sheet,
      unitLibrary,
      martialArtsRoll: DieRollResult(4),
    }),
  );
  return projectFromParts({
    outcome: "uncanny-metabolism-recovers-focus-and-heals",
    accepted: true,
    message: "none",
    sourceCurrentHp: characterSheetCurrentHp(recovered),
    temporaryHitPoints: characterSheetTempHp(recovered),
    monkFocusExpended: resourceExpended(
      recovered,
      "useCountResource",
      MONK_MONKS_FOCUS_UNIT_ID,
    ),
    uncannyUsedSinceLongRest: hasUncannyUse(recovered),
    replayIndex: 12,
  });
}

function rejectUncannyMetabolismRepeatUseProjection(): FeatureResourceProjection {
  const used = requireSuccess(
    useMonkUncannyMetabolismWhenRollingInitiative({
      sheet: sheetFixture({
        characterIdText: "character:uncanny-repeat",
        build: monkBuild(2),
        currentHp: 8,
        tempHp: 3,
        resourceExpenditures: [
          {
            tag: "useCountResource",
            unitId: MONK_MONKS_FOCUS_UNIT_ID,
            expended: resourceCount(2),
          },
        ],
      }),
      unitLibrary,
      martialArtsRoll: DieRollResult(4),
    }),
  );
  const result = useMonkUncannyMetabolismWhenRollingInitiative({
    sheet: used,
    unitLibrary,
    martialArtsRoll: DieRollResult(4),
  });
  if (Result.isSuccess(result)) {
    throw new Error("Expected repeated Uncanny Metabolism use rejection.");
  }
  return projectFromParts({
    outcome: "uncanny-metabolism-repeat-use-rejected",
    accepted: false,
    message: result.failure.message,
    sourceCurrentHp: characterSheetCurrentHp(used),
    temporaryHitPoints: characterSheetTempHp(used),
    monkFocusExpended: resourceExpended(
      used,
      "useCountResource",
      MONK_MONKS_FOCUS_UNIT_ID,
    ),
    uncannyUsedSinceLongRest: hasUncannyUse(used),
    replayIndex: 13,
  });
}

function metamagicBridgeUsesSharedPointPoolProjection(): FeatureResourceProjection {
  const characterSheetIdValue = characterSheetId(
    "character:metamagic-feature-resource-bridge",
  );
  const sorcererCombatantId = combatantId(
    "combatant:metamagic-feature-resource-bridge",
  );
  const sheet = sheetFixture({
    characterIdText: characterSheetIdValue,
    build: sorcererMetamagicBuild(),
    currentHp: 24,
    resourceExpenditures: [
      {
        tag: "pointPoolResource",
        unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
        expended: resourceCount(1),
      },
    ],
  });
  const characterInit = requireSuccess(
    characterSheetBattleInit({
      sheet,
      unitLibrary,
      statBlockCatalog,
      combatantId: sorcererCombatantId,
      displayName: "Sorcerer",
      initiative: initiativeScore(12),
      ammunitionStocks: [],
    }),
  );
  if (characterInit.creatureInit.kind !== "character") {
    throw new Error("Expected character battle creature init.");
  }

  const battle = requireSuccess(
    startBattle({
      battleId: battleId("battle:metamagic-feature-resource-bridge"),
      combatants: [
        characterInit,
        authoredStatBlockBattleInit({
          combatantId: combatantId("combatant:metamagic-skeleton"),
          unitCatalog: unitLibrary,
          statBlock: assertStatBlockForTest(
            statBlockCatalog,
            authoredStatBlockId("stat_block_skeleton"),
          ),
          initiative: initiativeScore(10),
        }),
      ],
    }),
  );
  const sorcerer = battle.state.combatants.get(sorcererCombatantId);
  if (sorcerer?.origin.kind !== "character") {
    throw new Error("Expected Sorcerer character combatant.");
  }
  const sorceryPoints = sorcerer.origin.resources.find(
    characterBattleResourceIsPointPool,
  );
  if (sorceryPoints === undefined) {
    throw new Error("Expected shared Sorcery Point resource.");
  }
  if (
    sorcerer.origin.metamagic?.sorceryPointResourcePoolRef !==
    sorceryPoints.resourcePoolRef
  ) {
    throw new Error("Metamagic must use the shared Sorcery Point resource.");
  }
  const spentSorceryPoints = requireSuccess(
    spendCharacterPointPoolResource({
      resource: sorceryPoints,
      points: resourceCount(2),
    }),
  );
  const spentSorcerer: BattleCreatureState = {
    ...sorcerer,
    hp: characterSheetCurrentHp(sheet),
    maxHp: requireSuccess(
      characterSheetHitPointMaximum({ sheet, unitLibrary }),
    ),
    tempHp: characterSheetTempHp(sheet),
    positiveHpUnconscious: null,
    origin: {
      ...sorcerer.origin,
      resources: sorcerer.origin.resources.map((resource) =>
        resource.resourcePoolRef === spentSorceryPoints.resourcePoolRef
          ? spentSorceryPoints
          : resource,
      ),
    },
  };
  const handoff = requireSuccess(
    settleCharacterSheetFromBattle({
      sheet,
      battleSession: battleRuntimeSessionForTest({
        state: battleStateWithCombatant(battle.state, spentSorcerer),
        context: battle.context,
      }),
      combatantId: spentSorcerer.combatantId,
      unitLibrary,
    }),
  );
  const expended = resourceExpended(
    handoff,
    "pointPoolResource",
    SORCERER_FONT_OF_MAGIC_UNIT_ID,
  );
  return projectFromParts({
    outcome: "metamagic-bridge-uses-shared-point-pool",
    accepted: true,
    message: "none",
    sorceryPointCapacity: resourceCapacity(
      handoff,
      "pointPoolResource",
      SORCERER_FONT_OF_MAGIC_UNIT_ID,
    ),
    sorceryPointExpended: expended,
    metamagicKnownOptions:
      characterInit.creatureInit.metamagic?.knownOptions.length ?? 0,
    metamagicSharedResourceExpended: expended,
    replayIndex: 14,
  });
}

function battleStateWithCombatant(
  state: BattleState,
  combatant: BattleCreatureState,
): BattleState {
  return {
    ...state,
    combatants: new Map(state.combatants).set(combatant.combatantId, combatant),
  };
}

function fontOfMagicCreatedLevel3Sheet(): CharacterSheet<FixtureHistory> {
  const sheet = sheetFixture({
    characterIdText: "character:font-created-level-3",
    build: sorcererFontOfMagicBuild({
      level: 5,
      spellSlots: [
        { spellLevel: 1, count: 4 },
        { spellLevel: 2, count: 3 },
        { spellLevel: 3, count: 2 },
      ],
    }),
    currentHp: 24,
  });
  return requireSuccess(
    convertFontOfMagicSorceryPointsToSpellSlot({
      sheet,
      unitLibrary,
      spellLevel: spellSlotLevel(3),
    }),
  );
}

function completeShortRestForSheet(sheet: CharacterSheet<FixtureHistory>) {
  const rest = requireSuccess(startShortRest({ sheet }));
  const completion = requireSuccess(
    finishShortRest({
      rest,
      restedTicks: elapsedTimeTicks(600),
    }),
  );
  return completeShortRest({ completion, unitLibrary });
}

function completeLongRestForSheet(sheet: CharacterSheet<FixtureHistory>) {
  const rest = requireSuccess(
    startLongRest({ sheet, timing: { tag: "noPriorLongRest" } }),
  );
  const completion = requireSuccess(
    finishLongRest({
      rest,
      restedTicks: elapsedTimeTicks(4800),
    }),
  );
  return completeLongRest({ completion, unitLibrary });
}

function sheetFixture(
  input: {
    readonly characterIdText: string;
    readonly build: FixtureBuild;
    readonly currentHp: number;
    readonly tempHp?: number;
  } & Partial<
    Pick<
      CharacterSheetRebuildInput<FixtureHistory>,
      | "conditions"
      | "spellSlotExpenditures"
      | "resourceExpenditures"
      | "restFeatureUses"
      | "druidWildShapeKnownFormStatBlockIds"
    >
  >,
): CharacterSheet<FixtureHistory> {
  return requireSuccess(
    rebuildCharacterSheetCore({
      characterId: characterSheetId(input.characterIdText),
      build: input.build,
      currentHp: Hp(input.currentHp),
      tempHp: Hp(input.tempHp ?? 0),
      hitPointMaximumReduction: Hp(0),
      conditions: input.conditions ?? [],
      companion: { tag: "none" },
      unitLibrary,
      ...(input.spellSlotExpenditures === undefined
        ? {}
        : { spellSlotExpenditures: input.spellSlotExpenditures }),
      ...(input.resourceExpenditures === undefined
        ? {}
        : { resourceExpenditures: input.resourceExpenditures }),
      ...(input.restFeatureUses === undefined
        ? {}
        : { restFeatureUses: input.restFeatureUses }),
      ...(input.druidWildShapeKnownFormStatBlockIds === undefined
        ? {}
        : {
            statBlockCatalog,
            druidWildShapeKnownFormStatBlockIds:
              input.druidWildShapeKnownFormStatBlockIds,
          }),
    }),
  );
}

function baseBuild(input: {
  readonly startingClass: string;
  readonly advancements?: readonly string[];
}): FixtureBuild {
  return {
    development: undefined,
    progression: {
      startingClass: classUnitId(authoredUnitId(input.startingClass)),
      advancements: (input.advancements ?? []).map((classId) => ({
        classUnitId: classUnitId(authoredUnitId(classId)),
        hitPointRule: { tag: "fixedHigherLevelGain" },
        constitutionModifierAtGain: 1,
      })),
    },
    background: authoredUnitId("background_soldier"),
    species: authoredUnitId("species_orc"),
    originLanguages: ["Common", "Dwarvish", "Goblin"],
    classFeatureLanguages: [],
    alignment: { order: "lawful", morality: "good" },
    abilityScores: requireSuccess(
      abilityScoreAssignment({
        str: 13,
        dex: 14,
        con: 13,
        int: 10,
        wis: 16,
        cha: 16,
      }),
    ),
    proficiencyChoices: [],
    magicInitiateSpellAccesses: [],
    features: [],
    equipment: {
      startingEquipmentCurrencyRemainderCp: copperPieceAmount(0),
      owned: [],
      loadout: {},
    },
  };
}

function monkBuild(level: number): FixtureBuild {
  return baseBuild({
    startingClass: "class_monk",
    advancements: Array.from({ length: level - 1 }, () => "class_monk"),
  });
}

function sorcererFontOfMagicBuild(input: {
  readonly level: number;
  readonly spellSlots?: readonly {
    readonly spellLevel: number;
    readonly count: number;
  }[];
}): FixtureBuild {
  return {
    ...baseBuild({
      startingClass: "class_sorcerer",
      advancements: Array.from(
        { length: input.level - 1 },
        () => "class_sorcerer",
      ),
    }),
    spellcasting: {
      sources: [
        {
          sourceUnitId: authoredUnitId("class_sorcerer"),
          spellcastingAbility: "cha",
          cantrips: [],
          spellbook: [],
          preparedSpells: [],
          spellcastingFocuses: ["arcane_focus"],
        },
      ],
      slotPools: {
        spellcasting: {
          kind: "spellcasting",
          slots: input.spellSlots ?? [{ spellLevel: 1, count: 3 }],
        },
      },
    },
  };
}

function sorcererMetamagicBuild(): FixtureBuild {
  const build = sorcererFontOfMagicBuild({
    level: 5,
    spellSlots: [
      { spellLevel: 1, count: 4 },
      { spellLevel: 2, count: 3 },
      { spellLevel: 3, count: 2 },
    ],
  });
  return {
    ...build,
    features: [
      {
        kind: "selectedSorcererMetamagicOption",
        selectedFromUnitId: authoredUnitId("sorcerer_metamagic"),
        optionId: requireSuccess(
          sorcererMetamagicOptionId("sorcerer_empowered_spell"),
        ),
      },
      {
        kind: "selectedSorcererMetamagicOption",
        selectedFromUnitId: authoredUnitId("sorcerer_metamagic"),
        optionId: requireSuccess(
          sorcererMetamagicOptionId("sorcerer_heightened_spell"),
        ),
      },
    ],
  };
}

function resourceCapacity(
  sheet: CharacterSheet<FixtureHistory>,
  tag: "layOnHandsHealingPool",
): number;
function resourceCapacity(
  sheet: CharacterSheet<FixtureHistory>,
  tag: "useCountResource" | "pointPoolResource",
  unitId: string,
): number;
function resourceCapacity(
  sheet: CharacterSheet<FixtureHistory>,
  tag: "layOnHandsHealingPool" | "useCountResource" | "pointPoolResource",
  unitId?: string,
): number {
  const resource = requireSuccess(
    characterSheetResources(sheet, unitLibrary),
  ).find(
    (candidate) =>
      candidate.tag === tag &&
      (unitId === undefined ||
        ("unitId" in candidate && candidate.unitId === unitId)),
  );
  return resource?.count ?? 0;
}

function resourceExpended(
  sheet: CharacterSheet<FixtureHistory>,
  tag: "layOnHandsHealingPool",
): number;
function resourceExpended(
  sheet: CharacterSheet<FixtureHistory>,
  tag: "useCountResource" | "pointPoolResource",
  unitId: string,
): number;
function resourceExpended(
  sheet: CharacterSheet<FixtureHistory>,
  tag: "layOnHandsHealingPool" | "useCountResource" | "pointPoolResource",
  unitId?: string,
): number {
  const resource = requireSuccess(
    characterSheetResources(sheet, unitLibrary),
  ).find(
    (candidate) =>
      candidate.tag === tag &&
      (unitId === undefined ||
        ("unitId" in candidate && candidate.unitId === unitId)),
  );
  return resource?.expended ?? 0;
}

function ordinarySpellSlotExpended(
  sheet: CharacterSheet<FixtureHistory>,
  spellLevel: 2,
): number {
  return (
    characterSheetSpellSlotSourceState(
      sheet,
    )?.ordinarySpellSlotExpenditures.find(
      (slot) => slot.spellLevel === spellLevel,
    )?.expended ?? 0
  );
}

function createdSpellSlotCapacity(
  sheet: CharacterSheet<FixtureHistory>,
  spellLevel: 3,
): number {
  return (
    characterSheetSpellSlotSourceState(sheet)?.createdSpellSlots.find(
      (slot) => slot.spellLevel === spellLevel,
    )?.count ?? 0
  );
}

function createdSpellSlotExpended(
  sheet: CharacterSheet<FixtureHistory>,
  spellLevel: 3,
): number {
  return (
    characterSheetSpellSlotSourceState(sheet)?.createdSpellSlots.find(
      (slot) => slot.spellLevel === spellLevel,
    )?.expended ?? 0
  );
}

function hasUncannyUse(sheet: CharacterSheet<FixtureHistory>): boolean {
  return sheet.restFeatureUses.some(
    (use) =>
      use.tag === "resourceRecovery" &&
      use.featureUnitId === "monk_uncanny_metabolism" &&
      use.usedSinceLongRest,
  );
}

function initialProjection(): FeatureResourceProjection {
  return projectFromParts({
    outcome: "init",
    accepted: false,
    message: "none",
    replayIndex: 0,
  });
}

function projectFromParts(
  input: Pick<
    FeatureResourceProjection,
    "outcome" | "accepted" | "message" | "replayIndex"
  > &
    Partial<
      Omit<
        FeatureResourceProjection,
        "outcome" | "accepted" | "message" | "replayIndex"
      >
    >,
): FeatureResourceProjection {
  return {
    outcome: input.outcome,
    accepted: input.accepted,
    message: input.message,
    sourceCurrentHp: input.sourceCurrentHp ?? 0,
    targetCurrentHp: input.targetCurrentHp ?? 0,
    temporaryHitPoints: input.temporaryHitPoints ?? 0,
    targetPoisoned: input.targetPoisoned ?? false,
    layOnHandsCapacity: input.layOnHandsCapacity ?? 0,
    layOnHandsExpended: input.layOnHandsExpended ?? 0,
    druidWildShapeExpended: input.druidWildShapeExpended ?? 0,
    monkFocusExpended: input.monkFocusExpended ?? 0,
    sorceryPointCapacity: input.sorceryPointCapacity ?? 0,
    sorceryPointExpended: input.sorceryPointExpended ?? 0,
    ordinaryLevel2Expended: input.ordinaryLevel2Expended ?? 0,
    createdLevel3Capacity: input.createdLevel3Capacity ?? 0,
    createdLevel3Expended: input.createdLevel3Expended ?? 0,
    uncannyUsedSinceLongRest: input.uncannyUsedSinceLongRest ?? false,
    metamagicKnownOptions: input.metamagicKnownOptions ?? 0,
    metamagicSharedResourceExpended: input.metamagicSharedResourceExpended ?? 0,
    replayIndex: input.replayIndex,
  };
}

function normalizeFeatureResourceQuintState(
  raw: unknown,
): FeatureResourceProjection {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Expected Quint feature-resource state object.");
  }
  const root: Readonly<Record<string, unknown>> = Object.fromEntries(
    Object.entries(raw),
  );
  const state = recordField(root, "qState");
  const facts = recordField(state, "facts");
  return {
    outcome: outcomeField(state["outcome"]),
    accepted: booleanField(state["accepted"], "qState.accepted"),
    message: stringField(state["message"], "qState.message"),
    sourceCurrentHp: numberFromQuintInt(
      facts["sourceCurrentHp"],
      "facts.sourceCurrentHp",
    ),
    targetCurrentHp: numberFromQuintInt(
      facts["targetCurrentHp"],
      "facts.targetCurrentHp",
    ),
    temporaryHitPoints: numberFromQuintInt(
      facts["temporaryHitPoints"],
      "facts.temporaryHitPoints",
    ),
    targetPoisoned: booleanField(
      facts["targetPoisoned"],
      "facts.targetPoisoned",
    ),
    layOnHandsCapacity: numberFromQuintInt(
      facts["layOnHandsCapacity"],
      "facts.layOnHandsCapacity",
    ),
    layOnHandsExpended: numberFromQuintInt(
      facts["layOnHandsExpended"],
      "facts.layOnHandsExpended",
    ),
    druidWildShapeExpended: numberFromQuintInt(
      facts["druidWildShapeExpended"],
      "facts.druidWildShapeExpended",
    ),
    monkFocusExpended: numberFromQuintInt(
      facts["monkFocusExpended"],
      "facts.monkFocusExpended",
    ),
    sorceryPointCapacity: numberFromQuintInt(
      facts["sorceryPointCapacity"],
      "facts.sorceryPointCapacity",
    ),
    sorceryPointExpended: numberFromQuintInt(
      facts["sorceryPointExpended"],
      "facts.sorceryPointExpended",
    ),
    ordinaryLevel2Expended: numberFromQuintInt(
      facts["ordinaryLevel2Expended"],
      "facts.ordinaryLevel2Expended",
    ),
    createdLevel3Capacity: numberFromQuintInt(
      facts["createdLevel3Capacity"],
      "facts.createdLevel3Capacity",
    ),
    createdLevel3Expended: numberFromQuintInt(
      facts["createdLevel3Expended"],
      "facts.createdLevel3Expended",
    ),
    uncannyUsedSinceLongRest: booleanField(
      facts["uncannyUsedSinceLongRest"],
      "facts.uncannyUsedSinceLongRest",
    ),
    metamagicKnownOptions: numberFromQuintInt(
      facts["metamagicKnownOptions"],
      "facts.metamagicKnownOptions",
    ),
    metamagicSharedResourceExpended: numberFromQuintInt(
      facts["metamagicSharedResourceExpended"],
      "facts.metamagicSharedResourceExpended",
    ),
    replayIndex: numberFromQuintInt(state["replayIndex"], "qState.replayIndex"),
  };
}

function compareFeatureResourceState(
  runtime: FeatureResourceProjection,
  quint: FeatureResourceProjection,
): boolean {
  try {
    expect(runtime).toEqual(quint);
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(
        `${error.message}\nruntime=${JSON.stringify(runtime)}\nquint=${JSON.stringify(quint)}`,
      );
    }
    throw error;
  }
  return true;
}

function numberFromQuintInt(raw: unknown, field: string): number {
  if (typeof raw === "number") return raw;
  if (typeof raw === "bigint") return Number(raw);
  throw new Error(`Expected Quint integer field ${field}.`);
}

function booleanField(raw: unknown, field: string): boolean {
  if (typeof raw === "boolean") return raw;
  throw new Error(`Expected Quint boolean field ${field}.`);
}

function stringField(raw: unknown, field: string): string {
  if (typeof raw === "string") return raw;
  throw new Error(`Expected Quint string field ${field}.`);
}

const qntOutcomeByVariant = {
  CharacterSheetFeatureResourcesInit: "init",
  CharacterSheetFeatureResourcesLayOnHandsRestoresHpAndRemovesPoisoned:
    "lay-on-hands-restores-hp-and-removes-poisoned",
  CharacterSheetFeatureResourcesLayOnHandsOverspendRejected:
    "lay-on-hands-overspend-rejected",
  CharacterSheetFeatureResourcesLongRestClearsLayOnHandsPool:
    "long-rest-clears-lay-on-hands-pool",
  CharacterSheetFeatureResourcesShortRestRecoversUseCountPools:
    "short-rest-recovers-use-count-pools",
  CharacterSheetFeatureResourcesLongRestClearsPointPoolAndUseState:
    "long-rest-clears-point-pool-and-use-state",
  CharacterSheetFeatureResourcesFontOfMagicSlotToPoints:
    "font-of-magic-slot-to-points",
  CharacterSheetFeatureResourcesFontOfMagicAmbiguousSlotSourceRejected:
    "font-of-magic-ambiguous-slot-source-rejected",
  CharacterSheetFeatureResourcesFontOfMagicPointsToSlot:
    "font-of-magic-points-to-slot",
  CharacterSheetFeatureResourcesFontOfMagicInsufficientPointsRejected:
    "font-of-magic-insufficient-points-rejected",
  CharacterSheetFeatureResourcesShortRestPreservesUncannyUseState:
    "short-rest-preserves-uncanny-use-state",
  CharacterSheetFeatureResourcesLongRestClearsUncannyUseState:
    "long-rest-clears-uncanny-use-state",
  CharacterSheetFeatureResourcesUncannyMetabolismRecoversFocusAndHeals:
    "uncanny-metabolism-recovers-focus-and-heals",
  CharacterSheetFeatureResourcesUncannyMetabolismRepeatUseRejected:
    "uncanny-metabolism-repeat-use-rejected",
  CharacterSheetFeatureResourcesMetamagicBridgeUsesSharedPointPool:
    "metamagic-bridge-uses-shared-point-pool",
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
