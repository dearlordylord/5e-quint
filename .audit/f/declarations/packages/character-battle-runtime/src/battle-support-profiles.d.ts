import {
  type CharacterBattleCreatureInit,
  type BattleUnitRef,
  type BattleUnitSupportProfileSourceFacts,
  type CharacterBattleResourceExecutionFacts,
  type ResourceFeatureAdmission,
} from "@dnd/battle-runtime/consumer-protocol";
import { type CharacterBuildProjection } from "@dnd/character-creation-runtime/consumer-protocol";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { type UnitCatalog } from "@dnd/surface/surface/unit-catalog-core";
import { Result } from "effect";
import type { UnitMechanicsAdmissionIssueDraft } from "@dnd/surface/surface/mechanics-admission";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
type CharacterBattleWeaponMasterySelection = NonNullable<
  CharacterBattleCreatureInit["weaponMasteries"]
>[number];
type AuthoredBattleUnitRef = Omit<BattleUnitRef, "unit"> & {
  readonly unit: UnitRecord;
};
export type CharacterBattleSupportProjection = {
  readonly unitRefs: readonly AuthoredBattleUnitRef[];
  readonly sourceFacts: BattleUnitSupportProfileSourceFacts | undefined;
};
type CharacterBattleAdmittedResourceFeature = {
  readonly tag: "admitted";
  readonly procedure: Extract<
    ResourceFeatureAdmission,
    {
      readonly tag: "admitted";
    }
  >["procedure"];
};
export type CharacterBattleSupportUnitAdmission = {
  readonly battleUnitRef: AuthoredBattleUnitRef;
  readonly battleResourceAdmission:
    | CharacterBattleAdmittedResourceFeature
    | {
        readonly tag: "battleResource";
        readonly executionFacts: CharacterBattleResourceExecutionFacts;
      }
    | {
        readonly tag: "notBattleOwned";
      };
};
export type CharacterBattleSupportAdmission = {
  readonly unitAdmissions: readonly CharacterBattleSupportUnitAdmission[];
  readonly sourceFacts: BattleUnitSupportProfileSourceFacts | undefined;
};
export declare function characterBattleSupportProjection(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
  weaponMasteries?: readonly CharacterBattleWeaponMasterySelection[],
  classLevels?: CharacterBattleCreatureInit["classLevels"],
): Result.Result<
  CharacterBattleSupportProjection,
  ReadonlyNonEmptyArray<BattleSupportProfileIssue>
>;
export declare function characterBattleSupportAdmission(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
  weaponMasteries?: readonly CharacterBattleWeaponMasterySelection[],
  classLevels?: CharacterBattleCreatureInit["classLevels"],
): Result.Result<
  CharacterBattleSupportAdmission,
  ReadonlyNonEmptyArray<BattleSupportProfileIssue>
>;
export type BattleWeaponDefinitionAdmissionIssue = {
  readonly tag: "battleWeaponDefinitionAdmissionIssue";
  readonly root: {
    readonly kind: "unit";
    readonly id: UnitRecord["id"];
  };
  readonly admissionReason: UnitMechanicsAdmissionIssueDraft["reason"];
  readonly mechanicsPath: UnitMechanicsPath;
  readonly message: string;
};
export type BattleSupportProfileIssue =
  | {
      readonly tag: "battleSupportProfileIssue";
      readonly message: string;
    }
  | BattleWeaponDefinitionAdmissionIssue;
export declare function battleWeaponDefinitionAdmissionIssues(
  weaponUnitId: UnitRecord["id"],
  issues: ReadonlyNonEmptyArray<
    UnitMechanicsAdmissionIssueDraft<UnitMechanicsPath>
  >,
): ReadonlyNonEmptyArray<BattleWeaponDefinitionAdmissionIssue>;
export declare function battleSupportProfileSourceFactsForBuild(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<
  BattleUnitSupportProfileSourceFacts | undefined,
  BattleSupportProfileIssue
>;
export declare function characterBattleWeaponMasterySelections(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<
  readonly CharacterBattleWeaponMasterySelection[],
  ReadonlyNonEmptyArray<BattleSupportProfileIssue>
>;
export {};
