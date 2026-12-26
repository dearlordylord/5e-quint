// UNIT-IDENTITY-EVIDENCE: selected-identity-replay B6-CLASS-FEATURE-IDENTITY-BATCH-3 sorcerer_font_of_magic sorcerer_metamagic
// UNIT-IDENTITY-REPLAY: B6-CLASS-FEATURE-IDENTITY-BATCH-3 sorcerer_font_of_magic doProjectSorcererFontAndMetamagic
// UNIT-IDENTITY-REPLAY: B6-CLASS-FEATURE-IDENTITY-BATCH-3 sorcerer_metamagic doProjectSorcererFontAndMetamagic
// KERNEL-COVERAGE: parity-witness CREATION.CLASS_FEATURE_RESOURCE.PROJECTION CREATION.CLASS_FEATURE_SOURCE_FACT.PROJECTION
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import { defineDriver } from "@firfi/quint-connect";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import {
  abilityScoreAssignment,
  characterBuildMonkUncannyMetabolismFacts,
  characterBuildMonksFocusFacts,
  characterBuildResources,
  characterBuildSorcererFontOfMagicFacts,
  characterBuildSorcererMetamagicFacts,
  classUnitId,
  copperPieceAmount,
  sorcererMetamagicOptionId,
  type CharacterBuildSorcererMetamagicFacts,
} from "./index.ts";
import type { CharacterBuildProjection } from "./types.ts";

export const classFeatureProjectionScenarios = [
  "init",
  "monk-focus-uncanny-metabolism",
  "sorcerer-font-metamagic",
] as const;

export type ClassFeatureProjectionScenario =
  (typeof classFeatureProjectionScenarios)[number];

export type ClassFeatureProjection = {
  readonly outcome: ClassFeatureProjectionScenario;
  readonly resourceUnitId: string;
  readonly resourceKind: string;
  readonly resourceMaximum: number;
  readonly shortRestRefillsAll: boolean;
  readonly longRestRefillsAll: boolean;
  readonly sourceFactKind: string;
  readonly linkedResourceUnitId: string;
  readonly knownOptionCount: number;
  readonly spellUseLimit: string;
  readonly martialArtsDieSourceUnitId: string;
  readonly martialArtsDieDice: number;
  readonly martialArtsDieSize: number;
  readonly monkLevelBonus: number;
  readonly metamagicOwnerClassLevel: number;
  readonly metamagicChoiceCount: number;
  readonly metamagicSelectionRepeatability: string;
  readonly metamagicSorceryPointPoolId: string;
  readonly firstMetamagicOptionId: string;
  readonly firstMetamagicSorceryPointCost: number;
  readonly firstMetamagicStackingMode: string;
  readonly firstMetamagicEffectKind: string;
  readonly secondMetamagicOptionId: string;
  readonly secondMetamagicSorceryPointCost: number;
  readonly secondMetamagicStackingMode: string;
  readonly secondMetamagicEffectKind: string;
  readonly replayIndex: number;
};

export const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Character Creation class-feature projection catalog must build.",
  );
}

export const unitLibrary = unitCatalogResult.catalog;

export const driverSchema = {
  init: {},
  doProjectMonkFocusAndUncannyMetabolism: {},
  doProjectSorcererFontAndMetamagic: {},
} as const;

export function createClassFeatureProjectionDriver() {
  return defineDriver(driverSchema, () => {
    let projection = initialProjection();

    function reset(): void {
      projection = initialProjection();
    }

    return {
      init: reset,
      doProjectMonkFocusAndUncannyMetabolism: () => {
        projection = projectMonkFocusAndUncannyMetabolism();
      },
      doProjectSorcererFontAndMetamagic: () => {
        projection = projectSorcererFontAndMetamagic();
      },
      getState: () => projection,
    };
  });
}

