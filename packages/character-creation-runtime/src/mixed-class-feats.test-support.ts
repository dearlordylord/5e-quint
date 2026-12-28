import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { ABILITIES } from "@dnd/shared/game-facts";
import {
  creationChoiceOptionId,
  discoverCreationHoles,
  finalizeCharacterDraft,
  type CharacterBuild,
  type CharacterDraft,
} from "./index.ts";
import {
  classId,
  type CLASS_NAMES,
} from "./new-class-level-gain.test-support.ts";
import {
  CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  CLASS_FEATURE_FEAT_CHOICE_KEY,
} from "./phase1-manifest.ts";
import { fixedProgressionForClassPath } from "./support-gates.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
} from "./supported-progression-fill.test-support.ts";

const catalogResult = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalogResult.tag !== "ok") {
  throw new Error("SRD Unit catalog test fixture must build successfully.");
}
export const unitLibrary = catalogResult.catalog;

type Name = (typeof CLASS_NAMES)[number];
export type ClassLevels = readonly [
  readonly [Name, number],
  ...(readonly [Name, number])[],
];

export const progression = (classLevels: ClassLevels) => {
  const [startingClass, ...higher] = classLevels.flatMap(([name, count]) =>
    Array.from({ length: count }, () => classId(name)),
  );
  if (startingClass === undefined) throw new Error("Expected a class level.");
  return fixedProgressionForClassPath([startingClass, ...higher]);
};

/** A finished draft whose feats come in this order for each feature. */
export function finishedDraft(
  classLevels: ClassLevels,
  feats: Readonly<Record<string, readonly string[]>>,
): CharacterDraft {
  const featsLeft = new Map(
    Object.entries(feats).map(([source, ids]) => [source, [...ids]]),
  );
  const scoresLeft = [...ABILITIES];
  return completeSupportedProgressionDraft({
    draftId: "draft:mixed-class-feats",
    unitLibrary,
    progression: progression(classLevels),
    fixtureOptionIds: (source) => {
      if (source.choiceKey === CLASS_FEATURE_FEAT_CHOICE_KEY) {
        const feat = featsLeft.get(source.unitId)?.shift();
        if (feat !== undefined) return [creationChoiceOptionId(feat)];
      }
      if (source.choiceKey === CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY)
        // A feat that can't raise the next score, as Grappler can't, raises another.
        return [...scoresLeft.splice(0, 1), ...ABILITIES].flatMap((ability) => [
          creationChoiceOptionId(`ability_score:${ability}:+2:max20`),
          creationChoiceOptionId(`ability_score:${ability}:+1:max20`),
          creationChoiceOptionId(`ability_score:${ability}:+1:max30`),
        ]);
      return manifestFixtureOptionIds(source);
    },
  });
}

export function built(draft: CharacterDraft): CharacterBuild {
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") {
    throw new Error(`Expected a build: ${JSON.stringify(result)}`);
  }
  return result.build;
}

/** The feats a draft can still take, by the feature and class level that grant them. */
export const openFeats = (draft: CharacterDraft) =>
  discoverCreationHoles({ draft, unitLibrary }).flatMap((hole) =>
    hole.kind === "choice" &&
    hole.source.tag === "unitChoice" &&
    hole.source.choiceKey === CLASS_FEATURE_FEAT_CHOICE_KEY
      ? [
          {
            unitId: hole.source.unitId,
            grantLevel: hole.source.grantLevel,
            options: hole.options.map(({ optionId }) => optionId),
          },
        ]
      : [],
  );

/** The draft without the feats of these features, or of their grant at one class level. */
export const withoutFeats = (
  draft: CharacterDraft,
  ...grants: readonly (readonly [string, number?])[]
): CharacterDraft => ({
  ...draft,
  selections: {
    ...draft.selections,
    choices: draft.selections.choices.filter(
      ({ source }) =>
        source.tag !== "unitChoice" ||
        source.choiceKey !== CLASS_FEATURE_FEAT_CHOICE_KEY ||
        !grants.some(
          ([id, grantLevel]) =>
            source.unitId === id && source.grantLevel === grantLevel,
        ),
    ),
  },
});
