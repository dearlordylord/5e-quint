import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import {
  resolveBattleRuntimeSubject,
  type BattleRuntimeResolutionResult,
} from "@dnd/battle-runtime/consumer-protocol";
import type { BattleSheetHistory } from "./battle-creature-init.ts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import {
  statBlockId as authoredStatBlockId,
  unitId as authoredUnitId,
} from "@dnd/shared/game-facts";
import {
  battleActSpellSlotPresentation,
  battleCharacterExecutionScopeRef,
  battleExecutionScopeOrdinal,
  battleId,
  battleProcedureExecutionRef,
  battleResourcePoolExecutionRef,
  combatantId,
  discoverBattleActs,
  initiativeScore,
  resolveBattleSubject,
  spellSlotInvocationRef,
  startBattle,
  type AvailableBattleAct,
  type AuthoredStatBlockBattleInitInput,
  type BattleAttackExecutionSelection,
  type BattleCreatureState,
  type BattleD20TestRoll,
  type BattleFill,
  type BattleHole,
  BattleProcedureExecutionRef,
  BattleResourcePoolExecutionRef,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleSavingThrowOutcome,
  type BattleState,
  type BattleSubject,
  type CombatantId,
  type SpellSlotProcedure,
} from "@dnd/battle-runtime";
import {
  abilityScoreAssignment,
  characterEquipmentItemId,
  characterEquipmentItemUnitId,
  choiceCardinalityBounds,
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  copperPieceAmount,
  progressionClassPath,
  sorcererMetamagicOptionId,
  type CharacterBuildProjection,
  type CharacterProgression,
  type CreationChoiceOptionId,
  type CreationFill,
  type CreationHole,
} from "@dnd/character-creation-runtime";

