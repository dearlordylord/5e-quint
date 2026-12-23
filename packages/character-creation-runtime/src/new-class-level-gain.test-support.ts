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
  newClassLevelGainChoiceHoles,
  type CharacterBuild,
  type CharacterBuildClassLevelGain,
  type UnitChoiceKey,
} from "./index.ts";
import { CLASS_FEATURE_FEAT_CHOICE_KEY } from "./phase1-manifest.ts";

const catalogResult = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalogResult.tag !== "ok") {
  throw new Error("SRD Unit catalog test fixture must build successfully.");
}
const unitLibrary = catalogResult.catalog;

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
