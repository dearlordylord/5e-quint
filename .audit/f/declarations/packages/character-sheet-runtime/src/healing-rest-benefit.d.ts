import {
  type CharacterBuildProjection,
  type CharacterBuildHitDiePool,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import {
  type DieRollResult,
  type Hp as HpType,
  type ResourceCount,
  type ReadonlyNonEmptyArray,
  type SpellSlotLevel,
} from "@dnd/shared/types";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";
import { type CharacterSheetClassFeatureFacts } from "./character-feature-projection.ts";
import { type ResourceRecoveryOf } from "./resource-recovery-records.ts";
import {
  type CharacterSheet,
  type SheetBuildHistory,
  type CharacterSheetSpellSlotRecoveryChoice,
  type CharacterSheetHitDieSpend,
  type CharacterSheetHitDieState,
  type CharacterSheetIssue,
  type CharacterSheetLayOnHandsInput,
  type CharacterSheetLayOnHandsRouteResult,
  type CharacterSheetLayOnHandsResult,
  type CharacterSheetRouteOwner,
  type CharacterSheetShortRestBenefitHpGate,
  type CharacterSheetSpellRestBenefitInput,
  type CharacterSheetSpellRestBenefitResult,
} from "./sheet-types.ts";
type CharacterSheetShortRestBenefitsInput<
  History extends SheetBuildHistory = CharacterSheet["build"]["development"],
> = {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly hpGate: CharacterSheetShortRestBenefitHpGate;
  readonly spendHitDice?: readonly CharacterSheetHitDieSpend[] | undefined;
  readonly spellSlotRecoveries?:
    | ReadonlyNonEmptyArray<CharacterSheetSpellSlotRecoveryChoice>
    | undefined;
  readonly sorcerousRestoration?:
    | {
        readonly recoverSorceryPoints: ResourceCount;
      }
    | undefined;
};
type CharacterSheetSpellSlotRecoveryRouteOwner = Extract<
  CharacterSheetRouteOwner,
  "featureResource" | "pactSlot" | "spellSlot"
>;
export type CharacterSheetShortRestSpellSlotRecoveryBenefitsResult<
  History extends SheetBuildHistory = CharacterSheet["build"]["development"],
> =
  | {
      readonly tag: "accepted";
      readonly sheet: CharacterSheet<History>;
      readonly owner: "spellSlot";
    }
  | {
      readonly tag: "rejected";
      readonly issue: CharacterSheetIssue;
      readonly owner: CharacterSheetSpellSlotRecoveryRouteOwner | undefined;
    };
export type CharacterSheetSpellRestBenefitProfile = {
  readonly spellId: UnitRecord["id"];
  readonly baseSpellLevel: SpellSlotLevel;
  readonly maxRecipients: number;
  readonly healingBaseDice: number;
  readonly healingDieSize: number;
  readonly healingDicePerSlotAboveBase: number;
};
export declare function applyLayOnHands<History extends SheetBuildHistory>(
  input: CharacterSheetLayOnHandsInput<History>,
): Result.Result<CharacterSheetLayOnHandsResult<History>, CharacterSheetIssue>;
export declare function applyLayOnHandsWithRoute<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetLayOnHandsInput<History>,
): Result.Result<
  CharacterSheetLayOnHandsRouteResult<History>,
  CharacterSheetIssue
>;
export declare function applyCharacterSheetSpellRestBenefit<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetSpellRestBenefitInput<History>,
): Result.Result<
  CharacterSheetSpellRestBenefitResult<History>,
  CharacterSheetIssue
>;
export declare function characterSheetSpellRestBenefitProfile(input: {
  readonly spellId: UnitRecord["id"];
  readonly unitLibrary: UnitCatalog;
}): Result.Result<CharacterSheetSpellRestBenefitProfile, CharacterSheetIssue>;
export declare function spellRestBenefitRecipientIssue(
  input: CharacterSheetSpellRestBenefitInput<SheetBuildHistory>,
  profile: CharacterSheetSpellRestBenefitProfile,
): string | null;
export declare function spellRestBenefitHealingAmount(input: {
  readonly profile: CharacterSheetSpellRestBenefitProfile;
  readonly castLevel: SpellSlotLevel;
  readonly healingRolls: readonly DieRollResult[];
}): Result.Result<HpType, CharacterSheetIssue>;
export declare function completeShortRestBenefits<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetShortRestBenefitsInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue>;
export declare function completeShortRestSpellSlotRecoveryBenefitsWithOwner<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetShortRestBenefitsInput<History> & {
    readonly spellSlotRecoveries: NonNullable<
      CharacterSheetShortRestBenefitsInput<History>["spellSlotRecoveries"]
    >;
  },
): CharacterSheetShortRestSpellSlotRecoveryBenefitsResult<History>;
export declare function characterSheetHitDice(
  sheet: CharacterSheet<SheetBuildHistory>,
  unitLibrary: UnitCatalog,
): Result.Result<readonly CharacterSheetHitDieState[], CharacterSheetIssue>;
export declare function characterBuildHitDice(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<readonly CharacterBuildHitDiePool[], CharacterSheetIssue>;
export declare function restSpellSlotRecoveryProfileForBuild(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
  featureUnitId: UnitRecord["id"],
): Result.Result<
  CharacterSheetRestSpellSlotRecoveryProfile,
  CharacterSheetIssue
>;
type SpellSlotRecovery =
  ResourceRecoveryOf<"expended_spell_slots_by_combined_level">;
type CharacterSheetRestSpellSlotRecoveryFeature =
  CharacterSheetClassFeatureFacts & {
    readonly unitId: UnitRecord["id"];
    readonly recovery: SpellSlotRecovery;
  };
type CharacterSheetRestSpellSlotRecoveryProfile = {
  readonly feature: CharacterSheetRestSpellSlotRecoveryFeature;
  readonly classUnitId: UnitRecord["id"];
};
export {};