import {
  completeCreationDraftWithFill,
  completeSupportedProgressionDraft,
  testProgression,
  testUnitChoiceSourceKey,
} from "@dnd/character-creation-runtime/test-support";
import { Match, Option } from "effect";
import {
  characterSheetId,
  rebuildCharacterSheet,
  type CharacterSheet,
  type CharacterSheetDruidCircleLand,
  type CharacterSheetResourceExpenditure,
} from "@dnd/character-sheet-runtime";
import {
  DieRollResult,
  Hp,
  NonNegativeInteger,
  PositiveInteger,
  movementFeet,
} from "@dnd/shared/types";
import { srdStatBlockCollection } from "@dnd/surface/surface/stat-block-catalog";
import { buildStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog-core";
import type { StatBlockRecord, UnitRecord } from "@dnd/surface/surface/types";
import { characterSheetBattleInit } from "./index.ts";
import { testAmmunitionStocksForStatBlock } from "./ammunition-stock.test-support.ts";
import { requireResultSuccess as requireSuccess } from "./result.test-support.ts";

export { requireSuccess };
export { equipmentItemIdForTest } from "../../character-creation-runtime/src/magic-item.test-support.ts";

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
const statBlockCatalogResult = buildStatBlockCatalog({
  collections: [srdStatBlockCollection],
});
if (unitCatalogResult.tag !== "ok" || statBlockCatalogResult.tag !== "ok") {
  throw new Error("SDK integration test catalogs must build.");
}

const canonicalUnitLibrary = unitCatalogResult.catalog;

export const syntheticFinesseWeaponUnitId = authoredUnitId(
  "synthetic_weapon_finesse_needle",
);
export const syntheticFinesseWeaponName = "Synthetic Finesse Needle";
export const syntheticRangedWeaponUnitId = authoredUnitId(
  "synthetic_weapon_ranged_launcher",
);
export const syntheticRangedWeaponName = "Synthetic Ranged Launcher";

const syntheticAdmittedMasteryUnitId = authoredUnitId(
  "synthetic_mastery_guarding_cut",
);
const syntheticAdmittedMasteryName = "Synthetic Guarding Cut";

const canonicalDagger = canonicalUnitLibrary.requireUnit("weapon_dagger");
const canonicalShortbow = canonicalUnitLibrary.requireUnit("weapon_shortbow");
const canonicalSap = canonicalUnitLibrary.requireUnit("mastery_sap");
if (
  canonicalDagger.kind !== "weapon" ||
  canonicalShortbow.kind !== "weapon" ||
  canonicalSap.kind !== "mastery"
) {
  throw new Error("SDK integration synthetic weapon fixtures must decode.");
}

const syntheticAdmittedMastery = decodeUnitRecordSync({
  ...canonicalSap,
  id: syntheticAdmittedMasteryUnitId,
  name: syntheticAdmittedMasteryName,
  provenance: {
    kind: "synthetic-test",
    section: "weapon definition integration fixture",
  },
});
const syntheticFinesseWeapon = decodeUnitRecordSync({
  ...canonicalDagger,
  id: syntheticFinesseWeaponUnitId,
  name: syntheticFinesseWeaponName,
  category: "martial",
  masteryUnitId: syntheticAdmittedMasteryUnitId,
  provenance: {
    kind: "synthetic-test",
    section: "weapon definition integration fixture",
  },
});
const syntheticRangedWeapon = decodeUnitRecordSync({
  ...canonicalShortbow,
  id: syntheticRangedWeaponUnitId,
  name: syntheticRangedWeaponName,
  masteryUnitId: syntheticAdmittedMasteryUnitId,
  provenance: {
    kind: "synthetic-test",
    section: "weapon definition integration fixture",
  },
});
if (
  syntheticAdmittedMastery.kind !== "mastery" ||
  syntheticFinesseWeapon.kind !== "weapon" ||
  syntheticRangedWeapon.kind !== "weapon"
) {
  throw new Error("SDK integration synthetic weapon fixtures must decode.");
}

const syntheticWeaponGraphUnits: readonly UnitRecord[] = [
  syntheticFinesseWeapon,
  syntheticRangedWeapon,
  syntheticAdmittedMastery,
];

export const unitLibrary = canonicalUnitLibrary;
export const syntheticFinesseWeaponUnitLibrary: UnitCatalog = {
  getUnit: (id) => {
    const synthetic = syntheticWeaponGraphUnits.find((unit) => unit.id === id);
    return synthetic === undefined
      ? canonicalUnitLibrary.getUnit(id)
      : Option.some(synthetic);
  },
  listUnits: () => [
    ...canonicalUnitLibrary.listUnits(),
    ...syntheticWeaponGraphUnits,
  ],
  requireUnit: (id) => {
    const synthetic = syntheticWeaponGraphUnits.find((unit) => unit.id === id);
    return synthetic ?? canonicalUnitLibrary.requireUnit(id);
  },
};
export const statBlockCatalog = statBlockCatalogResult.catalog;

/** The SRD's Nick mastery record, given a mechanics family Battle lacks. */
const unsupportedNickMastery: UnitRecord = {
  ...canonicalUnitLibrary.requireUnit("mastery_nick"),
  ...{ mechanics: { family: "synthetic_mastery_family" } },
} as UnitRecord;

/**
 * The canonical library with Nick's record replaced by one Battle cannot run,
 * so tests can still reach the unsupported selected mastery path.
 */
export const unsupportedNickUnitLibrary: UnitCatalog = {
  getUnit: (id) =>
    id === unsupportedNickMastery.id
      ? Option.some(unsupportedNickMastery)
      : canonicalUnitLibrary.getUnit(id),
  listUnits: () =>
    canonicalUnitLibrary
      .listUnits()
      .map((unit) =>
        unit.id === unsupportedNickMastery.id ? unsupportedNickMastery : unit,
      ),
  requireUnit: (id) =>
    id === unsupportedNickMastery.id
      ? unsupportedNickMastery
      : canonicalUnitLibrary.requireUnit(id),
};

export function battleProcedureExecutionRefForTest(
  discriminator: string,
): BattleProcedureExecutionRef {
  let ordinal = 2_166_136_261;
  for (const character of discriminator) {
    ordinal = Math.imul(ordinal ^ character.charCodeAt(0), 16_777_619) >>> 0;
  }
  const scopeRef = battleCharacterExecutionScopeRef(
    battleId("battle-sdk-integration-test-reference"),
    combatantId("sdk-integration-test-reference-owner"),
    battleExecutionScopeOrdinal(ordinal),
  );
  return battleProcedureExecutionRef(scopeRef, NonNegativeInteger(0));
}

export function battleResourcePoolExecutionRefForTest(
  discriminator: string,
): BattleResourcePoolExecutionRef {
  let ordinal = 2_166_136_261;
  for (const character of discriminator) {
    ordinal = Math.imul(ordinal ^ character.charCodeAt(0), 16_777_619) >>> 0;
  }
  const scopeRef = battleCharacterExecutionScopeRef(
    battleId("battle-sdk-integration-test-resource-reference"),
    combatantId("sdk-integration-test-resource-owner"),
    battleExecutionScopeOrdinal(ordinal),
  );
  return battleResourcePoolExecutionRef(scopeRef, NonNegativeInteger(0));
}

export function battleProcedureExecutionRefForHole(
  hole: BattleHole,
): BattleProcedureExecutionRef {
  if ("procedureRef" in hole && hole.procedureRef !== undefined) {
    return hole.procedureRef;
  }
  if ("sourceProcedureRef" in hole) return hole.sourceProcedureRef;
  if (
    hole.kind === "targetChoice" &&
    hole.spellTargetSpatialFactRequest !== undefined
  ) {
    return hole.spellTargetSpatialFactRequest.sourceProcedureRef;
  }
  if (
    "spell" in hole &&
    typeof hole.spell === "object" &&
    hole.spell !== null &&
    "sourceProcedureRef" in hole.spell &&
    typeof hole.spell.sourceProcedureRef === "string"
  ) {
    return BattleProcedureExecutionRef.make(hole.spell.sourceProcedureRef);
  }
  throw new Error("Expected an execution-bound Battle hole.");
}

type CharacterCombatantState = BattleCreatureState & {
  readonly origin: Extract<
    BattleCreatureState["origin"],
    { readonly kind: "character" }
  >;
};
type CharacterBuildSpellcastingSource = NonNullable<
  FixtureBuild["spellcasting"]
>["sources"][number];
type CastActionSpellSubject = Extract<
  BattleSubject,
  { readonly tag: "actionSpell" }
> & {
  readonly mode: { readonly tag: "cast" };
};
type CastActionSpellAct = AvailableBattleAct & {
  readonly subject: CastActionSpellSubject;
};

type FixtureHistory = BattleSheetHistory;

export type FixtureBuild<History extends FixtureHistory = FixtureHistory> =
  CharacterBuildProjection & { readonly development: History };

type SheetFixture<History extends FixtureHistory = FixtureHistory> = {
  readonly sheet: CharacterSheet<History>;
  readonly combatantId: CombatantId;
  readonly initiative: number;
  readonly unitLibrary?: UnitCatalog;
};

export function battleFromSheets(input: {
  readonly battleIdText: string;
  readonly characters: readonly SheetFixture[];
  readonly monsters: readonly AuthoredStatBlockBattleInitInput[];
}): BattleState {
  return battleSessionFromSheets(input).state;
}

export function battleSessionFromSheets(input: {
  readonly battleIdText: string;
  readonly characters: readonly SheetFixture[];
  readonly monsters: readonly AuthoredStatBlockBattleInitInput[];
  readonly ammunitionStocksByCombatant?: ReadonlyMap<
    CombatantId,
    Parameters<typeof characterSheetBattleInit>[0]["ammunitionStocks"]
  >;
  readonly hidePrerequisites?: Parameters<
    typeof startBattle
  >[0]["hidePrerequisites"];
}): BattleRuntimeSession {
  const characterInits = input.characters.map((character) =>
    requireSuccess(
      characterSheetBattleInit({
        sheet: character.sheet,
        combatantId: character.combatantId,
        displayName: character.sheet.characterId,
        initiative: initiativeScore(character.initiative),
        ammunitionStocks:
          input.ammunitionStocksByCombatant?.get(character.combatantId) ?? [],
        unitLibrary: character.unitLibrary ?? unitLibrary,
        statBlockCatalog,
      }),
    ),
  );
  return requireSuccess(
    startBattle({
      battleId: battleId(input.battleIdText),
      combatants: [...characterInits, ...input.monsters],
      ...(input.hidePrerequisites === undefined
        ? {}
        : { hidePrerequisites: input.hidePrerequisites }),
    }),
  );
}

export function characterSheet<History extends FixtureHistory>(input: {
  readonly characterIdText: string;
  readonly combatantId: CombatantId;
  readonly build: FixtureBuild<History>;
  readonly initiative: number;
  readonly currentHp?: number;
  readonly heroicInspiration?: Parameters<
    typeof rebuildCharacterSheet
  >[0]["heroicInspiration"];
  readonly druidWildShapeKnownFormStatBlockIds?: readonly StatBlockRecord["id"][];
  readonly druidCircleLand?: CharacterSheetDruidCircleLand;
  readonly fiendishResilience?: NonNullable<
    Parameters<typeof rebuildCharacterSheet>[0]["fiendishResilience"]
  >;
  readonly resourceExpenditures?: readonly CharacterSheetResourceExpenditure[];
  readonly unitLibrary?: UnitCatalog;
}): SheetFixture<History> {
  return {
    combatantId: input.combatantId,
    initiative: input.initiative,
    ...(input.unitLibrary === undefined
      ? {}
      : { unitLibrary: input.unitLibrary }),
    sheet: requireSuccess(
      rebuildCharacterSheet({
        characterId: characterSheetId(input.characterIdText),
        build: input.build,
        hitPointMaximumReduction: Hp(0),
        ...(input.currentHp === undefined
          ? {}
          : { currentHp: Hp(input.currentHp) }),
        ...(input.heroicInspiration === undefined
          ? {}
          : { heroicInspiration: input.heroicInspiration }),
        tempHp: Hp(0),
        conditions: [],
        companion: { tag: "none" },
        unitLibrary: input.unitLibrary ?? unitLibrary,
        ...(input.druidWildShapeKnownFormStatBlockIds === undefined
          ? {}
          : {
              druidWildShapeKnownFormStatBlockIds:
                input.druidWildShapeKnownFormStatBlockIds,
              statBlockCatalog,
            }),
        ...(input.druidCircleLand === undefined
          ? {}
          : { druidCircleLand: input.druidCircleLand }),
        ...(input.fiendishResilience === undefined
          ? {}
          : { fiendishResilience: input.fiendishResilience }),
        ...(input.resourceExpenditures === undefined
          ? {}
          : { resourceExpenditures: input.resourceExpenditures }),
      }),
    ),
  };
}

function levelFiveBaseBuild(input: {
  readonly classUnitId: UnitRecord["id"];
  readonly abilityScores?: Parameters<typeof abilityScoreAssignment>[0];
  readonly equipment?: FixtureBuild["equipment"];
  readonly features?: FixtureBuild["features"];
  readonly spellcasting?: FixtureBuild["spellcasting"];
}): FixtureBuild {
  return {
    development: undefined,
    progression: {
      startingClass: classUnitId(input.classUnitId),
      advancements: Array.from({ length: 4 }, () => ({
        classUnitId: classUnitId(input.classUnitId),
        hitPointRule: { tag: "fixedHigherLevelGain" as const },
        constitutionModifierAtGain: 2,
      })),
    },
    background: authoredUnitId("background_soldier"),
    species: authoredUnitId("species_orc"),
    originLanguages: ["Common", "Dwarvish", "Goblin"],
    classFeatureLanguages: [],
    alignment: { order: "lawful", morality: "good" },
    abilityScores: requireSuccess(
      abilityScoreAssignment(
        input.abilityScores ?? {
          str: 16,
          dex: 14,
          con: 14,
          int: 10,
          wis: 10,
          cha: 10,
        },
      ),
    ),
    proficiencyChoices: [],
    features: input.features ?? [],
    ...(input.spellcasting === undefined
      ? {}
      : { spellcasting: input.spellcasting }),
    magicInitiateSpellAccesses: [],
    equipment: input.equipment ?? {
      startingEquipmentCurrencyRemainderCp: copperPieceAmount(0),
      owned: [],
      loadout: {},
    },
  };
}

export function levelFiveMartialBuild(input: {
  readonly classUnitId: UnitRecord["id"];
  readonly weaponUnitId: UnitRecord["id"];
  readonly abilityScores?: Parameters<typeof abilityScoreAssignment>[0];
}): FixtureBuild {
  const weaponItemId = characterEquipmentItemId({
    slot: "main",
    unitId: requireSuccess(characterEquipmentItemUnitId(input.weaponUnitId)),
  });
  return levelFiveBaseBuild({
    classUnitId: input.classUnitId,
    ...(input.abilityScores === undefined
      ? {}
      : { abilityScores: input.abilityScores }),
    equipment: {
      startingEquipmentCurrencyRemainderCp: copperPieceAmount(0),
      owned: [
        {
          kind: "catalogItem",
          itemId: weaponItemId,
          quantity: PositiveInteger(1),
        },
      ],
      loadout: {
        weapon: { itemId: weaponItemId, grip: "one_handed" },
      },
    },
  });
}

export function legalFighterBuild(
  fighterLevel: 4 | 5,
  equipmentPurchase?: readonly CreationChoiceOptionId[],
): FixtureBuild {
  const draft = completeCreationDraftWithFill({
    draftId: `draft:l${fighterLevel}-sdk-legal-fighter`,
    unitLibrary,
    fillForHole: (hole) =>
      fighterCreationFill(hole, fighterLevel, equipmentPurchase),
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") {
    throw new Error(
      `Expected finalized level-${fighterLevel} Fighter build, received ${creationFinalizationResultSummary(result)}`,
    );
  }
  return result.build;
}

export function levelFiveLegalFighterBuild(): FixtureBuild {
  return legalFighterBuild(5);
}

export function levelFiveWizardBuild(input: {
  readonly preparedSpells: readonly UnitRecord["id"][];
}): FixtureBuild {
  const wizardChoices = levelFiveWizardChoices(input.preparedSpells);
  const draft = completeCreationDraftWithFill({
    draftId: `draft:l5-sdk-wizard-${input.preparedSpells.join("-")}`,
    unitLibrary,
    fillForHole: (hole) => levelFiveWizardCreationFill(hole, wizardChoices),
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") {
    throw new Error(
      `Expected finalized level-5 Wizard build, received ${creationFinalizationResultSummary(result)}`,
    );
  }
  return result.build;
}

type LevelFiveWizardChoices = {
  readonly classSpellbook: readonly UnitRecord["id"][];
  readonly featureSpellbook: readonly UnitRecord["id"][];
  readonly preparedSpells: readonly UnitRecord["id"][];
};

type LevelFiveFighterChoicePreference =
  | {
      readonly kind: "specific";
      readonly optionIds: readonly CreationChoiceOptionId[];
    }
  | { readonly kind: "any" };

const levelFiveWizardCantrips = [
  authoredUnitId("light"),
  authoredUnitId("fire_bolt"),
  authoredUnitId("ray_of_frost"),
  authoredUnitId("minor_illusion"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;

const levelFiveWizardBaseClassSpellbook = [
  authoredUnitId("detect_magic"),
  authoredUnitId("feather_fall"),
  authoredUnitId("false_life"),
  authoredUnitId("mage_armor"),
  authoredUnitId("magic_missile"),
  authoredUnitId("ray_of_sickness"),
  authoredUnitId("shield"),
  authoredUnitId("sleep"),
  authoredUnitId("thunderwave"),
  authoredUnitId("burning_hands"),
  authoredUnitId("chromatic_orb"),
  authoredUnitId("acid_arrow"),
  authoredUnitId("darkness"),
  authoredUnitId("misty_step"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;

const levelFiveWizardBasePreparedSpells = [
  authoredUnitId("detect_magic"),
  authoredUnitId("feather_fall"),
  authoredUnitId("false_life"),
  authoredUnitId("mage_armor"),
  authoredUnitId("magic_missile"),
  authoredUnitId("ray_of_sickness"),
  authoredUnitId("shield"),
  authoredUnitId("thunderwave"),
  authoredUnitId("burning_hands"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;

const levelFiveWizardFeatureSpellbook = [
  authoredUnitId("continual_flame"),
  authoredUnitId("shatter"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
const levelFiveWizardFeatureSpellbookIds: ReadonlySet<UnitRecord["id"]> =
  new Set(levelFiveWizardFeatureSpellbook);
const levelFiveFullCasterSpellSlots = [
  { spellLevel: 1, count: 4 },
  { spellLevel: 2, count: 3 },
  { spellLevel: 3, count: 2 },
] as const;
export const levelFiveDruidWildShapeKnownFormStatBlockIds = [
  authoredStatBlockId("stat_block_rat"),
  authoredStatBlockId("stat_block_riding_horse"),
  authoredStatBlockId("stat_block_spider"),
  authoredStatBlockId("stat_block_wolf"),
  authoredStatBlockId("stat_block_lizard"),
  authoredStatBlockId("stat_block_cat"),
] as const satisfies ReadonlyArray<StatBlockRecord["id"]>;

function levelFiveWizardChoices(
  requiredPreparedSpells: readonly UnitRecord["id"][],
): LevelFiveWizardChoices {
  if (
    requiredPreparedSpells.some((spellId) =>
      levelFiveWizardFeatureSpellbookIds.has(spellId),
    )
  ) {
    throw new Error(
      "Level-5 Wizard tracer fixture required spells must not overlap Evocation Savant feature spellbook choices.",
    );
  }
  const classSpellbook = chooseDistinctOptions(
    requiredPreparedSpells,
    levelFiveWizardBaseClassSpellbook,
    14,
  );
  return {
    classSpellbook,
    featureSpellbook: levelFiveWizardFeatureSpellbook,
    preparedSpells: chooseDistinctOptions(
      requiredPreparedSpells,
      levelFiveWizardBasePreparedSpells.filter((spellId) =>
        classSpellbook.includes(spellId),
      ),
      9,
    ),
  };
}

function chooseDistinctOptions<T>(
  required: readonly T[],
  fallback: readonly T[],
  count: number,
): readonly T[] {
  const selected: T[] = [];
  for (const option of [...required, ...fallback]) {
    if (!selected.includes(option)) {
      selected.push(option);
    }
    if (selected.length === count) return selected;
  }
  throw new Error(
    `Expected ${count} distinct Wizard fixture options, found ${selected.length}.`,
  );
}

function fighterCreationProgression(fighterLevel: 4 | 5): CharacterProgression {
  const fighterClassUnitId = classUnitId(authoredUnitId("class_fighter"));
  return {
    startingClass: fighterClassUnitId,
    advancements: Array.from({ length: fighterLevel - 1 }, () => ({
      classUnitId: fighterClassUnitId,
      hitPointRule: { tag: "fixedHigherLevelGain" as const },
    })),
  };
}

function fighterCreationFill(
  hole: CreationHole,
  fighterLevel: 4 | 5,
  equipmentPurchase: readonly CreationChoiceOptionId[] | undefined,
): CreationFill {
  return Match.value(hole).pipe(
    Match.when(
      { kind: "progression" },
      (hole): Extract<CreationFill, { kind: "progression" }> => ({
        kind: "progression",
        holeId: hole.holeId,
        classPath: progressionClassPath(
          fighterCreationProgression(fighterLevel),
        ),
      }),
    ),
    Match.when(
      { kind: "abilityScores" },
      (hole): Extract<CreationFill, { kind: "abilityScores" }> => {
        return {
          kind: "abilityScores",
          holeId: hole.holeId,
          method: "standardArray",
          value: requireSuccess(
            abilityScoreAssignment({
              str: 15,
              dex: 14,
              con: 13,
              int: 8,
              wis: 10,
              cha: 12,
            }),
          ),
        };
      },
    ),
    Match.when(
      { kind: "choice" },
      (hole): Extract<CreationFill, { kind: "choice" }> => {
        const optionIds = hole.options.map((option) => option.optionId);
        const source = hole.source;
        const preference =
          equipmentPurchase !== undefined &&
          source.tag === "unitChoice" &&
          source.unitId === "class_fighter" &&
          source.choiceKey === "equipment_purchase"
            ? { kind: "specific" as const, optionIds: equipmentPurchase }
            : fighterChoicePreference(hole);
        if (preference === undefined) {
          throw new Error(
            `No level-${fighterLevel} Fighter fixture preference for hole ${hole.holeId}.`,
          );
        }
        const preferredOptionIds =
          preference.kind === "any" ? optionIds : preference.optionIds;
        const holeOptionIds = new Set(optionIds);
        const missingOptionIds = preferredOptionIds.filter(
          (optionId) => !holeOptionIds.has(optionId),
        );
        if (missingOptionIds.length > 0) {
          throw new Error(
            `Level-${fighterLevel} Fighter fixture hole ${hole.holeId} is missing preferred options ${JSON.stringify(
              missingOptionIds,
            )}.`,
          );
        }

        const maxChoices = choiceCardinalityBounds(hole.cardinality).max;
        if (
          preference.kind === "specific" &&
          preferredOptionIds.length !== maxChoices
        ) {
          throw new Error(
            `Level-${fighterLevel} Fighter fixture hole ${hole.holeId} expected ${maxChoices} preferred options, received ${preferredOptionIds.length}.`,
          );
        }
        const selectedOptionIds = preferredOptionIds.slice(0, maxChoices);

        if (selectedOptionIds.length !== maxChoices) {
          throw new Error(
            `Not enough options for level-${fighterLevel} Fighter fixture hole ${hole.holeId}.`,
          );
        }

        return {
          kind: "choice",
          holeId: hole.holeId,
          optionIds: selectedOptionIds,
        };
      },
    ),
    Match.exhaustive,
  );
}

function fighterChoicePreference(
  hole: Extract<CreationHole, { readonly kind: "choice" }>,
): LevelFiveFighterChoicePreference | undefined {
  const source = hole.source;
  if (source.tag === "draft") {
    if (source.path === "draft.background") {
      return {
        kind: "specific",
        optionIds: [creationChoiceOptionId("background_soldier")],
      };
    }
    if (source.path === "draft.species") {
      return {
        kind: "specific",
        optionIds: [creationChoiceOptionId("species_orc")],
      };
    }
    if (source.path === "draft.languages") {
      return {
        kind: "specific",
        optionIds: [
          creationChoiceOptionId("Dwarvish"),
          creationChoiceOptionId("Goblin"),
        ],
      };
    }
    if (source.path === "draft.alignment") {
      return {
        kind: "specific",
        optionIds: [creationChoiceOptionId("lawful_good")],
      };
    }
    return undefined;
  }

  if (source.tag === "loadout") {
    if (
      source.equipmentUnitId === "armor_chain_mail" &&
      source.slot === "armor"
    ) {
      return {
        kind: "specific",
        optionIds: [creationChoiceOptionId("worn")],
      };
    }
    if (
      source.equipmentUnitId === "equipment_shield" &&
      source.slot === "shield"
    ) {
      return {
        kind: "specific",
        optionIds: [creationChoiceOptionId("wielded")],
      };
    }
    if (
      source.equipmentUnitId === "weapon_longsword" &&
      source.slot === "weapon"
    ) {
      return {
        kind: "specific",
        optionIds: [creationChoiceOptionId("wielded_one_handed")],
      };
    }
    return undefined;
  }

  const optionIds = fighterUnitChoicePreferredOptionIds(
    source.unitId,
    source.choiceKey,
  )?.map(creationChoiceOptionId);
  return optionIds === undefined ? undefined : { kind: "specific", optionIds };
}

function fighterUnitChoicePreferredOptionIds(
  unitId: UnitRecord["id"],
  choiceKey: string,
): readonly UnitRecord["id"][] | undefined {
  if (unitId === "class_fighter") {
    if (choiceKey === "class_skill_proficiency_choice") {
      return [authoredUnitId("perception"), authoredUnitId("survival")];
    }
    if (choiceKey === "class_subclass_choice") {
      return [authoredUnitId("subclass_fighter_champion")];
    }
    if (choiceKey === "class_equipment_choice") {
      return [authoredUnitId("option_c")];
    }
    if (choiceKey === "equipment_purchase") {
      return [
        authoredUnitId("armor_chain_mail"),
        authoredUnitId("weapon_longsword"),
        authoredUnitId("equipment_shield"),
      ];
    }
  }

  if (
    unitId === "fighter_fighting_style" &&
    choiceKey === "class_feature_feat_choice"
  ) {
    return [authoredUnitId("defense")];
  }

  if (
    unitId === "fighter_weapon_mastery" &&
    choiceKey === "weapon_mastery_options"
  ) {
    return [
      authoredUnitId("weapon_longsword"),
      authoredUnitId("weapon_spear"),
      authoredUnitId("weapon_flail"),
      authoredUnitId("weapon_greataxe"),
    ];
  }

  if (
    unitId === "fighter_ability_score_improvement_l4" &&
    choiceKey === "class_feature_feat_choice"
  ) {
    return [authoredUnitId("feat_ability_score_improvement")];
  }

  if (
    unitId === "fighter_ability_score_improvement_l4" &&
    choiceKey === "class_feature_ability_score_increase_choice"
  ) {
    return [authoredUnitId("ability_score:str:+2:max20")];
  }

  if (unitId === "background_soldier") {
    if (choiceKey === "background_ability_score_increase") {
      return [authoredUnitId("two_and_one:str:con")];
    }
    if (choiceKey === "background_tool_choice") {
      return [authoredUnitId("tool_dice_set")];
    }
    if (choiceKey === "background_equipment_choice") {
      return [authoredUnitId("option_b")];
    }
  }

  return undefined;
}

function levelFiveWizardProgression(): CharacterProgression {
  const wizardClassUnitId = classUnitId(authoredUnitId("class_wizard"));
  return {
    startingClass: wizardClassUnitId,
    advancements: Array.from({ length: 4 }, () => ({
      classUnitId: wizardClassUnitId,
      hitPointRule: { tag: "fixedHigherLevelGain" as const },
    })),
  };
}

function levelFiveWizardCreationFill(
  hole: CreationHole,
  choices: LevelFiveWizardChoices,
): CreationFill {
  return Match.value(hole).pipe(
    Match.when(
      { kind: "progression" },
      (hole): Extract<CreationFill, { kind: "progression" }> => ({
        kind: "progression",
        holeId: hole.holeId,
        classPath: progressionClassPath(levelFiveWizardProgression()),
      }),
    ),
    Match.when(
      { kind: "abilityScores" },
      (hole): Extract<CreationFill, { kind: "abilityScores" }> => {
        return {
          kind: "abilityScores",
          holeId: hole.holeId,
          method: "standardArray",
          value: requireSuccess(
            abilityScoreAssignment({
              str: 8,
              dex: 14,
              con: 13,
              int: 15,
              wis: 10,
              cha: 12,
            }),
          ),
        };
      },
    ),
    Match.when(
      { kind: "choice" },
      (hole): Extract<CreationFill, { kind: "choice" }> => {
        const optionIds = hole.options.map((option) => option.optionId);
        const preference = levelFiveWizardChoicePreference(hole, choices);
        if (preference === undefined) {
          throw new Error(
            `No level-5 Wizard fixture preference for hole ${hole.holeId}.`,
          );
        }
        const preferredOptionIds =
          preference.kind === "any" ? optionIds : preference.optionIds;
        const holeOptionIds = new Set(optionIds);
        const missingOptionIds = preferredOptionIds.filter(
          (optionId) => !holeOptionIds.has(optionId),
        );
        if (missingOptionIds.length > 0) {
          throw new Error(
            `Level-5 Wizard fixture hole ${hole.holeId} is missing preferred options ${JSON.stringify(
              missingOptionIds,
            )}.`,
          );
        }

        const maxChoices = choiceCardinalityBounds(hole.cardinality).max;
        if (
          preference.kind === "specific" &&
          preferredOptionIds.length !== maxChoices
        ) {
          throw new Error(
            `Level-5 Wizard fixture hole ${hole.holeId} expected ${maxChoices} preferred options, received ${preferredOptionIds.length}.`,
          );
        }
        const selectedOptionIds = preferredOptionIds.slice(0, maxChoices);

        if (selectedOptionIds.length !== maxChoices) {
          throw new Error(
            `Not enough options for level-5 Wizard fixture hole ${hole.holeId}.`,
          );
        }

        return {
          kind: "choice",
          holeId: hole.holeId,
          optionIds: selectedOptionIds,
        };
      },
    ),
    Match.exhaustive,
  );
}

type LevelFiveWizardChoicePreference =
  | {
      readonly kind: "specific";
      readonly optionIds: readonly CreationChoiceOptionId[];
    }
  | { readonly kind: "any" };

function levelFiveWizardChoicePreference(
  hole: Extract<CreationHole, { readonly kind: "choice" }>,
  choices: LevelFiveWizardChoices,
): LevelFiveWizardChoicePreference | undefined {
  const source = hole.source;
  if (source.tag === "draft") {
    if (source.path === "draft.background") {
      return {
        kind: "specific",
        optionIds: [creationChoiceOptionId("background_criminal")],
      };
    }
    if (source.path === "draft.species") {
      return {
        kind: "specific",
        optionIds: [creationChoiceOptionId("species_orc")],
      };
    }
    if (source.path === "draft.languages") {
      return {
        kind: "specific",
        optionIds: [
          creationChoiceOptionId("Dwarvish"),
          creationChoiceOptionId("Goblin"),
        ],
      };
    }
    if (source.path === "draft.alignment") {
      return {
        kind: "specific",
        optionIds: [creationChoiceOptionId("lawful_good")],
      };
    }
    return undefined;
  }

  if (source.tag === "loadout") {
    return { kind: "any" };
  }

  if (source.tag !== "unitChoice") {
    return undefined;
  }

  if (
    source.unitId === "class_wizard" &&
    source.choiceKey === "equipment_purchase"
  ) {
    return { kind: "any" };
  }

  const optionIds = levelFiveWizardUnitChoicePreferredOptionIds(
    source.unitId,
    source.choiceKey,
    choices,
  )?.map(creationChoiceOptionId);
  return optionIds === undefined ? undefined : { kind: "specific", optionIds };
}

function levelFiveWizardUnitChoicePreferredOptionIds(
  unitId: UnitRecord["id"],
  choiceKey: string,
  choices: LevelFiveWizardChoices,
): readonly UnitRecord["id"][] | undefined {
  if (unitId === "class_wizard") {
    if (choiceKey === "class_skill_proficiency_choice") {
      return [authoredUnitId("arcana"), authoredUnitId("history")];
    }
    if (choiceKey === "wizard_cantrip_choices") {
      return levelFiveWizardCantrips;
    }
    if (choiceKey === "wizard_spellbook_choices") {
      return choices.classSpellbook;
    }
    if (choiceKey === "wizard_prepared_spell_choices") {
      return choices.preparedSpells;
    }
    if (choiceKey === "class_subclass_choice") {
      return [authoredUnitId("subclass_wizard_evoker")];
    }
    if (choiceKey === "class_equipment_choice") {
      return [authoredUnitId("option_b")];
    }
  }

  if (
    unitId === "wizard_evocation_savant" &&
    choiceKey === "wizard_spellbook_choices"
  ) {
    return choices.featureSpellbook;
  }

  if (
    unitId === "wizard_scholar" &&
    choiceKey === "class_feature_proficiency_choice"
  ) {
    return [authoredUnitId("arcana")];
  }

  if (unitId === "background_criminal") {
    if (choiceKey === "background_ability_score_increase") {
      return [authoredUnitId("two_and_one:int:con")];
    }
    if (choiceKey === "background_tool_choice") {
      return [authoredUnitId("thieves_tools")];
    }
    if (choiceKey === "background_equipment_choice") {
      return [authoredUnitId("option_b")];
    }
  }

  if (unitId === "wizard_ability_score_improvement_l4") {
    if (choiceKey === "class_feature_feat_choice") {
      return [authoredUnitId("feat_ability_score_improvement")];
    }
    if (choiceKey === "class_feature_ability_score_increase_choice") {
      return [authoredUnitId("ability_score:int:+2:max20")];
    }
  }

  return undefined;
}

function creationFinalizationResultSummary(
  result: ReturnType<typeof finalizeCharacterDraft>,
): string {
  if (result.tag === "ready") {
    return "ready";
  }
  if (result.tag === "incomplete") {
    return `incomplete with holes ${JSON.stringify(
      result.holes.map((hole) => hole.holeId),
    )}`;
  }
  return `invalid with issues ${JSON.stringify(result.issues)}`;
}

function levelFiveFullCasterBuild(input: {
  readonly classUnitId: UnitRecord["id"];
  readonly spellcastingAbility: CharacterBuildSpellcastingSource["spellcastingAbility"];
  readonly spellcastingFocuses: CharacterBuildSpellcastingSource["spellcastingFocuses"];
  readonly preparedSpells: readonly UnitRecord["id"][];
  readonly abilityScores: Parameters<typeof abilityScoreAssignment>[0];
}): FixtureBuild {
  return levelFiveBaseBuild({
    classUnitId: input.classUnitId,
    abilityScores: input.abilityScores,
    spellcasting: {
      sources: [
        {
          sourceUnitId: input.classUnitId,
          spellcastingAbility: input.spellcastingAbility,
          cantrips: [],
          spellbook: [],
          preparedSpells: input.preparedSpells,
          spellcastingFocuses: input.spellcastingFocuses,
        },
      ],
      slotPools: {
        spellcasting: {
          kind: "spellcasting",
          slots: levelFiveFullCasterSpellSlots,
        },
      },
    },
  });
}

export function levelFiveBardBuild(input: {
  readonly preparedSpells: readonly UnitRecord["id"][];
}): FixtureBuild {
  return levelFiveFullCasterBuild({
    classUnitId: authoredUnitId("class_bard"),
    spellcastingAbility: "cha",
    spellcastingFocuses: ["musical_instrument"],
    preparedSpells: input.preparedSpells,
    abilityScores: { str: 8, dex: 14, con: 14, int: 10, wis: 10, cha: 16 },
  });
}

export function levelFiveClericBuild(input: {
  readonly preparedSpells: readonly UnitRecord["id"][];
}): FixtureBuild {
  return levelFiveFullCasterBuild({
    classUnitId: authoredUnitId("class_cleric"),
    spellcastingAbility: "wis",
    spellcastingFocuses: ["holy_symbol"],
    preparedSpells: input.preparedSpells,
    abilityScores: { str: 10, dex: 10, con: 14, int: 10, wis: 16, cha: 12 },
  });
}

/** A Life Domain Cleric that character creation finalizes at this level. */
export function lifeDomainClericBuild(level: number): FixtureBuild {
  const clericUnitId = authoredUnitId("class_cleric");
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: `draft:life-domain-cleric-${level}`,
      unitLibrary,
      progression: testProgression(unitLibrary, clericUnitId, level),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(clericUnitId, "class_subclass_choice")]: [
          creationChoiceOptionId("subclass_cleric_life_domain"),
        ],
      },
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready")
    throw new Error(
      `Expected a legal Life Domain Cleric, got ${finalized.tag}.`,
    );
  return finalized.build;
}

export function levelFiveDruidBuild(input: {
  readonly preparedSpells: readonly UnitRecord["id"][];
}): FixtureBuild {
  return levelFiveFullCasterBuild({
    classUnitId: authoredUnitId("class_druid"),
    spellcastingAbility: "wis",
    spellcastingFocuses: ["druidic_focus"],
    preparedSpells: input.preparedSpells,
    abilityScores: { str: 10, dex: 14, con: 14, int: 10, wis: 16, cha: 8 },
  });
}

export function levelFiveSorcererBuild(
  input: { readonly preparedSpells?: readonly UnitRecord["id"][] } = {},
): FixtureBuild {
  return levelFiveBaseBuild({
    classUnitId: authoredUnitId("class_sorcerer"),
    abilityScores: { str: 8, dex: 14, con: 14, int: 10, wis: 10, cha: 16 },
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
    spellcasting: {
      sources: [
        {
          sourceUnitId: authoredUnitId("class_sorcerer"),
          spellcastingAbility: "cha",
          cantrips: [],
          spellbook: [],
          preparedSpells: input.preparedSpells ?? [],
          spellcastingFocuses: ["arcane_focus"],
        },
      ],
      slotPools: {
        spellcasting: {
          kind: "spellcasting",
          slots: levelFiveFullCasterSpellSlots,
        },
      },
    },
  });
}

export function levelFiveWarlockBuild(input: {
  readonly preparedSpells: readonly UnitRecord["id"][];
}): FixtureBuild {
  return levelFiveBaseBuild({
    classUnitId: authoredUnitId("class_warlock"),
    abilityScores: { str: 8, dex: 14, con: 14, int: 10, wis: 10, cha: 16 },
    spellcasting: {
      sources: [
        {
          sourceUnitId: authoredUnitId("class_warlock"),
          spellcastingAbility: "cha",
          cantrips: [],
          spellbook: [],
          preparedSpells: input.preparedSpells,
          spellcastingFocuses: ["arcane_focus"],
        },
      ],
      slotPools: {
        pactMagic: {
          kind: "pactMagic",
          slotLevel: 3,
          count: 2,
        },
      },
    },
  });
}

export function monsterBattleInput(
  id: CombatantId,
  initiative: number,
  statBlock: StatBlockRecord,
  input: { readonly tempHp?: number } = {},
): AuthoredStatBlockBattleInitInput {
  return {
    combatantId: id,
    statBlock,
    unitCatalog: unitLibrary,
    initiative: initiativeScore(initiative),
    ammunitionStocks: testAmmunitionStocksForStatBlock(statBlock),
    conditions: [],
    ...(input.tempHp === undefined ? {} : { tempHp: Hp(input.tempHp) }),
  };
}

export function srdStatBlock(id: StatBlockRecord["id"]): StatBlockRecord {
  return assertStatBlockForTest(statBlockCatalog, id);
}

export function attackSubject(
  session: BattleRuntimeSession,
  actorId: CombatantId,
  attackName: string,
): Extract<
  BattleSubject,
  { readonly tag: "action"; readonly action: "attack" }
> {
  const matchingActs = discoverBattleActs(session).filter(
    (candidate) =>
      candidate.subject.tag === "action" &&
      candidate.subject.action === "attack" &&
      candidate.subject.actorId === actorId &&
      // A thrown variant of the same weapon has the same name; these
      // fixtures attack with the weapon's own delivery.
      !("weaponDelivery" in candidate.subject) &&
      (candidate.subject.statBlockDamageSelection === undefined ||
        (candidate.subject.statBlockDamageSelection.length > 0 &&
          candidate.subject.statBlockDamageSelection.every(
            ({ notation }) => notation === "rolled",
          ))) &&
      candidate.presentation.kind === "attack" &&
      candidate.presentation.name === attackName,
  );
  const [act] = matchingActs;
  if (
    matchingActs.length !== 1 ||
    act === undefined ||
    act.subject.tag !== "action" ||
    act.subject.action !== "attack"
  ) {
    const discoveredNames = discoverBattleActs(session).flatMap((candidate) =>
      candidate.subject.tag === "action" &&
      candidate.subject.action === "attack" &&
      candidate.subject.actorId === actorId &&
      candidate.presentation.kind === "attack"
        ? [candidate.presentation.name]
        : [],
    );
    throw new Error(
      `Expected one ${attackName} Attack action; discovered ${JSON.stringify(discoveredNames)}.`,
    );
  }
  return act.subject;
}

export function spellSlotActForProcedure(
  session: BattleRuntimeSession,
  spellId: string,
  slotLevel: number,
  procedure: SpellSlotProcedure,
): CastActionSpellAct {
  const expectedInvocation = spellSlotInvocationRef(
    spellId,
    slotLevel,
    procedure,
  );
  if (expectedInvocation.tag !== "spellSlot") {
    throw new Error(`Expected ${spellId} spell-slot invocation.`);
  }
  const act = discoverBattleActs(session).find(
    (candidate): candidate is CastActionSpellAct =>
      candidate.subject.tag === "actionSpell" &&
      candidate.subject.mode.tag === "cast" &&
      battleActSpellSlotPresentation(candidate)?.invocation.spellId ===
        expectedInvocation.spellId &&
      battleActSpellSlotPresentation(candidate)?.invocation.slotLevel ===
        expectedInvocation.slotLevel &&
      battleActSpellSlotPresentation(candidate)?.invocation.procedure ===
        expectedInvocation.procedure,
  );
  if (act === undefined) {
    throw new Error(`Expected ${spellId} spell action.`);
  }
  return act;
}

export function attackTargetFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  actorId: CombatantId,
  targetId: CombatantId,
  attack: string | BattleAttackExecutionSelection,
  extraSpatialFacts: Extract<
    BattleFill,
    { readonly kind: "targetChoice" }
  >["spatialFacts"] = [],
  distanceFeet = movementFeet(5),
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  const selection =
    typeof attack === "string" ? hole.attack?.selection : attack;
  if (selection === undefined) {
    throw new Error(`Expected ${attack} attack selection on target hole.`);
  }
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: targetId,
    ...(hole.relationshipFactRequest?.kind === "attackRollTargetIsEnemy"
      ? {
          relationshipFacts: [
            {
              kind: "attackRollTargetIsEnemy" as const,
              attackerId: hole.relationshipFactRequest.attackerId,
              targetId,
              targetIsEnemy: true,
            },
          ],
        }
      : {}),
    spatialFacts: [
      {
        kind: "attackTargetDistance",
        actorId,
        targetId,
        distanceFeet,
        ...selection,
      },
      ...extraSpatialFacts,
    ],
  };
}

export function knownWillingSpellTargetFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  _spellId: string,
  casterId: CombatantId,
  targetId: CombatantId,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  const sourceProcedureRef = battleProcedureExecutionRefForHole(hole);
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: targetId,
    spatialFacts: [
      {
        kind: "spellTarget",
        casterId,
        targetId,
        sourceProcedureRef,
      },
      {
        kind: "spellTargetKnownWilling",
        casterId,
        targetId,
        sourceProcedureRef,
      },
    ],
  };
}

export function attackRollFill(
  hole: Extract<BattleHole, { readonly kind: "attackRoll" }>,
  value: {
    readonly total: number;
    readonly naturalD20: number;
    readonly rollMode?: "advantage" | "disadvantage" | "normal";
  },
): Extract<BattleFill, { readonly kind: "attackRoll" }> {
  const relationshipFactRequest =
    "relationshipFactRequest" in hole
      ? hole.relationshipFactRequest
      : undefined;
  return {
    kind: "attackRoll",
    holeId: hole.holeId,
    ...(relationshipFactRequest?.kind === "attackRollTargetIsEnemy" &&
    relationshipFactRequest.targetId !== undefined
      ? {
          relationshipFacts: [
            {
              kind: "attackRollTargetIsEnemy" as const,
              attackerId: relationshipFactRequest.attackerId,
              targetId: relationshipFactRequest.targetId,
              targetIsEnemy: true,
            },
          ],
        }
      : {}),
    value: {
      total: value.total,
      d20TestRoll: testD20TestRoll(value),
    },
  };
}

function testD20TestRoll(value: {
  readonly naturalD20: number;
  readonly rollMode?: "advantage" | "disadvantage" | "normal";
}): BattleD20TestRoll {
  const naturalD20 = DieRollResult(value.naturalD20);
  return value.rollMode === undefined || value.rollMode === "normal"
    ? { tag: "single", naturalD20 }
    : {
        tag: "multiple",
        first: naturalD20,
        second: naturalD20,
        rollMode: value.rollMode,
      };
}

export function damageRollFillWithGroups(
  hole: Extract<BattleHole, { readonly kind: "rolledDice" }>,
  groups: readonly (readonly number[])[],
): Extract<BattleFill, { readonly kind: "rolledDice" }> {
  const [firstGroup, ...restGroups] = groups;
  if (firstGroup === undefined) {
    throw new Error("Expected at least one rolled dice group.");
  }
  return {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: [
      rolledDiceGroup(firstGroup),
      ...restGroups.map((group) => rolledDiceGroup(group)),
    ],
  };
}

type TriggeredUseDecisionHole = Extract<
  BattleHole,
  { readonly kind: "triggeredUseDecision" }
>;
type TriggeredUseDecisionFill = Extract<
  BattleFill,
  { readonly kind: "triggeredUseDecision" }
>;
type RolledDiceHole = Extract<BattleHole, { readonly kind: "rolledDice" }>;
type CunningStrikeOptionHole = Extract<
  BattleHole,
  { readonly kind: "cunningStrikeOption" }
>;
type CunningStrikeOptionChoice = Extract<
  BattleFill,
  { readonly kind: "cunningStrikeOption" }
>["value"];

/**
 * Decides the uses a hit offers that join its damage roll (Sneak Attack,
 * Savage Attacker): each use `take` accepts is taken, the rest are declined.
 * A Cunning Strike question the taken Sneak Attack raises gets
 * `cunningStrikeOption`'s answer, or is declined. Returns the decision holes,
 * the Cunning Strike question (`null` when none was asked), the fills through
 * the decisions, and the damage roll hole the attack then asks for.
 */
export function attackDamageUsesDecided(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly prefixFills: readonly BattleFill[];
  readonly take?: (use: TriggeredUseDecisionHole) => boolean;
  readonly cunningStrikeOption?: (
    question: CunningStrikeOptionHole,
  ) => CunningStrikeOptionChoice;
}): {
  readonly uses: readonly TriggeredUseDecisionHole[];
  readonly decisions: readonly TriggeredUseDecisionFill[];
  readonly cunningStrikeQuestion: CunningStrikeOptionHole | null;
  readonly fills: readonly BattleFill[];
  readonly damage: RolledDiceHole;
} {
  const take = input.take ?? (() => false);
  const uses: TriggeredUseDecisionHole[] = [];
  const decisions: TriggeredUseDecisionFill[] = [];
  let cunningStrikeQuestion: CunningStrikeOptionHole | null = null;
  let fills = input.prefixFills;
  for (;;) {
    const result = resolveBattleSubject({
      state: input.state,
      subject: input.subject,
      fills,
    });
    const holes =
      result.tag !== "needsHoles"
        ? []
        : result.frontier.kind === "holes"
          ? result.frontier.holes
          : [result.frontier.decisionHole];
    const pending = holes.filter(
      (hole): hole is TriggeredUseDecisionHole =>
        hole.kind === "triggeredUseDecision" &&
        !decisions.some((decision) => decision.holeId === hole.holeId),
    );
    const question = holes.find(
      (hole): hole is CunningStrikeOptionHole =>
        hole.kind === "cunningStrikeOption",
    );
    if (
      pending.length === 0 &&
      question !== undefined &&
      cunningStrikeQuestion === null
    ) {
      cunningStrikeQuestion = question;
      fills = [
        ...fills,
        {
          kind: "cunningStrikeOption",
          holeId: question.holeId,
          value: input.cunningStrikeOption?.(question) ?? { kind: "decline" },
        },
      ];
      continue;
    }
    if (pending.length === 0) {
      return {
        uses,
        decisions,
        cunningStrikeQuestion,
        fills,
        damage: requireHole(result, "rolledDice"),
      };
    }
    const next = pending.map(
      (hole): TriggeredUseDecisionFill => ({
        kind: "triggeredUseDecision",
        holeId: hole.holeId,
        value: take(hole) ? "use" : "decline",
      }),
    );
    uses.push(...pending);
    decisions.push(...next);
    fills = [...fills, ...next];
  }
}

/**
 * Takes the optional damage rider (Sneak Attack, say) a hit offers as a use,
 * and declines the hit's other damage uses (Savage Attacker, say): the rider's
 * decision hole, the decision fills, the Cunning Strike question the rider
 * raises (answered by `cunningStrikeOption`, or declined), the fills through
 * them, and the damage roll hole the attack then asks for.
 */
export function takenAttackDamageUse(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly prefixFills: readonly BattleFill[];
  readonly cunningStrikeOption?: (
    question: CunningStrikeOptionHole,
  ) => CunningStrikeOptionChoice;
}): {
  readonly use: TriggeredUseDecisionHole;
  readonly decisions: readonly TriggeredUseDecisionFill[];
  readonly cunningStrikeQuestion: CunningStrikeOptionHole | null;
  readonly fills: readonly BattleFill[];
  readonly damage: RolledDiceHole;
} {
  const allTaken = attackDamageUsesDecided({
    state: input.state,
    subject: input.subject,
    prefixFills: input.prefixFills,
    take: () => true,
  });
  const riderRefs =
    "attackDamageRiders" in allTaken.damage
      ? (allTaken.damage.attackDamageRiders ?? []).map(
          (rider) => rider.procedureRef,
        )
      : [];
  const riderTaken = attackDamageUsesDecided({
    ...input,
    take: (use) => riderRefs.includes(use.useRef),
  });
  const [use, ...otherRiders] = riderTaken.uses.filter((candidate) =>
    riderRefs.includes(candidate.useRef),
  );
  if (use === undefined || otherRiders.length > 0) {
    throw new Error("Expected one optional damage rider offered at the hit.");
  }
  return {
    use,
    decisions: riderTaken.decisions,
    cunningStrikeQuestion: riderTaken.cunningStrikeQuestion,
    fills: riderTaken.fills,
    damage: riderTaken.damage,
  };
}

export function ordinaryAttackDamageFills(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly prefixFills: readonly BattleFill[];
  readonly damage: Extract<BattleHole, { readonly kind: "rolledDice" }>;
  readonly damageDice: readonly (readonly number[])[];
}): readonly BattleFill[] {
  const throughDamage = [
    ...input.prefixFills,
    damageRollFillWithGroups(input.damage, input.damageDice),
  ];
  const next = resolveBattleSubject({
    state: input.state,
    subject: input.subject,
    fills: throughDamage,
  });
  const disposition =
    next.tag === "needsHoles" && next.frontier.kind === "holes"
      ? next.frontier.holes.find(
          (hole) => hole.kind === "attackDamageDisposition",
        )
      : undefined;
  return disposition === undefined
    ? throughDamage
    : [
        ...throughDamage,
        {
          kind: "attackDamageDisposition",
          holeId: disposition.holeId,
          value: { kind: "ordinaryDamage" },
        },
      ];
}

export function unitFeatureDecisionFill(
  hole: Extract<BattleHole, { readonly kind: "unitFeatureDecision" }>,
  value: Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>["value"],
): Extract<BattleFill, { readonly kind: "unitFeatureDecision" }> {
  return { kind: "unitFeatureDecision", holeId: hole.holeId, value };
}

export function savingThrowOutcomeFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly BattleSavingThrowOutcome[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: { outcomes },
  };
}

export function areaSavingThrowOutcomeFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  originAnchorId: CombatantId,
  outcomes: readonly BattleSavingThrowOutcome[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  if (!("outcomeTargeting" in hole) || hole.outcomeTargeting !== "area") {
    throw new Error("Expected area Saving Throw outcome hole.");
  }
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: {
      area: {
        originAnchorId,
        affectedTargetIds: outcomes.map((outcome) => outcome.targetId),
      },
      outcomes,
    },
  };
}

