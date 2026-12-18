import { Result } from "effect";
import type {
  CharacterBuildFeature,
  CharacterBuildProjection,
  UnitCatalog,
  UnitRefSelectedOption,
} from "./types.ts";
import type { UnitRecord } from "@dnd/surface/surface/types";
type UnitId = UnitRecord["id"];
export type AttackRollDefenseChoice = Extract<
  UnitRefSelectedOption,
  {
    readonly kind: "attackRollDefense";
  }
>;
export type MutableClassChoiceIssue = {
  readonly featureUnitId: UnitId;
  readonly message: string;
};
export declare function selectedWeaponMasteryUnitIds(
  build: Pick<CharacterBuildProjection, "features">,
  featureUnitId: UnitId,
): readonly UnitId[];
export declare function applyWeaponMasterySelection(input: {
  readonly build: Pick<CharacterBuildProjection, "features" | "progression">;
  readonly unitLibrary: UnitCatalog;
  readonly featureUnitId: UnitId;
  readonly selectedWeaponUnitIds: readonly UnitId[];
  readonly timing: "longRest" | "restore";
}): Result.Result<readonly CharacterBuildFeature[], MutableClassChoiceIssue>;
export declare function applyAttackRollDefenseSelection(input: {
  readonly features: readonly CharacterBuildFeature[];
  readonly unitLibrary: UnitCatalog;
  readonly featureUnitId: UnitId;
  readonly selectedOption: AttackRollDefenseChoice;
}): Result.Result<readonly CharacterBuildFeature[], MutableClassChoiceIssue>;
export declare function characterBuildFeaturesWithWeaponMasterySelections(
  features: readonly CharacterBuildFeature[],
  featureUnitId: UnitRecord["id"],
  selectedWeaponUnitIds: readonly UnitRecord["id"][],
): readonly CharacterBuildFeature[];
export {};
