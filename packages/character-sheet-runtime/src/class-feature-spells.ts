// KERNEL-COVERAGE: runtime-owner SHEET.SPELL_ACCESS.CLASS_FEATURE_PREPARED_PROJECTION
// KERNEL-COVERAGE: runtime-owner SHEET.SPELL_ACCESS.FREE_CAST_LIFECYCLE
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.class-feature-prepared-spell-access
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.species-lineage-trait-projection
import {
  characterBuildFeatureUnitIds,
  characterBuildSpeciesTraitSpellGrants,
  classFeaturePreparedSpellAccessesForBuild,
  classFeaturePreparedSpellAccessesWithSpellcastingSource,
  type CharacterBuildProjection,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";

import {
  characterSheetIssue,
  type CharacterSheetIssue,
} from "./sheet-types.ts";
import type {
  CharacterSheet,
  SheetBuildHistory,
  CharacterSheetClassFeatureSelectedReferenceProjection,
  CharacterSheetClassFeatureSelectedReferenceProjectionRoute,
  CharacterSheetSpellAccess,
} from "./sheet-types.ts";

const CHARACTER_SHEET_CLASS_FEATURE_SELECTED_REFERENCE_ROUTE = [
  {
    kind: "retainCharacterSheetSelectedReferences",
    subject: "selectedReferenceProjection",
    owner: "selectedReference",
  },
  {
    kind: "projectCharacterSheetFacts",
    subject: "selectedReferenceProjection",
    owner: "buildProjection",
  },
] as const satisfies CharacterSheetClassFeatureSelectedReferenceProjectionRoute;

export { classFeaturePreparedSpellAccessesForBuild as characterSheetClassFeaturePreparedSpellAccessesForBuild } from "@dnd/character-creation-runtime/consumer-protocol";

export function characterSheetSpellAccessesForBuild(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<readonly CharacterSheetSpellAccess[], CharacterSheetIssue> {
  const classFeatureAccesses =
    classFeaturePreparedSpellAccessesWithSpellcastingSource(input).flatMap(
      ({ access, spellcastingSource }) =>
        access.spellIds.map(
          (spellId): CharacterSheetSpellAccess => ({
            source: "classFeature",
            sourceUnitId: access.sourceUnitId,
            spellId,
            spellcastingAbility: spellcastingSource.spellcastingAbility,
            preparation: "alwaysPrepared",
          }),
        ),
    );
  const magicInitiateAccesses = input.build.magicInitiateSpellAccesses.flatMap(
    (access): readonly CharacterSheetSpellAccess[] => [
      ...access.cantrips.map(
        (spellId): CharacterSheetSpellAccess => ({
          source: "magicInitiate",
          sourceUnitId: access.featUnitId,
          spellId,
          spellcastingAbility: access.spellcastingAbility,
          preparation: "learnedCantrip",
        }),
      ),
      {
        source: "magicInitiate",
        sourceUnitId: access.featUnitId,
        spellId: access.levelOneSpell,
        spellcastingAbility: access.spellcastingAbility,
        preparation: "alwaysPrepared",
      },
    ],
  );
  const speciesTraitGrants = characterBuildSpeciesTraitSpellGrants(input);
  if (Result.isFailure(speciesTraitGrants)) {
    return characterSheetIssue(speciesTraitGrants.failure.message);
  }
  const speciesTraitAccesses = speciesTraitGrants.success.map(
    (grant): CharacterSheetSpellAccess => ({
      source: "speciesTrait",
      sourceUnitId: grant.sourceUnitId,
      spellId: grant.spellId,
      spellcastingAbility: grant.spellcastingAbility,
      preparation: grant.preparation,
    }),
  );
  return Result.succeed([
    ...classFeatureAccesses,
    ...magicInitiateAccesses,
    ...speciesTraitAccesses,
  ]);
}

export function characterSheetClassFeatureSelectedReferenceProjection(input: {
  readonly sheet: CharacterSheet<SheetBuildHistory>;
  readonly unitLibrary: UnitCatalog;
}): CharacterSheetClassFeatureSelectedReferenceProjection {
  return {
    classFeatureUnitIds: characterBuildFeatureUnitIds(
      input.sheet.build,
      input.unitLibrary,
    ),
    selectedClassChoiceUnitIds: input.sheet.build.features.flatMap(
      (selection) =>
        selection.kind === "selectedClassChoice" ? [selection.unitId] : [],
    ),
    qRoute: CHARACTER_SHEET_CLASS_FEATURE_SELECTED_REFERENCE_ROUTE,
  };
}

export function featurePreparedSpellIdsForBuild(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): readonly UnitRecord["id"][] {
  return classFeaturePreparedSpellAccessesForBuild({
    build,
    unitLibrary,
  }).flatMap((access) => access.spellIds);
}