/**
 * The creatures an Evoker's Sculpt Spells protects from the save of the spell
 * a cast act opens: none unless named.
 */
export function protectedCreaturesFill(
  act: { readonly initialHoles: readonly BattleHole[] },
  casterId: CombatantId,
  targetIds: readonly CombatantId[] = [],
): Extract<BattleFill, { readonly kind: "spellTargetList" }> {
  const hole = requireHoleFromList(act.initialHoles, "spellTargetList");
  return {
    kind: "spellTargetList",
    holeId: hole.holeId,
    value: { targetIds },
    spatialFacts: targetIds.map((targetId) => ({
      kind: "spellTarget",
      casterId,
      targetId,
      sourceProcedureRef: battleProcedureExecutionRefForHole(hole),
    })),
  };
}

export function requireHole<K extends BattleHole["kind"]>(
  result: BattleResolutionResult,
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  if (result.tag !== "needsHoles") {
    throw new Error(`Expected ${kind} hole.`);
  }
  if (result.frontier.kind === "holes") {
    return requireHoleFromList(result.frontier.holes, kind);
  }
  return requireHoleFromList([result.frontier.decisionHole], kind);
}

/**
 * The order fill that keeps the things happening at the same point (the hit's
 * uses and the attack's damage) in the order the hole lists them.
 */
