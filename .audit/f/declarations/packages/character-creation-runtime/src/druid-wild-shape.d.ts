import { Result } from "effect";
import {
  type ReadonlyNonEmptyArray,
  type ResourceCount,
} from "@dnd/shared/types";
import type {
  StatBlockCatalog,
  StatBlockId,
} from "@dnd/surface/surface/stat-block-catalog-contract";
import { type DruidWildShapeKnownFormsRoster } from "@dnd/surface/surface/druid-wild-shape-readers";
import type { StatBlockRecord } from "@dnd/surface/surface/stat-block-types";
import type { UnitRecord } from "@dnd/surface/surface/types";
import type { UnitCatalog } from "./types.ts";
import type { CharacterBuild } from "./types.ts";
export declare const DRUID_WILD_SHAPE_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export type CharacterBuildDruidWildShapeFacts = {
  readonly unitId: UnitRecord["id"];
  readonly useCount: {
    readonly maximum: ResourceCount;
    readonly shortRestRefill: ResourceCount;
    readonly longRestRefillsAll: true;
  };
  readonly duration: {
    readonly unit: "hour";
    readonly amount: number;
  };
  readonly knownFormRoster: {
    readonly creatureType: DruidWildShapeKnownFormsRoster["creatureType"];
    readonly count: number;
    readonly maxChallengeRating: number;
    readonly flySpeed: "allowed" | "forbidden";
    readonly longRestReplacementCount: 1;
  };
};
export type CharacterBuildDruidWildShapeKnownFormReplacement = {
  readonly replaceStatBlockId: StatBlockId;
  readonly selectedStatBlockId: StatBlockId;
};
export type CharacterBuildDruidWildShapeFactsIssue = {
  readonly tag: "druidWildShapeFactsIssue";
  readonly message: string;
};
export declare const DRUID_WILD_SHAPE_KNOWN_FORM_ROSTER_ISSUE_CODES: readonly [
  "wildShapeKnownFormCountMismatch",
];
export declare const DRUID_WILD_SHAPE_KNOWN_FORM_ELIGIBILITY_ISSUE_CODES: readonly [
  "wildShapeKnownFormWrongCreatureType",
  "wildShapeKnownFormChallengeRatingExceeded",
  "wildShapeKnownFormFlySpeedForbidden",
];
export declare const DRUID_WILD_SHAPE_IDENTIFIED_FORM_ISSUE_CODES: readonly [
  "wildShapeKnownFormUnavailable",
  "wildShapeKnownFormWrongCreatureType",
  "wildShapeKnownFormChallengeRatingExceeded",
  "wildShapeKnownFormFlySpeedForbidden",
];
export declare const DRUID_WILD_SHAPE_KNOWN_FORM_ISSUE_CODES: readonly [
  "wildShapeKnownFormCountMismatch",
  "wildShapeKnownFormUnavailable",
  "wildShapeKnownFormWrongCreatureType",
  "wildShapeKnownFormChallengeRatingExceeded",
  "wildShapeKnownFormFlySpeedForbidden",
];
export type DruidWildShapeKnownFormIssue =
  | {
      readonly code: (typeof DRUID_WILD_SHAPE_KNOWN_FORM_ROSTER_ISSUE_CODES)[number];
    }
  | {
      readonly code: (typeof DRUID_WILD_SHAPE_IDENTIFIED_FORM_ISSUE_CODES)[number];
      readonly statBlockId: StatBlockId;
    };
export declare function characterBuildDruidWildShapeFacts(input: {
  readonly build: Pick<CharacterBuild, "progression" | "features">;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterBuildDruidWildShapeFacts | undefined,
  CharacterBuildDruidWildShapeFactsIssue
>;
export declare function replaceDruidWildShapeKnownForm(input: {
  readonly facts: CharacterBuildDruidWildShapeFacts;
  readonly currentKnownFormStatBlockIds: readonly StatBlockId[];
  readonly replacement: CharacterBuildDruidWildShapeKnownFormReplacement;
  readonly statBlockCatalog: StatBlockCatalog;
}): Result.Result<
  readonly StatBlockId[],
  CharacterBuildDruidWildShapeFactsIssue
>;
export declare function validateDruidWildShapeKnownForms(input: {
  readonly facts: CharacterBuildDruidWildShapeFacts;
  readonly knownFormStatBlockIds: readonly StatBlockId[];
  readonly statBlockCatalog: StatBlockCatalog;
}): Result.Result<
  readonly StatBlockId[],
  CharacterBuildDruidWildShapeFactsIssue
>;
export declare function validateDruidWildShapeKnownFormIssues(input: {
  readonly facts: CharacterBuildDruidWildShapeFacts;
  readonly knownFormStatBlockIds: readonly StatBlockId[];
  readonly statBlockCatalog: StatBlockCatalog;
}): ReadonlyNonEmptyArray<DruidWildShapeKnownFormIssue> | undefined;
export declare function messageForDruidWildShapeKnownFormIssue(
  issue: DruidWildShapeKnownFormIssue,
): string;
export declare function validateDruidWildShapeKnownFormRecords(input: {
  readonly facts: CharacterBuildDruidWildShapeFacts;
  readonly knownForms: readonly StatBlockRecord[];
}): Result.Result<
  readonly StatBlockRecord[],
  CharacterBuildDruidWildShapeFactsIssue
>;
