import { rebuildCharacterSheet } from "./sheet-lifecycle.ts";
import type { CharacterSheetInput } from "./sheet-types.ts";
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay B4-CLASS-FEATURE-IDENTITY-BATCH-1 bard_jack_of_all_trades cleric_life_domain_spells druid_circle_of_the_land_spells
// UNIT-IDENTITY-REPLAY: B4-CLASS-FEATURE-IDENTITY-BATCH-1 bard_jack_of_all_trades doProjectBardJackOfAllTrades
// UNIT-IDENTITY-REPLAY: B4-CLASS-FEATURE-IDENTITY-BATCH-1 cleric_life_domain_spells doProjectClericLifeDomainSpells
// UNIT-IDENTITY-REPLAY: B4-CLASS-FEATURE-IDENTITY-BATCH-1 druid_circle_of_the_land_spells doProjectDruidCircleLandSpells
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay B5-CLASS-FEATURE-IDENTITY-BATCH-2 paladin_oath_of_devotion_spells paladin_paladins_smite ranger_favored_enemy
// UNIT-IDENTITY-REPLAY: B5-CLASS-FEATURE-IDENTITY-BATCH-2 paladin_oath_of_devotion_spells doProjectPaladinOathDevotionSpells
// UNIT-IDENTITY-REPLAY: B5-CLASS-FEATURE-IDENTITY-BATCH-2 paladin_paladins_smite doProjectPaladinsSmite
// UNIT-IDENTITY-REPLAY: B5-CLASS-FEATURE-IDENTITY-BATCH-2 ranger_favored_enemy doProjectRangerFavoredEnemy
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay GH561-PALADIN-FAITHFUL-STEED paladin_faithful_steed
// UNIT-IDENTITY-REPLAY: GH561-PALADIN-FAITHFUL-STEED paladin_faithful_steed doProjectPaladinFaithfulSteed
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay B6-CLASS-FEATURE-IDENTITY-BATCH-3 sorcerer_draconic_spells warlock_fiend_spells
// UNIT-IDENTITY-REPLAY: B6-CLASS-FEATURE-IDENTITY-BATCH-3 sorcerer_draconic_spells doProjectSorcererDraconicSpells
// UNIT-IDENTITY-REPLAY: B6-CLASS-FEATURE-IDENTITY-BATCH-3 warlock_fiend_spells doProjectWarlockFiendSpells
// KERNEL-COVERAGE: parity-witness SHEET.SPELL_ACCESS.CLASS_FEATURE_PREPARED_PROJECTION
import {
  statBlockId as authoredStatBlockId,
  unitId as authoredUnitId,
} from "@dnd/shared/game-facts";
import * as path from "node:path";

import {
  abilityScoreAssignment,
  classUnitId,
  copperPieceAmount,
} from "@dnd/character-creation-runtime";
import { Hp } from "@dnd/shared/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { defineDriver, run, stateCheck } from "@firfi/quint-connect";
import { Result } from "effect";
import { describe, expect, it } from "vitest";

import {
  CHARACTER_SHEET_NO_OTHER_PROFICIENCY_BONUS,
  characterSheetAbilityCheckProficiencyBonus,
  characterSheetClassFeaturePreparedSpellAccessesForBuild,
  characterSheetDruidCircleLandPreparedSpellAccess,
  characterSheetId,
} from "./index.ts";

type FixtureBuild = CharacterSheetInput<undefined>["build"];