export function simultaneousEffectOrderFillInListedOrder(
  hole: Extract<BattleHole, { readonly kind: "simultaneousEffectOrder" }>,
): Extract<BattleFill, { readonly kind: "simultaneousEffectOrder" }> {
  const [first, second, ...rest] = hole.effects.map((effect) =>
    effect.kind === "triggeredUse"
      ? { kind: "triggeredUse" as const, useRef: effect.useRef }
      : { kind: "attackDamage" as const },
  );
  if (first === undefined || second === undefined) {
    throw new Error("Expected an order of two or more effects.");
  }
  return {
    kind: "simultaneousEffectOrder",
    holeId: hole.holeId,
    value: { effects: [first, second, ...rest] },
  };
}

export function requireHoleFromList<K extends BattleHole["kind"]>(
  holes: readonly BattleHole[],
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  const hole = holes.find(
    (candidate): candidate is Extract<BattleHole, { readonly kind: K }> =>
      candidate.kind === kind,
  );
  if (hole === undefined) {
    throw new Error(`Expected ${kind} hole.`);
  }
  return hole;
}

export function requireResolved(
  result: BattleResolutionResult,
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  if (result.tag !== "resolved") {
    throw new Error(`Expected resolved battle result, got ${result.tag}.`);
  }
  return result;
}