export function initialProjection(): ClassFeatureProjection {
  return {
    outcome: "init",
    resourceUnitId: "none",
    resourceKind: "none",
    resourceMaximum: 0,
    shortRestRefillsAll: false,
    longRestRefillsAll: false,
    sourceFactKind: "none",
    linkedResourceUnitId: "none",
    knownOptionCount: 0,
    spellUseLimit: "none",
    martialArtsDieSourceUnitId: "none",
    martialArtsDieDice: 0,
    martialArtsDieSize: 0,
    monkLevelBonus: 0,
    metamagicOwnerClassLevel: 0,
    metamagicChoiceCount: 0,
    metamagicSelectionRepeatability: "none",
    metamagicSorceryPointPoolId: "none",
    firstMetamagicOptionId: "none",
    firstMetamagicSorceryPointCost: 0,
    firstMetamagicStackingMode: "none",
    firstMetamagicEffectKind: "none",
    secondMetamagicOptionId: "none",
    secondMetamagicSorceryPointCost: 0,
    secondMetamagicStackingMode: "none",
    secondMetamagicEffectKind: "none",
    replayIndex: 0,
  };
}

export function projectMonkFocusAndUncannyMetabolism(): ClassFeatureProjection {
  const build = classBuild({ startingClass: "class_monk", totalLevel: 2 });
  const resource = requiredBuildResource(build, "monk_monks_focus");
  const focusFacts = requireDefined(
    requireRight(characterBuildMonksFocusFacts({ build, unitLibrary })),
    "Expected Monk 2 build to project Monk's Focus facts.",
  );
  const uncannyFacts = requireDefined(
    requireRight(
      characterBuildMonkUncannyMetabolismFacts({ build, unitLibrary }),
    ),
    "Expected Monk 2 build to project Uncanny Metabolism facts.",
  );

  return {
    outcome: "monk-focus-uncanny-metabolism",
    resourceUnitId: resource.unitId,
    resourceKind: resource.resource.kind,
    resourceMaximum: focusFacts.focusPointUseCount.maximum,
    shortRestRefillsAll: focusFacts.focusPointUseCount.shortRestRefillsAll,
    longRestRefillsAll: focusFacts.focusPointUseCount.longRestRefillsAll,
    sourceFactKind: "uncanny_metabolism",
    linkedResourceUnitId: uncannyFacts.focusRecovery.resourceUnitId,
    knownOptionCount: 0,
    spellUseLimit: "none",
    martialArtsDieSourceUnitId: uncannyFacts.healing.martialArtsDieSourceUnitId,
    martialArtsDieDice: uncannyFacts.healing.martialArtsDie.dice,
    martialArtsDieSize: uncannyFacts.healing.martialArtsDie.dieSize,
    monkLevelBonus: uncannyFacts.healing.monkLevelBonus,
    metamagicOwnerClassLevel: 0,
    metamagicChoiceCount: 0,
    metamagicSelectionRepeatability: "none",
    metamagicSorceryPointPoolId: "none",
    firstMetamagicOptionId: "none",
    firstMetamagicSorceryPointCost: 0,
    firstMetamagicStackingMode: "none",
    firstMetamagicEffectKind: "none",
    secondMetamagicOptionId: "none",
    secondMetamagicSorceryPointCost: 0,
    secondMetamagicStackingMode: "none",
    secondMetamagicEffectKind: "none",
    replayIndex: 1,
  };
}

