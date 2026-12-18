import type { StatBlockRecord } from "@dnd/surface/surface/stat-block-types";
import type { BattleDruidWildShapeKnownFormSupportProfile } from "./druid-wild-shape-support-execution.ts";
export declare const WILD_SHAPE_KNOWN_FORM_ELIGIBILITY_ISSUE_CODES: readonly [
  "creatureType",
  "challengeRating",
  "flySpeed",
];
export type WildShapeKnownFormEligibilityIssueCode =
  (typeof WILD_SHAPE_KNOWN_FORM_ELIGIBILITY_ISSUE_CODES)[number];
export type WildShapeKnownFormEligibilityIssue = {
  readonly code: WildShapeKnownFormEligibilityIssueCode;
};
export declare function wildShapeKnownFormEligibilityIssue(input: {
  readonly form: StatBlockRecord;
  readonly profile: BattleDruidWildShapeKnownFormSupportProfile;
}): WildShapeKnownFormEligibilityIssue | undefined;
export declare function statBlockIsWildShapeKnownFormEligible(input: {
  readonly form: StatBlockRecord;
  readonly profile: BattleDruidWildShapeKnownFormSupportProfile;
}): boolean;