export function requireCombatant(
  state: BattleState,
  combatantIdValue: CombatantId,
): BattleCreatureState {
  const combatant = state.combatants.get(combatantIdValue);
  if (combatant === undefined) {
    throw new Error(`Expected combatant ${combatantIdValue}.`);
  }
  return combatant;
}

export function requireCharacterCombatant(
  state: BattleState,
  combatantIdValue: CombatantId,
): CharacterCombatantState {
  const combatant = requireCombatant(state, combatantIdValue);
  if (!isCharacterCombatant(combatant)) {
    throw new Error(`Expected character combatant ${combatantIdValue}.`);
  }
  return combatant;
}

export function characterResources(combatant: CharacterCombatantState) {
  return combatant.origin.resources;
}

function rolledDiceGroup(
  group: readonly number[],
): Extract<BattleFill, { readonly kind: "rolledDice" }>["value"][number] {
  const [first, ...rest] = group;
  if (first === undefined) {
    throw new Error("Expected at least one die result.");
  }
  return {
    results: [DieRollResult(first), ...rest.map((die) => DieRollResult(die))],
  };
}

function isCharacterCombatant(
  combatant: BattleCreatureState,
): combatant is CharacterCombatantState {
  return combatant.origin.kind === "character";
}

export function assumeFirstKnownWildShapeForm(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  const assume = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "druidWildShape" &&
      candidate.subject.action === "assumeForm",
  );
  if (assume === undefined) throw new Error("Missing Wild Shape act");
  const needsDisposition = resolveBattleSubject({
    state: session.state,
    subject: assume.subject,
    fills: [],
  });
  if (
    needsDisposition.tag !== "needsHoles" ||
    needsDisposition.frontier.kind !== "holes"
  ) {
    throw new Error("Expected the Wild Shape object handling question.");
  }
  const [hole] = needsDisposition.frontier.holes;
  if (hole?.kind !== "wildShapeEquipmentDisposition") {
    throw new Error("Expected the Wild Shape object handling question.");
  }
  const assumed = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: assume.subject,
      fills: [
        {
          kind: "wildShapeEquipmentDisposition",
          holeId: hole.holeId,
          value: {
            formLimbs: { kind: "canHandleObjects" },
            choices: hole.candidates.map((item) => ({
              item,
              disposition: "merges" as const,
            })),
          },
        },
      ],
    }),
  );
  return battleRuntimeSessionForTest({
    context: session.context,
    state: assumed.state,
  });
}

