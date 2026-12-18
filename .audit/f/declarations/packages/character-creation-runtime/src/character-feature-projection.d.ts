import type { UnitReaderResult } from "@dnd/surface/surface/character-creation-readers";
import { type UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import type {
  ClassFeatureRecord,
  FeatRecord,
  SpeciesTraitRecord,
  UnitRecord,
} from "@dnd/surface/surface/types";
import type { UnitCatalog } from "./types.ts";
type SourceFreeFeatureFacts<Record> = Omit<
  Record,
  "id" | "kind" | "name" | "provenance"
>;
export type CharacterCreationClassFeatureFacts =
  SourceFreeFeatureFacts<ClassFeatureRecord>;
export declare const FEAT_REPEATABILITIES: readonly ["once", "repeatable"];
export type FeatRepeatability = (typeof FEAT_REPEATABILITIES)[number];
export type CharacterCreationFeatFacts = Omit<
  SourceFreeFeatureFacts<FeatRecord>,
  "repeatable"
> & {
  readonly repeatability: FeatRepeatability;
};
export type CharacterCreationSpeciesTraitFacts =
  SourceFreeFeatureFacts<SpeciesTraitRecord>;
/**
 * Character Creation owns one parse-once boundary for the three feature-root
 * roles it consumes. The outer tag is the decoded Surface role; the facts omit
 * authored record identity and protected expression while retaining typed
 * cross-record references needed by selection and composition.
 */
export type CharacterCreationFeatureProjection =
  | {
      readonly kind: "class_feature";
      readonly facts: CharacterCreationClassFeatureFacts;
    }
  | {
      readonly kind: "feat";
      readonly facts: CharacterCreationFeatFacts;
    }
  | {
      readonly kind: "species_trait";
      readonly facts: CharacterCreationSpeciesTraitFacts;
    };
export declare const CHARACTER_CREATION_FEATURE_PATH_DISPOSITIONS: readonly [
  "consumed",
  "unowned",
];
export type CharacterCreationFeaturePathDisposition =
  (typeof CHARACTER_CREATION_FEATURE_PATH_DISPOSITIONS)[number];
export declare const CHARACTER_CREATION_FEATURE_EVIDENCE_BRANCHES: readonly [
  "use-count resource",
  "activation execution",
  "duration projection",
  "known-form projection",
  "form execution and reversion",
  "temporary-hit-point execution",
  "familiar spell-cast procedure",
  "familiar cast activation",
  "familiar component override",
  "familiar dismissal",
  "familiar mode override",
  "spell dependency",
  "feature-resource dependency",
  "point resource",
  "save DC projection",
  "selectable option",
  "option battle execution",
  "point-pool resource",
  "resource exchange execution",
  "selection lifecycle",
  "option selection facts",
  "option spell execution",
  "point-pool composition reference",
  "spellbook composition source",
  "acquisition spellbook choice",
  "later slot-level spellbook choice",
  "lineage and ability selection",
  "lineage option identity",
  "selected lineage grants",
  "clockwork-device procedure",
  "character-level lineage grants",
  "lineage cantrip replacement",
];
export type CharacterCreationFeatureEvidenceBranch =
  (typeof CHARACTER_CREATION_FEATURE_EVIDENCE_BRANCHES)[number];
export type CharacterCreationFeaturePathEvidence = {
  readonly mechanicsPath: UnitMechanicsPath;
  readonly disposition: CharacterCreationFeaturePathDisposition;
  readonly branch: CharacterCreationFeatureEvidenceBranch;
};
export type PartialCharacterCreationFeatureProjection = {
  readonly projection: CharacterCreationFeatureProjection;
  readonly evidence: readonly [
    CharacterCreationFeaturePathEvidence,
    ...CharacterCreationFeaturePathEvidence[],
  ];
};
export declare const PARTIAL_CHARACTER_CREATION_FEATURE_PROJECTION_ISSUE_CODES: readonly [
  "completeFeatureRoot",
  "unsupportedFeatureBranch",
  "unsupportedFeatureRoot",
];
export type PartialCharacterCreationFeatureProjectionIssueCode =
  (typeof PARTIAL_CHARACTER_CREATION_FEATURE_PROJECTION_ISSUE_CODES)[number];
export type PartialCharacterCreationFeatureProjectionIssue = {
  readonly code: PartialCharacterCreationFeatureProjectionIssueCode;
  readonly mechanicsPath: UnitMechanicsPath;
  readonly message: string;
};
export type PartialCharacterCreationFeatureProjectionResult =
  | {
      readonly tag: "readable";
      readonly value: PartialCharacterCreationFeatureProjection;
    }
  | {
      readonly tag: "unreadable";
      readonly issues: readonly [
        PartialCharacterCreationFeatureProjectionIssue,
      ];
    };
/** Project one already-decoded feature root without live character state. */
export declare function projectCharacterCreationFeature(
  unit: UnitRecord,
): UnitReaderResult<CharacterCreationFeatureProjection>;
export declare function projectCharacterCreationClassFeatureFacts<
  Record extends ClassFeatureRecord,
>(record: Record): SourceFreeFeatureFacts<Record>;
export type CharacterCreationClassFeatureSource = {
  readonly unitId: UnitRecord["id"];
  readonly facts: CharacterCreationClassFeatureFacts;
};
export declare function projectCharacterCreationClassFeatureSources(
  unitIds: readonly UnitRecord["id"][],
  unitLibrary: UnitCatalog,
): readonly CharacterCreationClassFeatureSource[];
/**
 * Emit owner-local path evidence for structurally partial creation roots.
 * Complete roots are rejected instead of receiving an accidental partial
 * claim. Families, branch timing, and graph position—not authored identity—
 * determine every disposition.
 */
export declare function projectPartialCharacterCreationFeature(
  unit: UnitRecord,
): PartialCharacterCreationFeatureProjectionResult;
export {};
