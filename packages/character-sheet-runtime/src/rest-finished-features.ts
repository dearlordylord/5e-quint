// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.rest-triggered-heroic-inspiration
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.ranger-tireless
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import {
  characterBuildFeatureUnitIds,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import type { RestFinishedTrigger, RestKind } from "@dnd/surface/surface/types";
import { readSpeciesCreationFacts } from "@dnd/surface/surface/character-creation-readers";
import { Result, Option } from "effect";

import {
  projectCharacterSheetClassFeature,
  projectCharacterSheetSpeciesTrait,
  type CharacterSheetClassFeatureFacts,
  type CharacterSheetSpeciesTraitFacts,
} from "./character-feature-projection.ts";
import {
  CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE,
  decreaseExhaustionLevel,
  getRequiredUnit,
  type CharacterSheet,
  type CharacterSheetIssue,
  type SheetBuildHistory,
} from "./sheet-types.ts";

// SRD 5.2.1 classes.md, Ranger, Tireless: "Whenever you finish a Short Rest,
// your Exhaustion level, if any, decreases by 1." character-origins.md, Human,
// Resourceful: "You gain Heroic Inspiration whenever you finish a Long Rest."
// Each feature's record names the rest that fires it; both rests ask every
// feature through the same trigger.

/** Whether a Rest Finished Trigger fires as its owner finishes `rest`. */
export function restFinishedTriggerFires(
  trigger: RestFinishedTrigger,
  rest: RestKind,
): boolean {
  return trigger.rest === rest;
}

/**
 * The sheet after the features that fire as its character finishes `rest`:
 * each fired exhaustion reduction lowers Exhaustion by its level, and a fired
 * Heroic Inspiration grant gives Heroic Inspiration.
 */
export function characterSheetAfterRestFinishedFeatures<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly rest: RestKind;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const grantsHeroicInspiration = findCharacterSheetRestSpeciesTrait({
    sheet: input.sheet,
    unitLibrary: input.unitLibrary,
    matches: (facts): facts is CharacterSheetSpeciesTraitFacts =>
      facts.mechanics.family === "rest_triggered_heroic_inspiration" &&
      restFinishedTriggerFires(facts.mechanics.trigger, input.rest),
  });
  if (Result.isFailure(grantsHeroicInspiration)) {
    return Result.fail(grantsHeroicInspiration.failure);
  }
  return Result.succeed({
    ...input.sheet,
    exhaustionLevel: hasFiredExhaustionReduction(input)
      ? decreaseExhaustionLevel(input.sheet.exhaustionLevel)
      : input.sheet.exhaustionLevel,
    heroicInspiration: Option.isSome(grantsHeroicInspiration.success)
      ? CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE
      : input.sheet.heroicInspiration,
  });
}

function hasFiredExhaustionReduction(input: {
  readonly sheet: CharacterSheet<SheetBuildHistory>;
  readonly unitLibrary: UnitCatalog;
  readonly rest: RestKind;
}): boolean {
  return characterBuildFeatureUnitIds(
    input.sheet.build,
    input.unitLibrary,
  ).some((unitId) => {
    const unit = input.unitLibrary.getUnit(unitId);
    if (Option.isNone(unit)) return false;
    const projection = projectCharacterSheetClassFeature(unit.value);
    return (
      Option.isSome(projection) &&
      exhaustionReductionTriggers(projection.value.mechanics).some((trigger) =>
        restFinishedTriggerFires(trigger, input.rest),
      )
    );
  });
}

function exhaustionReductionTriggers(
  mechanics: CharacterSheetClassFeatureFacts["mechanics"],
): readonly RestFinishedTrigger[] {
  if (mechanics.family === "rest_triggered_exhaustion_reduction") {
    return [mechanics.trigger];
  }
  if (mechanics.family !== "composite") return [];
  return mechanics.parts.flatMap((part) =>
    part.family === "rest_triggered_exhaustion_reduction" ? [part.trigger] : [],
  );
}

/** The first of the character's species traits that `matches`, if any. */
export function findCharacterSheetRestSpeciesTrait<
  Facts extends CharacterSheetSpeciesTraitFacts,
>(input: {
  readonly sheet: CharacterSheet<SheetBuildHistory>;
  readonly unitLibrary: UnitCatalog;
  readonly matches: (facts: CharacterSheetSpeciesTraitFacts) => facts is Facts;
}): Result.Result<Option.Option<Facts>, CharacterSheetIssue> {
  const species = getRequiredUnit(input.unitLibrary, input.sheet.build.species);
  /* v8 ignore start -- @preserve -- Malformed build/catalog correlation: the retained species is missing or has unreadable creation facts. */
  if (Result.isFailure(species)) {
    return Result.fail(species.failure);
  }
  const speciesFacts = readSpeciesCreationFacts(species.success);
  if (speciesFacts.tag !== "readable") {
    return Result.succeed(Option.none());
  }
  /* v8 ignore stop -- @preserve */
  for (const traitUnitId of Object.values(speciesFacts.value.traits)) {
    const trait = getRequiredUnit(
      input.unitLibrary,
      authoredUnitId(traitUnitId),
    );
    if (Result.isFailure(trait)) {
      return Result.fail(trait.failure);
    }
    const projection = projectCharacterSheetSpeciesTrait(trait.success);
    if (Option.isSome(projection) && input.matches(projection.value)) {
      return Result.succeed(Option.some(projection.value));
    }
  }
  return Result.succeed(Option.none());
}
