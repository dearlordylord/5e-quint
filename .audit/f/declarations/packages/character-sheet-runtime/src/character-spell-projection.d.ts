import { Option } from "effect";
import type { UnitReaderResult } from "@dnd/surface/surface/character-creation-readers";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import type {
  SpellMechanics,
  SpellRecord,
  UnitRecord,
} from "@dnd/surface/surface/types";
type SpellFactsWithoutMechanics = Omit<
  SpellRecord,
  "id" | "kind" | "name" | "provenance" | "mechanics"
>;
export type CharacterSheetSpellComponents = {
  readonly v: boolean;
  readonly s: boolean;
  readonly material:
    | {
        readonly kind: "absent";
      }
    | {
        readonly kind: "present";
        readonly costGp: Option.Option<number>;
        readonly consumed: boolean;
      };
};
type ProjectedSpellMechanics<Mechanics extends SpellMechanics> = Omit<
  Mechanics,
  "components"
> & {
  readonly components: CharacterSheetSpellComponents;
};
export type CharacterSheetSpellMechanics = {
  [Family in SpellMechanics["family"]]: ProjectedSpellMechanics<
    Extract<
      SpellMechanics,
      {
        readonly family: Family;
      }
    >
  >;
}[SpellMechanics["family"]];
/**
 * Root-record-identity-free input to Character Sheet spell admission.
 * Specialist readers must narrow nested authored expression before execution.
 */
export type CharacterSheetSpellFacts = SpellFactsWithoutMechanics & {
  readonly mechanics: CharacterSheetSpellMechanics;
};
export type CharacterSheetSpellSource = CharacterSheetSpellFacts & {
  readonly unitId: UnitRecord["id"];
};
export declare const CHARACTER_SHEET_SPELL_PATH_DISPOSITIONS: readonly [
  "consumed",
  "unowned",
];
export type CharacterSheetSpellPathDisposition =
  (typeof CHARACTER_SHEET_SPELL_PATH_DISPOSITIONS)[number];
export declare const CHARACTER_SHEET_SPELL_EVIDENCE_BRANCHES: readonly [
  "spell level",
  "spell school",
  "spell range",
  "spell components",
  "material component cost",
  "material component consumption",
  "spell duration",
  "mechanics family",
  "duration limit",
  "duration early ending",
  "duration upcast tier",
  "permanent duration ending",
  "permanent casting cadence",
  "maintained permanent duration",
  "casting time",
  "activation phase",
  "phase attachment",
  "phase effect execution",
  "repeat saving throw",
  "ongoing attachment",
  "ongoing initial phase",
  "ongoing operation execution",
  "spawn capacity",
  "spawn stat block execution",
  "spawn size tier",
  "spawn control execution",
  "zero-hit-point reversion",
  "spawned creature execution",
  "spawn dismissal",
];
export type CharacterSheetSpellEvidenceBranch =
  (typeof CHARACTER_SHEET_SPELL_EVIDENCE_BRANCHES)[number];
export type CharacterSheetSpellPathEvidence = {
  readonly mechanicsPath: UnitMechanicsPath;
  readonly disposition: CharacterSheetSpellPathDisposition;
  readonly branch: CharacterSheetSpellEvidenceBranch;
};
export type PartialCharacterSheetSpellProjection = {
  readonly projection: CharacterSheetSpellFacts;
  readonly evidence: readonly [
    CharacterSheetSpellPathEvidence,
    ...CharacterSheetSpellPathEvidence[],
  ];
};
export declare const PARTIAL_CHARACTER_SHEET_SPELL_PROJECTION_ISSUE_CODES: readonly [
  "completeSpellRoot",
  "unsupportedSpellBranch",
  "unsupportedSpellRoot",
];
export type PartialCharacterSheetSpellProjectionIssueCode =
  (typeof PARTIAL_CHARACTER_SHEET_SPELL_PROJECTION_ISSUE_CODES)[number];
export type PartialCharacterSheetSpellProjectionIssue = {
  readonly code: PartialCharacterSheetSpellProjectionIssueCode;
  readonly mechanicsPath: UnitMechanicsPath;
  readonly message: string;
};
export type PartialCharacterSheetSpellProjectionResult =
  | {
      readonly tag: "readable";
      readonly value: PartialCharacterSheetSpellProjection;
    }
  | {
      readonly tag: "unreadable";
      readonly issues: readonly [
        PartialCharacterSheetSpellProjectionIssue,
        ...PartialCharacterSheetSpellProjectionIssue[],
      ];
    };
export declare function projectCharacterSheetSpell(
  unit: UnitRecord,
): UnitReaderResult<CharacterSheetSpellFacts>;
export declare function projectCharacterSheetSpellSource(
  unit: UnitRecord,
): Option.Option<CharacterSheetSpellSource>;
export declare function projectPartialCharacterSheetSpell(
  unit: UnitRecord,
): PartialCharacterSheetSpellProjectionResult;
export {};