export function projectSorcererFontAndMetamagic(): ClassFeatureProjection {
  const build = classBuild({
    startingClass: "class_sorcerer",
    totalLevel: 2,
    features: [
      {
        kind: "selectedSorcererMetamagicOption",
        selectedFromUnitId: authoredUnitId("sorcerer_metamagic"),
        optionId: requireRight(
          sorcererMetamagicOptionId("sorcerer_empowered_spell"),
        ),
      },
      {
        kind: "selectedSorcererMetamagicOption",
        selectedFromUnitId: authoredUnitId("sorcerer_metamagic"),
        optionId: requireRight(
          sorcererMetamagicOptionId("sorcerer_heightened_spell"),
        ),
      },
    ],
  });
  const resource = requiredBuildResource(build, "sorcerer_font_of_magic");
  const fontFacts = requireDefined(
    requireRight(
      characterBuildSorcererFontOfMagicFacts({ build, unitLibrary }),
    ),
    "Expected Sorcerer 2 build to project Font of Magic facts.",
  );
  const metamagicFacts = requireDefined(
    requireRight(characterBuildSorcererMetamagicFacts({ build, unitLibrary })),
    "Expected Sorcerer 2 build to project Metamagic facts.",
  );
  const empoweredSpell = requiredKnownMetamagicOption(
    metamagicFacts,
    "sorcerer_empowered_spell",
  );
  const heightenedSpell = requiredKnownMetamagicOption(
    metamagicFacts,
    "sorcerer_heightened_spell",
  );

  return {
    outcome: "sorcerer-font-metamagic",
    resourceUnitId: resource.unitId,
    resourceKind: resource.resource.kind,
    resourceMaximum: fontFacts.sorceryPointPool.maximum,
    shortRestRefillsAll: false,
    longRestRefillsAll: fontFacts.sorceryPointPool.longRestRefillsAll,
    sourceFactKind: "sorcerer_metamagic",
    linkedResourceUnitId: metamagicFacts.sorceryPointResource.resourceUnitId,
    knownOptionCount: metamagicFacts.knownOptions.length,
    spellUseLimit: metamagicFacts.spellUseLimit,
    martialArtsDieSourceUnitId: "none",
    martialArtsDieDice: 0,
    martialArtsDieSize: 0,
    monkLevelBonus: 0,
    metamagicOwnerClassLevel: metamagicFacts.ownerClassLevel,
    metamagicChoiceCount: metamagicFacts.choiceCount,
    metamagicSelectionRepeatability: metamagicFacts.selectionRepeatability,
    metamagicSorceryPointPoolId: metamagicFacts.sorceryPointResource.poolId,
    firstMetamagicOptionId: empoweredSpell.optionId,
    firstMetamagicSorceryPointCost: empoweredSpell.sorceryPointCost,
    firstMetamagicStackingMode: empoweredSpell.stackingMode,
    firstMetamagicEffectKind: empoweredSpell.effectKind,
    secondMetamagicOptionId: heightenedSpell.optionId,
    secondMetamagicSorceryPointCost: heightenedSpell.sorceryPointCost,
    secondMetamagicStackingMode: heightenedSpell.stackingMode,
    secondMetamagicEffectKind: heightenedSpell.effectKind,
    replayIndex: 2,
  };
}

export function classBuild(input: {
  readonly startingClass: string;
  readonly totalLevel: 1 | 2;
  readonly features?: CharacterBuildProjection["features"];
}): CharacterBuildProjection {
  return {
    progression: {
      startingClass: classUnitId(authoredUnitId(input.startingClass)),
      advancements: Array.from({ length: input.totalLevel - 1 }, () => ({
        classUnitId: classUnitId(authoredUnitId(input.startingClass)),
        hitPointRule: { tag: "fixedHigherLevelGain" as const },
        constitutionModifierAtGain: 1,
      })),
    },
    background: authoredUnitId("background_soldier"),
    species: authoredUnitId("species_orc"),
    originLanguages: ["Common", "Dwarvish", "Goblin"],
    classFeatureLanguages: [],
    alignment: { order: "lawful", morality: "good" },
    abilityScores: requireRight(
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

export function requiredBuildResource(
  build: CharacterBuildProjection,
  unitId: string,
): ReturnType<typeof characterBuildResources>[number] {
  const resource = characterBuildResources(build, unitLibrary).find(
    (candidate) => candidate.unitId === unitId,
  );
  if (resource === undefined) {
    throw new Error(`Expected CharacterBuild resource ${unitId}.`);
  }
  return resource;
}

export function requireRight<T, E>(result: Result.Result<T, E>): T {
  if (Result.isSuccess(result)) return result.success;
  const left = result.failure;
  if (
    left !== null &&
    typeof left === "object" &&
    "message" in left &&
    typeof left.message === "string"
  ) {
    throw new Error(left.message);
  }
  throw new Error(JSON.stringify(left));
}

export function requireDefined<T>(value: T | undefined, message: string): T {
  if (value !== undefined) return value;
  throw new Error(message);
}

export function requiredKnownMetamagicOption(
  facts: CharacterBuildSorcererMetamagicFacts,
  optionId: string,
): CharacterBuildSorcererMetamagicFacts["knownOptions"][number] {
  const option = facts.knownOptions.find(
    (candidate) => candidate.optionId === optionId,
  );
  if (option !== undefined) return option;
  throw new Error(`Expected Metamagic option fact ${optionId}.`);
}
