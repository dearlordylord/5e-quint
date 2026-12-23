import { unitId } from "@dnd/shared/game-facts";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import {
  advanceCharacterBuildClassLevel,
  CHARACTER_CREATION_SUPPORT_PROFILE,
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  type CharacterBuild,
  type CharacterBuildClassLevelGain,
  type CharacterCreationSupportProfile,
} from "./index.ts";
import {
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
} from "./phase1-manifest.ts";
import { wizardSpellcastingGainChoicesForBuild } from "./repeated-feat-grants.test-support.ts";
import { fixedProgressionForClassPath } from "./support-gates.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testUnitChoiceSourceKey,
} from "./supported-progression-fill.test-support.ts";

const catalogResult = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalogResult.tag !== "ok") {
  throw new Error("SRD Unit catalog test fixture must build successfully.");
}
const unitLibrary = catalogResult.catalog;

const CASTER_NAMES = [
  "bard",
  "cleric",
  "druid",
  "paladin",
  "ranger",
  "sorcerer",
  "warlock",
  "wizard",
] as const;
type CasterName = (typeof CASTER_NAMES)[number];
export const casterClassId = (name: CasterName) =>
  classUnitId(unitId(`class_${name}`));

export const casterPairs = CASTER_NAMES.flatMap((starting) =>
  CASTER_NAMES.filter((gained) => gained !== starting).map((gained) => ({
    starting,
    gained,
  })),
);
/** The published profile offers no class path with two casting classes yet. */
export const twoCasterSupportProfile: CharacterCreationSupportProfile = {
  ...CHARACTER_CREATION_SUPPORT_PROFILE,
  progressionCapabilities: {
    ...CHARACTER_CREATION_SUPPORT_PROFILE.progressionCapabilities,
    firstMulticlassLevelGains: casterPairs.map(({ starting, gained }) => ({
      startingClassUnitId: casterClassId(starting),
      gainedClassUnitId: casterClassId(gained),
    })),
  },
};

const isPaladinAndRanger = (...names: readonly CasterName[]) =>
  names.includes("paladin") && names.includes("ranger");

export function twoCasterBuild(
  starting: CasterName,
  gained: CasterName,
  standardArrayAssignment?: Parameters<
    typeof completeSupportedProgressionDraft
  >[0]["standardArrayAssignment"],
) {
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:multiclass-spell-slots",
    unitLibrary,
    fixtureOptionIds: manifestFixtureOptionIds,
    progression: fixedProgressionForClassPath([
      casterClassId(starting),
      casterClassId(gained),
    ]),
    supportProfile: twoCasterSupportProfile,
    preferredOptionIdsBySource: Object.fromEntries(
      (["cleric", "warlock"] as const).map((name) => [
        testUnitChoiceSourceKey(
          casterClassId(name),
          CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
        ),
        ["history", "religion"].map(creationChoiceOptionId),
      ]),
    ),
    // Paladin and Ranger ask for 13 in four abilities; the background adds the
    // last point of Strength.
    ...(isPaladinAndRanger(starting, gained)
      ? {
          standardArrayAssignment: {
            str: 12,
            dex: 14,
            con: 10,
            int: 8,
            wis: 13,
            cha: 15,
          },
        }
      : {}),
    ...(standardArrayAssignment === undefined
      ? {}
      : { standardArrayAssignment }),
  });
  const result = finalizeCharacterDraft({
    draft,
    unitLibrary,
    supportProfile: twoCasterSupportProfile,
  });
  if (result.tag !== "ready") {
    throw new Error(`Expected a build: ${JSON.stringify(result)}`);
  }
  return result.build;
}

export function advancedTwoCasterBuild(
  build: CharacterBuild,
  levelGain: CharacterBuildClassLevelGain,
): CharacterBuild {
  return Result.getOrThrow(
    advanceCharacterBuildClassLevel({
      build,
      unitLibrary,
      levelGain,
      supportProfile: twoCasterSupportProfile,
    }),
  );
}

export function wizardLevelGain(build: CharacterBuild) {
  return {
    tag: "classLevelGain",
    classUnitId: casterClassId("wizard"),
    hitPointRule: { tag: "fixedHigherLevelGain" },
    gainedChoices: [
      ...wizardSpellcastingGainChoicesForBuild(build),
      {
        kind: "unitChoice",
        featureUnitId: unitId("wizard_scholar"),
        choiceKey: CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
        optionIds: [creationChoiceOptionId("history")],
      },
    ],
  } as const satisfies CharacterBuildClassLevelGain;
}

export function withWizardLevel(build: CharacterBuild): CharacterBuild {
  return advancedTwoCasterBuild(build, wizardLevelGain(build));
}