const BARD_JACK_OF_ALL_TRADES_UNIT_ID = "bard_jack_of_all_trades";
const CLERIC_LIFE_DOMAIN_SPELLS_UNIT_ID = "cleric_life_domain_spells";
const DRUID_CIRCLE_LAND_SPELLS_UNIT_ID = "druid_circle_of_the_land_spells";
const PALADIN_OATH_DEVOTION_SPELLS_UNIT_ID = "paladin_oath_of_devotion_spells";
const PALADIN_PALADINS_SMITE_UNIT_ID = "paladin_paladins_smite";
const PALADIN_FAITHFUL_STEED_UNIT_ID = "paladin_faithful_steed";
const RANGER_FAVORED_ENEMY_UNIT_ID = "ranger_favored_enemy";
const SORCERER_DRACONIC_SPELLS_UNIT_ID = "sorcerer_draconic_spells";
const WARLOCK_FIEND_SPELLS_UNIT_ID = "warlock_fiend_spells";
const CLERIC_LIFE_DOMAIN_LEVEL_3_EXPECTED_SPELL_ID = "aid";
const DRUID_CIRCLE_LAND_TEMPERATE_EXPECTED_SPELL_ID = "misty_step";
const PALADIN_OATH_DEVOTION_EXPECTED_SPELL_ID = "protection_from_evil_and_good";
const PALADINS_SMITE_EXPECTED_SPELL_ID = "divine_smite";
const PALADIN_FAITHFUL_STEED_EXPECTED_SPELL_ID = "find_steed";
const RANGER_FAVORED_ENEMY_EXPECTED_SPELL_ID = "hunters_mark";
const SORCERER_DRACONIC_EXPECTED_SPELL_ID = "alter_self";
const WARLOCK_FIEND_EXPECTED_SPELL_ID = "burning_hands";
const DRUID_WILD_SHAPE_KNOWN_FORM_STAT_BLOCK_IDS = [
  authoredStatBlockId("stat_block_rat"),
  authoredStatBlockId("stat_block_riding_horse"),
  authoredStatBlockId("stat_block_spider"),
  authoredStatBlockId("stat_block_wolf"),
] as const;

type ClassFeatureSelectedIdentityResult =
  | "init"
  | "bard-jack-of-all-trades"
  | "cleric-life-domain-spells"
  | "druid-circle-land-spells"
  | "paladin-oath-devotion-spells"
  | "paladins-smite"
  | "paladin-faithful-steed"
  | "ranger-favored-enemy"
  | "sorcerer-draconic-spells"
  | "warlock-fiend-spells";
type ClassFeatureSelectedIdentityUnitId =
  | typeof BARD_JACK_OF_ALL_TRADES_UNIT_ID
  | typeof CLERIC_LIFE_DOMAIN_SPELLS_UNIT_ID
  | typeof DRUID_CIRCLE_LAND_SPELLS_UNIT_ID
  | typeof PALADIN_OATH_DEVOTION_SPELLS_UNIT_ID
  | typeof PALADIN_PALADINS_SMITE_UNIT_ID
  | typeof PALADIN_FAITHFUL_STEED_UNIT_ID
  | typeof RANGER_FAVORED_ENEMY_UNIT_ID
  | typeof SORCERER_DRACONIC_SPELLS_UNIT_ID
  | typeof WARLOCK_FIEND_SPELLS_UNIT_ID;
type ClassFeatureSelectedIdentityProjection = {
  readonly outcome: ClassFeatureSelectedIdentityResult;
  readonly featureUnitId: ClassFeatureSelectedIdentityUnitId | "none";
  readonly spellcastingSourceUnitId: UnitRecord["id"] | "none";
  readonly expectedSpellPresent: boolean;
  readonly spellCount: number;
  readonly abilityCheckBonus: number;
  readonly land: "temperate" | "none";
  readonly accepted: boolean;
};
type ClassFeatureSelectedIdentityDriverAction = Exclude<
  keyof typeof classFeatureSelectedIdentityDriverSchema,
  "init" | "step"
>;
type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly ClassFeatureSelectedIdentityDriverAction[];
  readonly expected: ClassFeatureSelectedIdentityProjection;
};
type SelectedUnitIdentityReplay = {
  readonly taskId:
    | "B4-CLASS-FEATURE-IDENTITY-BATCH-1"
    | "B5-CLASS-FEATURE-IDENTITY-BATCH-2"
    | "B6-CLASS-FEATURE-IDENTITY-BATCH-3"
    | "GH561-PALADIN-FAITHFUL-STEED";
  readonly unitId: ClassFeatureSelectedIdentityUnitId;
  readonly actions: readonly ClassFeatureSelectedIdentityDriverAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const classFeatureSelectedIdentityDriverSchema = {
  init: {},
  doProjectBardJackOfAllTrades: {},
  doProjectClericLifeDomainSpells: {},
  doProjectDruidCircleLandSpells: {},
  doProjectPaladinOathDevotionSpells: {},
  doProjectPaladinsSmite: {},
  doProjectPaladinFaithfulSteed: {},
  doProjectRangerFavoredEnemy: {},
  doProjectSorcererDraconicSpells: {},
  doProjectWarlockFiendSpells: {},
  step: {},
} as const;
const qntStepByDriverAction = {
  doProjectBardJackOfAllTrades: "stepProjectBardJackOfAllTrades",
  doProjectClericLifeDomainSpells: "stepProjectClericLifeDomainSpells",
  doProjectDruidCircleLandSpells: "stepProjectDruidCircleLandSpells",
  doProjectPaladinOathDevotionSpells: "stepProjectPaladinOathDevotionSpells",
  doProjectPaladinsSmite: "stepProjectPaladinsSmite",
  doProjectPaladinFaithfulSteed: "stepProjectPaladinFaithfulSteed",
  doProjectRangerFavoredEnemy: "stepProjectRangerFavoredEnemy",
  doProjectSorcererDraconicSpells: "stepProjectSorcererDraconicSpells",
  doProjectWarlockFiendSpells: "stepProjectWarlockFiendSpells",
} as const satisfies Record<ClassFeatureSelectedIdentityDriverAction, string>;

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Character Sheet class-feature selected identity Unit catalog must build.",
  );
}
const unitLibrary = unitCatalogResult.catalog;

