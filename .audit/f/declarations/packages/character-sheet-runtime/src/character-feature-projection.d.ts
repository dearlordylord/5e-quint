import { Option } from "effect";
import type { UnitReaderResult } from "@dnd/surface/surface/character-creation-readers";
import { type UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import type {
  ClassFeatureRecord,
  FeatRecord,
  SpeciesTraitRecord,
  UnitRecord,
} from "@dnd/surface/surface/types";
type SourceFreeFeatureFacts<Record> = Omit<
  Record,
  "id" | "kind" | "name" | "provenance"
>;
export type CharacterSheetClassFeatureFacts =
  SourceFreeFeatureFacts<ClassFeatureRecord>;
export type CharacterSheetFeatFacts = SourceFreeFeatureFacts<FeatRecord>;
export type CharacterSheetSpeciesTraitFacts =
  SourceFreeFeatureFacts<SpeciesTraitRecord>;
/** Static, source-free feature facts consumed by Character Sheet owners. */
export type CharacterSheetFeatureProjection =
  | {
      readonly kind: "class_feature";
      readonly facts: CharacterSheetClassFeatureFacts;
    }
  | {
      readonly kind: "feat";
      readonly facts: CharacterSheetFeatFacts;
    }
  | {
      readonly kind: "species_trait";
      readonly facts: CharacterSheetSpeciesTraitFacts;
    };
export declare const CHARACTER_SHEET_FEATURE_PATH_DISPOSITIONS: readonly [
  "consumed",
  "unowned",
];
export type CharacterSheetFeaturePathDisposition =
  (typeof CHARACTER_SHEET_FEATURE_PATH_DISPOSITIONS)[number];
export declare const CHARACTER_SHEET_FEATURE_EVIDENCE_BRANCHES: readonly [
  "use-count resource",
  "rest reset cadence",
  "activation execution",
  "duration projection",
  "known-form projection",
  "form execution and reversion",
  "temporary-hit-point execution",
  "point resource",
  "save DC projection",
  "selectable option",
  "option battle execution",
  "point-pool resource",
  "resource exchange",
  "selection lifecycle",
  "option selection facts",
  "option spell execution",
  "point-pool composition reference",
  "lineage and ability selection",
  "lineage option identity",
  "selected lineage grants",
  "clockwork-device procedure",
  "character-level lineage grants",
  "lineage cantrip replacement",
  "rest-finished trigger",
  "heroic-inspiration grant",
];
export type CharacterSheetFeatureEvidenceBranch =
  (typeof CHARACTER_SHEET_FEATURE_EVIDENCE_BRANCHES)[number];
export type CharacterSheetFeaturePathEvidence = {
  readonly mechanicsPath: UnitMechanicsPath;
  readonly disposition: CharacterSheetFeaturePathDisposition;
  readonly branch: CharacterSheetFeatureEvidenceBranch;
};
export type PartialCharacterSheetFeatureProjection = {
  readonly projection: CharacterSheetFeatureProjection;
  readonly evidence: readonly [
    CharacterSheetFeaturePathEvidence,
    ...CharacterSheetFeaturePathEvidence[],
  ];
};
export declare const PARTIAL_CHARACTER_SHEET_FEATURE_PROJECTION_ISSUE_CODES: readonly [
  "completeFeatureRoot",
  "unsupportedFeatureBranch",
  "unsupportedFeatureRoot",
];
export type PartialCharacterSheetFeatureProjectionIssueCode =
  (typeof PARTIAL_CHARACTER_SHEET_FEATURE_PROJECTION_ISSUE_CODES)[number];
export type PartialCharacterSheetFeatureProjectionIssue = {
  readonly code: PartialCharacterSheetFeatureProjectionIssueCode;
  readonly mechanicsPath: UnitMechanicsPath;
  readonly message: string;
};
export type PartialCharacterSheetFeatureProjectionResult =
  | {
      readonly tag: "readable";
      readonly value: PartialCharacterSheetFeatureProjection;
    }
  | {
      readonly tag: "unreadable";
      readonly issues: readonly [
        PartialCharacterSheetFeatureProjectionIssue,
        ...PartialCharacterSheetFeatureProjectionIssue[],
      ];
    };
/** Project one already-decoded feature root without live sheet state. */
export declare function projectCharacterSheetFeature(
  unit: UnitRecord,
): UnitReaderResult<CharacterSheetFeatureProjection>;
export declare function projectCharacterSheetClassFeatureFacts<
  Record extends ClassFeatureRecord,
>(record: Record): SourceFreeFeatureFacts<Record>;
/** Narrow the owner projection to class-feature facts for production consumers. */
export declare function projectCharacterSheetClassFeature(
  unit: UnitRecord,
): Option.Option<CharacterSheetClassFeatureFacts>;
/** Narrow the owner projection to species-trait facts for production consumers. */
export declare function projectCharacterSheetSpeciesTrait(
  unit: UnitRecord,
): Option.Option<CharacterSheetSpeciesTraitFacts>;
/** Emit path evidence only for structurally partial Character Sheet roots. */
export declare function projectPartialCharacterSheetFeature(
  unit: UnitRecord,
): PartialCharacterSheetFeatureProjectionResult;
export {};
