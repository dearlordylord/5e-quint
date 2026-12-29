import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { characterClassLevel, unitId } from "@dnd/shared/game-facts";
import { Result } from "effect";
import {
  choiceCardinalityBounds,
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  newClassLevelGainChoiceHoles,
  type CharacterBuild,
  type CharacterBuildClassLevelGain,
  type UnitChoiceKey,
} from "./index.ts";
import { CLASS_FEATURE_FEAT_CHOICE_KEY } from "./phase1-manifest.ts";
import { fixedProgressionForClassPath } from "./support-gates.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  multiclassStandardArrayAssignment,
  type PreferredSupportedFillOptionIdsBySource,
} from "./supported-progression-fill.test-support.ts";

const catalogResult = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalogResult.tag !== "ok") {
  throw new Error("SRD Unit catalog test fixture must build successfully.");
}
const unitLibrary = catalogResult.catalog;

export const CLASS_NAMES = [
  "barbarian",
  "bard",
  "cleric",
  "druid",
  "fighter",
  "monk",
  "paladin",
  "ranger",
  "rogue",
  "sorcerer",
  "warlock",
  "wizard",
] as const;
export type ClassName = (typeof CLASS_NAMES)[number];
export const classId = (name: ClassName) =>
  classUnitId(unitId(`class_${name}`));

/** Four abilities at 13 or more, for two classes that each ask for two. */
const FOUR_PRIMARY_ABILITIES = {
  str: 12,
  dex: 14,
  con: 10,
  int: 8,
  wis: 13,
  cha: 15,
};
const asksForTwo = (name: ClassName) =>
  name === "monk" || name === "paladin" || name === "ranger";

/** A character created with these class levels, with scores for `qualifiesFor` too. */
export function created(
  path: readonly [ClassName, ...ClassName[]],
  qualifiesFor: readonly ClassName[] = path,
  preferredOptionIdsBySource: PreferredSupportedFillOptionIdsBySource = {},
): CharacterBuild {
  const [startingClass, ...higher] = path;
  const result = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: "draft:new-class-level-gain",
      unitLibrary,
      fixtureOptionIds: manifestFixtureOptionIds,
      progression: fixedProgressionForClassPath([
        classId(startingClass),
        ...higher.map(classId),
      ]),
      standardArrayAssignment: qualifiesFor.every(asksForTwo)
        ? FOUR_PRIMARY_ABILITIES
        : multiclassStandardArrayAssignment(
            unitLibrary,
            qualifiesFor.map(classId),
          ),
      preferredOptionIdsBySource,
    }),
    unitLibrary,
  });
  if (result.tag !== "ready") {
    throw new Error(`Expected a build: ${JSON.stringify(result)}`);
  }
  return result.build;
}

const inAnyOrder = <Value>(values: readonly Value[]) =>
  values.map((value) => JSON.stringify(value)).sort();

/** What a character is, whichever way it got there. */
export function comparable({
  development: _,
  equipment: __,
  ...build
}: CharacterBuild) {
  return {
    ...build,
    features: inAnyOrder(build.features),
    proficiencyChoices: inAnyOrder(build.proficiencyChoices),
    classFeatureLanguages: inAnyOrder(build.classFeatureLanguages),
  };
}

type GainedChoices = NonNullable<CharacterBuildClassLevelGain["gainedChoices"]>;
type GainedChoice = GainedChoices[number];

export function newClassHoles(
  build: CharacterBuild,
  className: string,
  gainedChoices: readonly GainedChoice[] = [],
) {
  return newClassLevelGainChoiceHoles({
    build,
    unitLibrary,
    classUnitId: classUnitId(unitId(`class_${className}`)),
    gainedChoices,
  });
}

/**
 * The choices of the first level in a class, answered in the order they are
 * offered: with the preferred options, or else the first ones.
 */
export function newClassChoices(
  build: CharacterBuild,
  className: string,
  preferred: Readonly<Partial<Record<UnitChoiceKey, readonly string[]>>> = {},
): readonly GainedChoice[] {
  const gainedChoices: GainedChoice[] = [];
  for (;;) {
    const holes = Result.getOrThrow(
      newClassHoles(build, className, gainedChoices),
    );
    const hole = holes[gainedChoices.length];
    if (hole === undefined) return gainedChoices;
    if (hole.source.tag !== "unitChoice") {
      throw new Error(`Unexpected choice source ${hole.source.tag}.`);
    }
    const { unitId: featureUnitId, choiceKey } = hole.source;
    const optionIds =
      preferred[choiceKey]?.map(creationChoiceOptionId) ??
      hole.options
        .slice(0, choiceCardinalityBounds(hole.cardinality).max)
        .map(({ optionId }) => optionId);
    const feat = hole.options.find(
      ({ optionId }) => optionId === optionIds[0],
    )?.unitRef;
    gainedChoices.push(
      choiceKey === CLASS_FEATURE_FEAT_CHOICE_KEY && feat !== undefined
        ? {
            kind: "feat",
            featureUnitId,
            grantLevel: characterClassLevel(1),
            selectedFeatUnitId: feat.unitId,
          }
        : { kind: "unitChoice", featureUnitId, choiceKey, optionIds },
    );
  }
}

export function newClassLevelGain(
  className: string,
  gainedChoices: readonly GainedChoice[],
): CharacterBuildClassLevelGain {
  const [first, ...others] = gainedChoices;
  return {
    tag: "classLevelGain",
    classUnitId: classUnitId(unitId(`class_${className}`)),
    hitPointRule: { tag: "fixedHigherLevelGain" },
    ...(first === undefined ? {} : { gainedChoices: [first, ...others] }),
  };
}