const selectedUnitIdentityReplays = [
  {
    taskId: "B4-CLASS-FEATURE-IDENTITY-BATCH-1",
    unitId: "bard_jack_of_all_trades",
    actions: ["doProjectBardJackOfAllTrades"],
    sequences: [
      {
        name: "selected-bard-jack-of-all-trades-projects-half-proficiency",
        actions: ["doProjectBardJackOfAllTrades"],
        expected: bardJackOfAllTradesProjection(),
      },
    ],
  },
  {
    taskId: "B4-CLASS-FEATURE-IDENTITY-BATCH-1",
    unitId: "cleric_life_domain_spells",
    actions: ["doProjectClericLifeDomainSpells"],
    sequences: [
      {
        name: "selected-cleric-life-domain-spells-project-prepared-access",
        actions: ["doProjectClericLifeDomainSpells"],
        expected: clericLifeDomainSpellsProjection(),
      },
    ],
  },
  {
    taskId: "B4-CLASS-FEATURE-IDENTITY-BATCH-1",
    unitId: "druid_circle_of_the_land_spells",
    actions: ["doProjectDruidCircleLandSpells"],
    sequences: [
      {
        name: "selected-druid-circle-land-spells-project-selected-land-access",
        actions: ["doProjectDruidCircleLandSpells"],
        expected: druidCircleLandSpellsProjection(),
      },
    ],
  },
  {
    taskId: "B5-CLASS-FEATURE-IDENTITY-BATCH-2",
    unitId: "paladin_oath_of_devotion_spells",
    actions: ["doProjectPaladinOathDevotionSpells"],
    sequences: [
      {
        name: "selected-paladin-oath-devotion-spells-project-prepared-access",
        actions: ["doProjectPaladinOathDevotionSpells"],
        expected: paladinOathDevotionSpellsProjection(),
      },
    ],
  },
  {
    taskId: "B5-CLASS-FEATURE-IDENTITY-BATCH-2",
    unitId: "paladin_paladins_smite",
    actions: ["doProjectPaladinsSmite"],
    sequences: [
      {
        name: "selected-paladins-smite-projects-divine-smite-access",
        actions: ["doProjectPaladinsSmite"],
        expected: paladinsSmiteProjection(),
      },
    ],
  },
  {
    taskId: "GH561-PALADIN-FAITHFUL-STEED",
    unitId: "paladin_faithful_steed",
    actions: ["doProjectPaladinFaithfulSteed"],
    sequences: [
      {
        name: "selected-paladin-faithful-steed-projects-find-steed-access",
        actions: ["doProjectPaladinFaithfulSteed"],
        expected: paladinFaithfulSteedProjection(),
      },
    ],
  },
  {
    taskId: "B5-CLASS-FEATURE-IDENTITY-BATCH-2",
    unitId: "ranger_favored_enemy",
    actions: ["doProjectRangerFavoredEnemy"],
    sequences: [
      {
        name: "selected-ranger-favored-enemy-projects-hunters-mark-access",
        actions: ["doProjectRangerFavoredEnemy"],
        expected: rangerFavoredEnemyProjection(),
      },
    ],
  },
  {
    taskId: "B6-CLASS-FEATURE-IDENTITY-BATCH-3",
    unitId: "sorcerer_draconic_spells",
    actions: ["doProjectSorcererDraconicSpells"],
    sequences: [
      {
        name: "selected-sorcerer-draconic-spells-project-prepared-access",
        actions: ["doProjectSorcererDraconicSpells"],
        expected: sorcererDraconicSpellsProjection(),
      },
    ],
  },
  {
    taskId: "B6-CLASS-FEATURE-IDENTITY-BATCH-3",
    unitId: "warlock_fiend_spells",
    actions: ["doProjectWarlockFiendSpells"],
    sequences: [
      {
        name: "selected-warlock-fiend-spells-project-prepared-access",
        actions: ["doProjectWarlockFiendSpells"],
        expected: warlockFiendSpellsProjection(),
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;
const advertisedReplayActions = selectedUnitIdentityReplays.flatMap(
  (replay) => replay.actions,
);

const classFeatureSelectedIdentityStateCheck = stateCheck(
  normalizeClassFeatureSelectedIdentityQuintState,
  compareClassFeatureSelectedIdentityState,
);

describe("Character Sheet class-feature selected identity replay", () => {
  it("replays selected Unit identities deterministically", async () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions =
        new Set<ClassFeatureSelectedIdentityDriverAction>();

      for (const sequence of replay.sequences) {
        const driver = createClassFeatureSelectedIdentityDriver()();

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          const action = driver.actions[actionName];
          if (action === undefined) {
            throw new Error(
              `Missing Character Sheet class-feature selected identity driver action ${actionName}.`,
            );
          }
          await action.handler({});
        }

        const runtime = driver.getState?.();
        if (runtime === undefined) {
          throw new Error(
            "Character Sheet class-feature selected identity driver must expose getState.",
          );
        }
        expect(runtime, `${replay.unitId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });

  it("replays Character Sheet class-feature selected identity parity", async () => {
    await run({
      spec: path.resolve(
        import.meta.dirname,
        "../character-sheet-class-feature-selected-identity.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createClassFeatureSelectedIdentityDriver(),
      backend: "typescript",
      nTraces: Number(process.env["MBT_TRACES"] ?? 1),
      maxSteps: Number(process.env["MBT_STEPS"] ?? 1),
      stateCheck: classFeatureSelectedIdentityStateCheck,
    });
  }, 120_000);

  it("replays every advertised Character Sheet class-feature branch", async () => {
    for (const actionName of advertisedReplayActions) {
      await run({
        spec: path.resolve(
          import.meta.dirname,
          "../character-sheet-class-feature-selected-identity.mbt.qnt",
        ),
        init: "init",
        step: qntStepByDriverAction[actionName],
        driver: createClassFeatureSelectedIdentityDriver(),
        backend: "typescript",
        nTraces: 1,
        maxSteps: 1,
        stateCheck: classFeatureSelectedIdentityStateCheck,
      });
    }
  }, 120_000);
});

function createClassFeatureSelectedIdentityDriver() {
  return defineDriver(classFeatureSelectedIdentityDriverSchema, () => {
    let projection = initialProjection();

    function reset(): void {
      projection = initialProjection();
    }

    return {
      init: reset,
      doProjectBardJackOfAllTrades: () => {
        projection = bardJackOfAllTradesProjection();
      },
      doProjectClericLifeDomainSpells: () => {
        projection = clericLifeDomainSpellsProjection();
      },
      doProjectDruidCircleLandSpells: () => {
        projection = druidCircleLandSpellsProjection();
      },
      doProjectPaladinOathDevotionSpells: () => {
        projection = paladinOathDevotionSpellsProjection();
      },
      doProjectPaladinsSmite: () => {
        projection = paladinsSmiteProjection();
      },
      doProjectPaladinFaithfulSteed: () => {
        projection = paladinFaithfulSteedProjection();
      },
      doProjectRangerFavoredEnemy: () => {
        projection = rangerFavoredEnemyProjection();
      },
      doProjectSorcererDraconicSpells: () => {
        projection = sorcererDraconicSpellsProjection();
      },
      doProjectWarlockFiendSpells: () => {
        projection = warlockFiendSpellsProjection();
      },
      step: () => {},
      getState: () => projection,
    };
  });
}

function initialProjection(): ClassFeatureSelectedIdentityProjection {
  return {
    outcome: "init",
    featureUnitId: "none",
    spellcastingSourceUnitId: "none",
    expectedSpellPresent: false,
    spellCount: 0,
    abilityCheckBonus: 0,
    land: "none",
    accepted: false,
  };
}

function bardJackOfAllTradesProjection(): ClassFeatureSelectedIdentityProjection {
  const result = requireSuccess(
    characterSheetAbilityCheckProficiencyBonus({
      build: classBuild({
        startingClass: authoredUnitId("class_bard"),
        totalLevel: 2,
      }),
      unitLibrary,
      skill: "performance",
      otherProficiencyBonus: CHARACTER_SHEET_NO_OTHER_PROFICIENCY_BONUS,
    }),
  );
  if (result.tag !== "jackOfAllTrades") {
    throw new Error("Expected Jack of All Trades ability check projection.");
  }
  return {
    outcome: "bard-jack-of-all-trades",
    featureUnitId: expectedClassFeatureUnitId(
      result.sourceUnitId,
      BARD_JACK_OF_ALL_TRADES_UNIT_ID,
    ),
    spellcastingSourceUnitId: "none",
    expectedSpellPresent: false,
    spellCount: 0,
    abilityCheckBonus: result.bonus,
    land: "none",
    accepted: true,
  };
}

function clericLifeDomainSpellsProjection(): ClassFeatureSelectedIdentityProjection {
  const access = requiredPreparedSpellAccess(
    classBuild({
      startingClass: authoredUnitId("class_cleric"),
      totalLevel: 3,
      features: [
        {
          kind: "selectedClassChoice",
          selectedFromUnitId: authoredUnitId("class_cleric"),
          unitId: authoredUnitId("subclass_cleric_life_domain"),
        },
      ],
    }),
    CLERIC_LIFE_DOMAIN_SPELLS_UNIT_ID,
  );
  return {
    outcome: "cleric-life-domain-spells",
    featureUnitId: expectedClassFeatureUnitId(
      access.sourceUnitId,
      CLERIC_LIFE_DOMAIN_SPELLS_UNIT_ID,
    ),
    spellcastingSourceUnitId: "none",
    expectedSpellPresent: access.spellIds.includes(
      authoredUnitId(CLERIC_LIFE_DOMAIN_LEVEL_3_EXPECTED_SPELL_ID),
    ),
    spellCount: access.spellIds.length,
    abilityCheckBonus: 0,
    land: "none",
    accepted: true,
  };
}

function druidCircleLandSpellsProjection(): ClassFeatureSelectedIdentityProjection {
  const sheet = requireSuccess(
    rebuildCharacterSheet({
      companion: { tag: "none" },
      characterId: characterSheetId("character:b4-druid-circle-land"),
      build: druidCircleLandBuild(),
      currentHp: Hp(18),
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
      unitLibrary,
      druidWildShapeKnownFormStatBlockIds:
        DRUID_WILD_SHAPE_KNOWN_FORM_STAT_BLOCK_IDS,
      druidCircleLand: { land: "temperate" },
    }),
  );
  const access = requireDefined(
    requireSuccess(
      characterSheetDruidCircleLandPreparedSpellAccess({
        sheet,
        unitLibrary,
      }),
    ),
    "Expected Circle of the Land prepared Spell Access.",
  );
  return {
    outcome: "druid-circle-land-spells",
    featureUnitId: expectedClassFeatureUnitId(
      access.sourceUnitId,
      DRUID_CIRCLE_LAND_SPELLS_UNIT_ID,
    ),
    spellcastingSourceUnitId: access.spellcastingSourceUnitId,
    expectedSpellPresent: access.spellIds.includes(
      authoredUnitId(DRUID_CIRCLE_LAND_TEMPERATE_EXPECTED_SPELL_ID),
    ),
    spellCount: access.spellIds.length,
    abilityCheckBonus: 0,
    land: expectedTemperateLand(access.land),
    accepted: true,
  };
}

function paladinOathDevotionSpellsProjection(): ClassFeatureSelectedIdentityProjection {
  const access = requiredPreparedSpellAccess(
    classBuild({
      startingClass: authoredUnitId("class_paladin"),
      totalLevel: 3,
      features: [
        {
          kind: "selectedClassChoice",
          selectedFromUnitId: authoredUnitId("class_paladin"),
          unitId: authoredUnitId("subclass_paladin_oath_of_devotion"),
        },
      ],
    }),
    PALADIN_OATH_DEVOTION_SPELLS_UNIT_ID,
  );
  return preparedSpellAccessProjection({
    outcome: "paladin-oath-devotion-spells",
    access,
    expectedUnitId: PALADIN_OATH_DEVOTION_SPELLS_UNIT_ID,
    expectedSpellId: authoredUnitId(PALADIN_OATH_DEVOTION_EXPECTED_SPELL_ID),
  });
}

function paladinsSmiteProjection(): ClassFeatureSelectedIdentityProjection {
  const access = requiredPreparedSpellAccess(
    classBuild({
      startingClass: authoredUnitId("class_paladin"),
      totalLevel: 2,
    }),
    PALADIN_PALADINS_SMITE_UNIT_ID,
  );
  return preparedSpellAccessProjection({
    outcome: "paladins-smite",
    access,
    expectedUnitId: PALADIN_PALADINS_SMITE_UNIT_ID,
    expectedSpellId: authoredUnitId(PALADINS_SMITE_EXPECTED_SPELL_ID),
  });
}

function paladinFaithfulSteedProjection(): ClassFeatureSelectedIdentityProjection {
  const access = requiredPreparedSpellAccess(
    classBuild({
      startingClass: authoredUnitId("class_paladin"),
      totalLevel: 5,
    }),
    PALADIN_FAITHFUL_STEED_UNIT_ID,
  );
  return preparedSpellAccessProjection({
    outcome: "paladin-faithful-steed",
    access,
    expectedUnitId: PALADIN_FAITHFUL_STEED_UNIT_ID,
    expectedSpellId: authoredUnitId(PALADIN_FAITHFUL_STEED_EXPECTED_SPELL_ID),
  });
}

function rangerFavoredEnemyProjection(): ClassFeatureSelectedIdentityProjection {
  const access = requiredPreparedSpellAccess(
    classBuild({
      startingClass: authoredUnitId("class_ranger"),
      totalLevel: 2,
    }),
    RANGER_FAVORED_ENEMY_UNIT_ID,
  );
  return preparedSpellAccessProjection({
    outcome: "ranger-favored-enemy",
    access,
    expectedUnitId: RANGER_FAVORED_ENEMY_UNIT_ID,
    expectedSpellId: authoredUnitId(RANGER_FAVORED_ENEMY_EXPECTED_SPELL_ID),
  });
}

function sorcererDraconicSpellsProjection(): ClassFeatureSelectedIdentityProjection {
  const access = requiredPreparedSpellAccess(
    classBuild({
      startingClass: authoredUnitId("class_sorcerer"),
      totalLevel: 3,
      features: [
        {
          kind: "selectedClassChoice",
          selectedFromUnitId: authoredUnitId("class_sorcerer"),
          unitId: authoredUnitId("subclass_sorcerer_draconic_sorcery"),
        },
      ],
    }),
    SORCERER_DRACONIC_SPELLS_UNIT_ID,
  );
  return preparedSpellAccessProjection({
    outcome: "sorcerer-draconic-spells",
    access,
    expectedUnitId: SORCERER_DRACONIC_SPELLS_UNIT_ID,
    expectedSpellId: authoredUnitId(SORCERER_DRACONIC_EXPECTED_SPELL_ID),
  });
}

function warlockFiendSpellsProjection(): ClassFeatureSelectedIdentityProjection {
  const access = requiredPreparedSpellAccess(
    classBuild({
      startingClass: authoredUnitId("class_warlock"),
      totalLevel: 3,
      features: [
        {
          kind: "selectedClassChoice",
          selectedFromUnitId: authoredUnitId("class_warlock"),
          unitId: authoredUnitId("subclass_warlock_fiend_patron"),
        },
      ],
    }),
    WARLOCK_FIEND_SPELLS_UNIT_ID,
  );
  return preparedSpellAccessProjection({
    outcome: "warlock-fiend-spells",
    access,
    expectedUnitId: WARLOCK_FIEND_SPELLS_UNIT_ID,
    expectedSpellId: authoredUnitId(WARLOCK_FIEND_EXPECTED_SPELL_ID),
  });
}

function preparedSpellAccessProjection(input: {
  readonly outcome: ClassFeatureSelectedIdentityResult;
  readonly access: ReturnType<
    typeof characterSheetClassFeaturePreparedSpellAccessesForBuild
  >[number];
  readonly expectedUnitId: ClassFeatureSelectedIdentityUnitId;
  readonly expectedSpellId: UnitRecord["id"];
}): ClassFeatureSelectedIdentityProjection {
  return {
    outcome: input.outcome,
    featureUnitId: expectedClassFeatureUnitId(
      input.access.sourceUnitId,
      input.expectedUnitId,
    ),
    spellcastingSourceUnitId: "none",
    expectedSpellPresent: input.access.spellIds.includes(input.expectedSpellId),
    spellCount: input.access.spellIds.length,
    abilityCheckBonus: 0,
    land: "none",
    accepted: true,
  };
}

function requiredPreparedSpellAccess(
  build: FixtureBuild,
  sourceUnitId: ClassFeatureSelectedIdentityUnitId,
): ReturnType<
  typeof characterSheetClassFeaturePreparedSpellAccessesForBuild
>[number] {
  const access = characterSheetClassFeaturePreparedSpellAccessesForBuild({
    build,
    unitLibrary,
  }).find((candidate) => candidate.sourceUnitId === sourceUnitId);
  if (access !== undefined) return access;
  throw new Error(`Expected prepared Spell Access from ${sourceUnitId}.`);
}

function expectedClassFeatureUnitId(
  actual: UnitRecord["id"],
  expected: ClassFeatureSelectedIdentityUnitId,
): ClassFeatureSelectedIdentityUnitId {
  if (actual === expected) return expected;
  throw new Error(
    `Expected class-feature Unit ${expected}, received ${actual}.`,
  );
}

function expectedTemperateLand(actual: string): "temperate" {
  if (actual === "temperate") return actual;
  throw new Error(
    `Expected Circle of the Land choice temperate, got ${actual}.`,
  );
}

function druidCircleLandBuild(): FixtureBuild {
  return {
    ...classBuild({
      startingClass: authoredUnitId("class_druid"),
      totalLevel: 3,
      features: [
        {
          kind: "selectedClassChoice",
          selectedFromUnitId: authoredUnitId("class_druid"),
          unitId: authoredUnitId("subclass_druid_circle_of_the_land"),
        },
      ],
    }),
    classFeatureLanguages: [
      {
        kind: "classFeatureLanguageGrant",
        sourceUnitId: authoredUnitId("druid_druidic"),
        language: "Druidic",
      },
    ],
    spellcasting: {
      sources: [
        {
          sourceUnitId: authoredUnitId("class_druid"),
          spellcastingAbility: "wis",
          cantrips: [],
          spellbook: [],
          preparedSpells: [],
          spellcastingFocuses: ["druidic_focus"],
        },
      ],
      slotPools: {
        spellcasting: {
          kind: "spellcasting",
          slots: [{ spellLevel: 1, count: 4 }],
        },
      },
    },
  };
}

function classBuild(input: {
  readonly startingClass: UnitRecord["id"];
  readonly totalLevel: 2 | 3 | 5;
  readonly features?: FixtureBuild["features"];
}): FixtureBuild {
  return {
    development: undefined,
    progression: {
      startingClass: classUnitId(input.startingClass),
      advancements: Array.from({ length: input.totalLevel - 1 }, () => ({
        classUnitId: classUnitId(input.startingClass),
        hitPointRule: { tag: "fixedHigherLevelGain" as const },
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
        int: 8,
        wis: 16,
        cha: 10,
      }),
    ),
    proficiencyChoices: [],
    features: input.features ?? [],
    magicInitiateSpellAccesses: [],
    equipment: {
      startingEquipmentCurrencyRemainderCp: copperPieceAmount(0),
      owned: [],
      loadout: {},
    },
  };
}

function normalizeClassFeatureSelectedIdentityQuintState(
  raw: unknown,
): ClassFeatureSelectedIdentityProjection {
  const state = recordField(quintStateRecord(raw), "qState");
  return {
    outcome: outcomeField(state["outcome"]),
    featureUnitId: featureUnitIdField(state["featureUnitId"]),
    spellcastingSourceUnitId: authoredUnitId(
      stringField(
        state["spellcastingSourceUnitId"],
        "qState.spellcastingSourceUnitId",
      ),
    ),
    expectedSpellPresent: booleanField(
      state["expectedSpellPresent"],
      "qState.expectedSpellPresent",
    ),
    spellCount: numberFromQuintInt(state["spellCount"], "qState.spellCount"),
    abilityCheckBonus: numberFromQuintInt(
      state["abilityCheckBonus"],
      "qState.abilityCheckBonus",
    ),
    land: landField(state["land"]),
    accepted: booleanField(state["accepted"], "qState.accepted"),
  };
}

function compareClassFeatureSelectedIdentityState(
  runtime: ClassFeatureSelectedIdentityProjection,
  quint: ClassFeatureSelectedIdentityProjection,
): boolean {
  try {
    expect(runtime).toEqual(quint);
  } catch (error) {
    if (error instanceof Error) throw new Error(error.message);
    throw error;
  }
  return true;
}

function featureUnitIdField(
  raw: unknown,
): ClassFeatureSelectedIdentityProjection["featureUnitId"] {
  if (
    raw === "none" ||
    raw === BARD_JACK_OF_ALL_TRADES_UNIT_ID ||
    raw === CLERIC_LIFE_DOMAIN_SPELLS_UNIT_ID ||
    raw === DRUID_CIRCLE_LAND_SPELLS_UNIT_ID ||
    raw === PALADIN_OATH_DEVOTION_SPELLS_UNIT_ID ||
    raw === PALADIN_PALADINS_SMITE_UNIT_ID ||
    raw === PALADIN_FAITHFUL_STEED_UNIT_ID ||
    raw === RANGER_FAVORED_ENEMY_UNIT_ID ||
    raw === SORCERER_DRACONIC_SPELLS_UNIT_ID ||
    raw === WARLOCK_FIEND_SPELLS_UNIT_ID
  ) {
    return raw;
  }
  throw new Error(
    `Unknown class-feature selected identity Unit id ${String(raw)}.`,
  );
}

function landField(raw: unknown): "temperate" | "none" {
  if (raw === "temperate" || raw === "none") return raw;
  throw new Error(`Unknown Circle of the Land choice ${String(raw)}.`);
}

function quintStateRecord(raw: unknown): Readonly<Record<string, unknown>> {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Expected Quint class-feature selected identity state.");
  }
  return Object.fromEntries(Object.entries(raw));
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

function stringField(raw: unknown, field: string): string {
  if (typeof raw === "string") return raw;
  throw new Error(`Expected string field ${field}.`);
}

function numberFromQuintInt(raw: unknown, field: string): number {
  if (typeof raw === "number") return raw;
  if (typeof raw === "bigint") return Number(raw);
  throw new Error(`Expected Quint integer field ${field}.`);
}

function booleanField(raw: unknown, field: string): boolean {
  if (typeof raw === "boolean") return raw;
  throw new Error(`Expected boolean field ${field}.`);
}

const qntOutcomeByVariant = {
  CharacterSheetClassFeatureSelectedIdentityInit: "init",
  CharacterSheetClassFeatureSelectedIdentityBardJackOfAllTrades:
    "bard-jack-of-all-trades",
  CharacterSheetClassFeatureSelectedIdentityClericLifeDomainSpells:
    "cleric-life-domain-spells",
  CharacterSheetClassFeatureSelectedIdentityDruidCircleLandSpells:
    "druid-circle-land-spells",
  CharacterSheetClassFeatureSelectedIdentityPaladinOathDevotionSpells:
    "paladin-oath-devotion-spells",
  CharacterSheetClassFeatureSelectedIdentityPaladinsSmite: "paladins-smite",
  CharacterSheetClassFeatureSelectedIdentityPaladinFaithfulSteed:
    "paladin-faithful-steed",
  CharacterSheetClassFeatureSelectedIdentityRangerFavoredEnemy:
    "ranger-favored-enemy",
  CharacterSheetClassFeatureSelectedIdentitySorcererDraconicSpells:
    "sorcerer-draconic-spells",
  CharacterSheetClassFeatureSelectedIdentityWarlockFiendSpells:
    "warlock-fiend-spells",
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

function requireSuccess<T, E>(result: Result.Result<T, E>): T {
  if (Result.isSuccess(result)) return result.success;
  const failure = result.failure;
  if (
    failure !== null &&
    typeof failure === "object" &&
    "message" in failure &&
    typeof failure.message === "string"
  ) {
    throw new Error(failure.message);
  }
  throw new Error(JSON.stringify(failure));
}

function requireDefined<T>(value: T, message: string): NonNullable<T> {
  if (value !== undefined && value !== null) return value;
  throw new Error(message);
}
