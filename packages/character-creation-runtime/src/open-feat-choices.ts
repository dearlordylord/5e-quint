// RAW: SRD 5.2.1 feats.md "Prerequisite" and "Repeatable".
import { Option, Result } from "effect";
import type { UnitRecord } from "@dnd/surface/surface/types";
import type { CharacterClassLevel } from "@dnd/shared/game-facts";
import type { CharacterBuildChoiceGain } from "./character-build-advancement.ts";
import { projectCharacterCreationFeature } from "./character-feature-projection.ts";
import type { CharacterProgression } from "./character-progression-types.ts";
import {
  decodeAbilityScoreIncreaseOptionId,
  type AbilityScoreIncreaseDeltaWithCap,
} from "./choice-option-codecs.ts";
import {
  featAbilityScoreIncreaseHole,
  withoutOwnedFeats,
} from "./discovery.ts";
import { resolveFeatSelectionScoreSequence } from "./feat-selection-score-sequence.ts";
import {
  hasLegalFeatGain,
  selectedClassFeats,
} from "./new-class-level-gain.ts";
import type {
  CharacterBuildProjection,
  ChoiceCreationHole,
  UnitCatalog,
} from "./types.ts";

type OpenFeatChoicesInput = {
  /** The feat choices that the level earns. */
  readonly holes: readonly ChoiceCreationHole[];
  readonly gains: readonly CharacterBuildChoiceGain[];
  /** The character before the level. */
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly classLevel: CharacterClassLevel;
  /** The progression with the level. */
  readonly acquisitionProgression: CharacterProgression;
};

/**
 * The feat choices of a level that its gains leave open: the feats that the
 * character qualifies for, or the ability scores that a chosen feat can raise.
 */
export function openFeatChoices(
  input: OpenFeatChoicesInput,
): readonly ChoiceCreationHole[] {
  const { build, gains, unitLibrary, classLevel } = input;
  const ownedFeats = selectedClassFeats(build);
  return input.holes.flatMap((hole) => {
    const offered = withoutOwnedFeats(hole, ownedFeats, unitLibrary);
    const open = {
      ...offered,
      options: offered.options.filter(
        ({ unitRef }) =>
          unitRef !== undefined && qualifiesForFeat(input, unitRef.unitId),
      ),
    };
    return hasLegalFeatGain(open, gains, classLevel)
      ? openScoreChoice(input, open)
      : [open];
  });
}

/** The ability score choice of the hole's chosen feat, unless its gain answers it. */
function openScoreChoice(
  input: OpenFeatChoicesInput,
  { source }: ChoiceCreationHole,
): readonly ChoiceCreationHole[] {
  return input.gains.flatMap((gain) => {
    if (
      gain.kind !== "feat" ||
      source.tag !== "unitChoice" ||
      gain.featureUnitId !== source.unitId
    )
      return [];
    const scores = legalScoreHole(
      input,
      gain.selectedFeatUnitId,
      source.unitId,
    );
    return scores === undefined ||
      scores.options.some(
        ({ optionId }) => optionId === gain.abilityScoreIncreaseOptionId,
      )
      ? []
      : [scores];
  });
}

/** Whether the character meets the feat's prerequisite and can raise a score that it asks for. */
function qualifiesForFeat(
  input: OpenFeatChoicesInput,
  featUnitId: UnitRecord["id"],
): boolean {
  if (!isLegalFeat(input, featUnitId, [])) return false;
  const scores = legalScoreHole(input, featUnitId, featUnitId);
  return scores === undefined || scores.options.length > 0;
}

function legalScoreHole(
  input: OpenFeatChoicesInput,
  featUnitId: UnitRecord["id"],
  featureUnitId: UnitRecord["id"],
): ChoiceCreationHole | undefined {
  const feat = Option.getOrUndefined(input.unitLibrary.getUnit(featUnitId));
  const hole =
    feat === undefined
      ? undefined
      : featAbilityScoreIncreaseHole(feat, featureUnitId);
  return hole === undefined
    ? undefined
    : {
        ...hole,
        options: hole.options.filter(({ optionId }) => {
          const increase = decodeAbilityScoreIncreaseOptionId(optionId);
          return (
            Result.isSuccess(increase) &&
            isLegalFeat(input, featUnitId, increase.success)
          );
        }),
      };
}

function isLegalFeat(
  { build, unitLibrary, acquisitionProgression }: OpenFeatChoicesInput,
  featUnitId: UnitRecord["id"],
  scoreIncreases: readonly AbilityScoreIncreaseDeltaWithCap[],
): boolean {
  const feat = Option.getOrUndefined(unitLibrary.getUnit(featUnitId));
  if (feat === undefined) return false;
  const projected = projectCharacterCreationFeature(feat);
  return (
    projected.tag === "readable" &&
    projected.value.kind === "feat" &&
    Result.isSuccess(
      resolveFeatSelectionScoreSequence(build.abilityScores, [
        {
          facts: projected.value.facts,
          acquisitionProgression,
          scoreIncreases,
        },
      ]),
    )
  );
}