/** The session after the subject resolves with these fills. */
export function resolvedRuntimeSubject(
  session: BattleRuntimeSession,
  subject: BattleSubject,
  fills: Parameters<typeof resolveBattleRuntimeSubject>[0]["fills"],
): BattleRuntimeSession {
  const result = resolveBattleRuntimeSubject({ session, subject, fills });
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  return result.session;
}

/** The hole of this kind that a resolution asks for. */
export function runtimeResolutionHole<K extends BattleHole["kind"]>(
  result: BattleRuntimeResolutionResult,
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  if (result.tag !== "needsHoles" || result.envelope.frontier.kind !== "holes")
    throw new Error(`Expected ${kind} Battle hole, got ${result.tag}.`);
  return requireHoleFromList(result.envelope.frontier.holes, kind);
}

/**
 * The session after the table reports these members in the origin's
 * Emanation, through the member report the battle offers.
 */
export function withEmanationAuraMembers(
  session: BattleRuntimeSession,
  originId: CombatantId,
  memberIds: readonly CombatantId[],
): BattleRuntimeSession {
  const act = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "reportEmanationAuraMembers" &&
      candidate.subject.originId === originId,
  );
  if (
    act?.subject.tag !== "runtimeCommand" ||
    act.subject.command !== "reportEmanationAuraMembers"
  )
    throw new Error("Expected the Emanation's member report.");
  return resolvedRuntimeSubject(
    session,
    { ...act.subject, memberIds: [...memberIds] },
    [],
  );
}
