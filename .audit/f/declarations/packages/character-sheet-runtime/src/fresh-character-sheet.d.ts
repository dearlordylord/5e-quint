import { Hp, type ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { Brand, Result, Schema } from "effect";
import {
  type CharacterSheet,
  type SheetBuildHistory,
  type CharacterSheetConstructionIssue,
} from "./sheet-types.ts";
import {
  CharacterSheetConstructionIssueSchema,
  FreshCharacterSheetProjectionSchema,
  FreshNonSpellcastingCharacterSheetProjectionSchema,
  FreshSpellcastingCharacterSheetProjectionSchema,
} from "./fresh-character-sheet-schema.ts";
export declare const FRESH_CHARACTER_SHEET_ZERO_HP: Hp & 0;
export {
  CharacterSheetConstructionIssueSchema,
  FreshCharacterSheetProjectionSchema,
};
export declare const CharacterSheetConstructionIssuesSchema: Schema.NonEmptyArray<
  Schema.Union<
    readonly [
      Schema.Struct<{
        readonly code: Schema.Literals<
          readonly [
            "hitPointStateInvalid",
            "temporaryHitPointsNotZero",
            "hitPointMaximumReductionNotZero",
            "exhaustionNotZero",
            "conditionsNotEmpty",
            "spentHitDiceNotEmpty",
            "restFeatureUsesNotEmpty",
            "resourceExpendituresNotEmpty",
            "heroicInspirationNotEmpty",
            "spellSlotStateUnexpected",
            "spellSlotStateInvalid",
            "pactSlotStateUnexpected",
            "pactSlotStateInvalid",
            "bookOfShadowsPresenceInvalid",
            "wildShapeKnownFormsUnexpected",
            "wildShapeKnownFormsRequired",
            "wildShapeKnownFormsInvalid",
            "druidCircleLandInvalid",
            "fiendishResilienceInvalid",
          ]
        >;
      }>,
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly code: Schema.Literals<
              readonly ["wildShapeKnownFormCountMismatch"]
            >;
          }>,
          Schema.Struct<{
            readonly code: Schema.Literals<
              readonly [
                "wildShapeKnownFormUnavailable",
                "wildShapeKnownFormWrongCreatureType",
                "wildShapeKnownFormChallengeRatingExceeded",
                "wildShapeKnownFormFlySpeedForbidden",
              ]
            >;
            readonly statBlockId: Schema.Trimmed;
          }>,
        ]
      >,
    ]
  >
>;
export type FreshCharacterSheetProjection = Schema.Schema.Type<
  typeof FreshCharacterSheetProjectionSchema
>;
type CanonicalDevelopment = CharacterSheet["build"]["development"];
type SpellcastingCharacterSheet<
  History extends SheetBuildHistory = CanonicalDevelopment,
> = Extract<
  CharacterSheet<History>,
  {
    readonly spellSlotExpenditures: readonly unknown[];
  }
>;
type NonSpellcastingCharacterSheet<
  History extends SheetBuildHistory = CanonicalDevelopment,
> = Exclude<CharacterSheet<History>, SpellcastingCharacterSheet<History>>;
type FreshSpellcastingCharacterSheetProjection = Schema.Schema.Type<
  typeof FreshSpellcastingCharacterSheetProjectionSchema
>;
type FreshNonSpellcastingCharacterSheetProjection = Schema.Schema.Type<
  typeof FreshNonSpellcastingCharacterSheetProjectionSchema
>;
export type FreshSpellcastingCharacterSheet<
  History extends SheetBuildHistory = CanonicalDevelopment,
> = Omit<SpellcastingCharacterSheet<History>, "pactSlotExpenditure"> & {
  readonly pactSlotExpenditure: undefined;
} & FreshSpellcastingCharacterSheetProjection &
  Brand.Brand<"FreshCharacterSheet">;
export type FreshNonSpellcastingCharacterSheet<
  History extends SheetBuildHistory = CanonicalDevelopment,
> = NonSpellcastingCharacterSheet<History> &
  FreshNonSpellcastingCharacterSheetProjection &
  Brand.Brand<"FreshCharacterSheet">;
export type FreshCharacterSheet<
  History extends SheetBuildHistory = CanonicalDevelopment,
> =
  | FreshSpellcastingCharacterSheet<History>
  | FreshNonSpellcastingCharacterSheet<History>;
export declare const freshCharacterSheet: Brand.Constructor<
  FreshCharacterSheet<
    import("@dnd/character-creation-runtime").CharacterDevelopment
  >
>;
export declare function freshCharacterSheetFromParsedState(
  sheet: CharacterSheet,
): Result.Result<FreshCharacterSheet, string>;
export declare function isFreshSpellcastingCharacterSheet<
  History extends SheetBuildHistory,
>(
  sheet: FreshCharacterSheet<History>,
): sheet is FreshSpellcastingCharacterSheet<History>;
export declare function characterSheetConstructionIssuesSummary(
  issues: ReadonlyNonEmptyArray<CharacterSheetConstructionIssue>,
): string;
export declare function freshCharacterSheetProjection(
  sheet: FreshCharacterSheet<SheetBuildHistory>,
): FreshCharacterSheetProjection;
