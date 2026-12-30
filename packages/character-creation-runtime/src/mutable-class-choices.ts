import { Option, Result } from "effect";
import type {
  CharacterBuildFeature,
  CharacterBuildProjection,
  UnitCatalog,
  UnitRefSelectedOption,
} from "./types.ts";
import {
  weaponMasteryChoiceProfileForFeature,
  weaponMasteryChoiceProfileForProgression,
} from "./weapon-mastery.ts";
import type { AuthoredUnitFacts, UnitRecord } from "@dnd/surface/surface/types";

type UnitId = UnitRecord["id"];
export type AttackRollDefenseChoice = Extract<
  UnitRefSelectedOption,
  { readonly kind: "attackRollDefense" }
>;
export type MutableClassChoiceIssue = {
  readonly featureUnitId: UnitId;
  readonly message: string;
};

export function selectedWeaponMasteryUnitIds(
  build: Pick<CharacterBuildProjection, "features">,
  featureUnitId: UnitId,
): readonly UnitId[] {
  return build.features.flatMap((feature) =>
    feature.kind === "selectedClassChoice" &&
    feature.selectedFromUnitId === featureUnitId
      ? [feature.unitId]
      : [],
  );
}

export function applyWeaponMasterySelection(input: {
  readonly build: Pick<CharacterBuildProjection, "features" | "progression">;
  readonly unitLibrary: UnitCatalog;
  readonly featureUnitId: UnitId;
  readonly selectedWeaponUnitIds: readonly UnitId[];
  readonly timing: "longRest" | "restore";
}): Result.Result<readonly CharacterBuildFeature[], MutableClassChoiceIssue> {
  const { build, unitLibrary, featureUnitId, selectedWeaponUnitIds, timing } =
    input;
  const fail = (message: string) => Result.fail({ featureUnitId, message });
  const profile = weaponMasteryChoiceProfileForFeature({
    featureUnitId,
    unitLibrary,
  });
  if (profile === undefined || profile.longRestChangeCount < 1)
    return fail("Weapon Mastery requires a rest-reselectable feature source.");
  const level = weaponMasteryChoiceProfileForProgression(
    profile,
    build.progression,
  );
  if (Option.isNone(level))
    return fail("Weapon Mastery requires an owned feature class and level.");
  const current = selectedWeaponMasteryUnitIds(build, featureUnitId);
  const issue = weaponMasterySelectionIssue({
    current,
    selected: selectedWeaponUnitIds,
    choiceCount: level.value.choiceCount,
    eligibleWeapons: level.value.eligibleWeapons,
    changeLimit:
      timing === "longRest" ? profile.longRestChangeCount : undefined,
  });
  if (issue !== undefined) return fail(issue);
  return Result.succeed(
    characterBuildFeaturesWithWeaponMasterySelections(
      build.features,
      featureUnitId,
      selectedWeaponUnitIds,
    ),
  );
}

function weaponMasterySelectionIssue(input: {
  readonly current: readonly UnitId[];
  readonly selected: readonly UnitId[];
  readonly choiceCount: number;
  readonly eligibleWeapons: readonly Pick<AuthoredUnitFacts, "id">[];
  readonly changeLimit: number | undefined;
}): string | undefined {
  const { current, selected, choiceCount, eligibleWeapons, changeLimit } =
    input;
  if (current.length !== choiceCount || new Set(current).size !== choiceCount)
    return "Existing Weapon Mastery selections must match the feature choice count.";
  if (selected.length !== choiceCount || new Set(selected).size !== choiceCount)
    return "Weapon Mastery requires the feature choice count without duplicates.";
  const eligible = new Set(eligibleWeapons.map(({ id }) => id));
  if (selected.some((id) => !eligible.has(id)))
    return "Weapon Mastery must choose eligible proficient weapons.";
  const previouslySelected = new Set(current);
  if (
    changeLimit !== undefined &&
    selected.filter((id) => !previouslySelected.has(id)).length > changeLimit
  )
    return "Weapon Mastery Long Rest reselection changes too many weapon choices.";
  return undefined;
}

export function applyAttackRollDefenseSelection(input: {
  readonly features: readonly CharacterBuildFeature[];
  readonly unitLibrary: UnitCatalog;
  readonly featureUnitId: UnitId;
  readonly selectedOption: AttackRollDefenseChoice;
}): Result.Result<readonly CharacterBuildFeature[], MutableClassChoiceIssue> {
  const { features, featureUnitId, unitLibrary, selectedOption } = input;
  const owned = features.filter(
    (feature) =>
      feature.kind === "selectedClassChoice" &&
      feature.unitId === featureUnitId &&
      feature.selectedOption?.kind === "attackRollDefense",
  );
  if (owned.length !== 1)
    return Result.fail({
      featureUnitId,
      message:
        "Attack Roll Defense replacement requires exactly one owned selected option.",
    });
  const unit = Option.getOrUndefined(unitLibrary.getUnit(featureUnitId));
  if (
    unit?.kind !== "class_feature" ||
    unit.mechanics.family !== "attack_roll_defense_choice"
  )
    return Result.fail({
      featureUnitId,
      message:
        "Attack Roll Defense replacement requires admitted rest-replaceable choice mechanics.",
    });
  return Result.succeed(
    features.map((feature) =>
      feature.kind === "selectedClassChoice" && feature.unitId === featureUnitId
        ? { ...feature, selectedOption }
        : feature,
    ),
  );
}

export function characterBuildFeaturesWithWeaponMasterySelections(
  features: readonly CharacterBuildFeature[],
  featureUnitId: UnitRecord["id"],
  selectedWeaponUnitIds: readonly UnitRecord["id"][],
): readonly CharacterBuildFeature[] {
  const nextFeatures: CharacterBuildFeature[] = [];
  let inserted = false;

  for (const feature of features) {
    if (
      feature.kind !== "selectedClassChoice" ||
      feature.selectedFromUnitId !== featureUnitId
    ) {
      nextFeatures.push(feature);
      continue;
    }

    if (!inserted) {
      nextFeatures.push(
        ...selectedWeaponUnitIds.map((unitId) => ({
          kind: "selectedClassChoice" as const,
          unitId,
          selectedFromUnitId: featureUnitId,
        })),
      );
      inserted = true;
    }
  }

  if (!inserted) {
    nextFeatures.push(
      ...selectedWeaponUnitIds.map((unitId) => ({
        kind: "selectedClassChoice" as const,
        unitId,
        selectedFromUnitId: featureUnitId,
      })),
    );
  }

  return nextFeatures;
}
