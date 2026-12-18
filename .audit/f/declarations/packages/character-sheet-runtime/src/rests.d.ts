import {
  classLevelForUnit,
  type CharacterBuildProjection,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { type ResourceCount } from "@dnd/shared/types";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";
import { type ResourceRecoveryOf } from "./resource-recovery-records.ts";
import {
  type CharacterSheet,
  type SheetBuildHistory,
  type CharacterSheetIssue,
  type CharacterSheetSpellSlotRecoveryRestRouteResult,
  type CharacterSheetLongRestCalendarGate,
  type CharacterSheetLongRestCompletion,
  type CharacterSheetLongRestCompletionInput,
  type CharacterSheetLongRestInput,
  type CharacterSheetLongRestInterruptionInput,
  type CharacterSheetLongRestInterruptionOutcome,
  type CharacterSheetLongRestStart,
  type CharacterSheetLongRestStartInput,
  type CharacterSheetLongRestStartTiming,
  type CharacterSheetMagicalCunningInput,
  type CharacterSheetPactSlotState,
  type CharacterSheetShortRestCompletion,
  type CharacterSheetShortRestCompletionInput,
  type CharacterSheetShortRestInput,
  type CharacterSheetShortRestInterruptionInput,
  type CharacterSheetShortRestInterruptionOutcome,
  type CharacterSheetShortRestStart,
  type CharacterSheetShortRestStartInput,
  type CharacterSheetWeaponMasteryReselectionRouteResult,
} from "./sheet-types.ts";
type PactSlotRecovery = ResourceRecoveryOf<"expended_pact_slots_up_to">;
type CharacterSheetPactSlotRecoveryProfile = {
  readonly featureUnitId: UnitRecord["id"];
  readonly recovery: PactSlotRecovery;
  readonly classUnitId: UnitRecord["id"];
  readonly classLevel: ReturnType<typeof classLevelForUnit>;
};
export declare function startShortRest<History extends SheetBuildHistory>(
  input: CharacterSheetShortRestStartInput<History>,
): Result.Result<CharacterSheetShortRestStart<History>, CharacterSheetIssue>;
export declare function finishShortRest<History extends SheetBuildHistory>(
  input: CharacterSheetShortRestCompletionInput<History>,
): Result.Result<
  CharacterSheetShortRestCompletion<History>,
  CharacterSheetIssue
>;
export declare function interruptShortRest<History extends SheetBuildHistory>(
  input: CharacterSheetShortRestInterruptionInput<History>,
): CharacterSheetShortRestInterruptionOutcome<History>;
export declare function completeShortRest<History extends SheetBuildHistory>(
  input: CharacterSheetShortRestInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue>;
export declare function completeShortRestSpellSlotRecoveryWithRoute<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetShortRestInput<History> & {
    readonly spellSlotRecoveries: NonNullable<
      CharacterSheetShortRestInput<History>["spellSlotRecoveries"]
    >;
  },
): CharacterSheetSpellSlotRecoveryRestRouteResult<History>;
export declare function characterSheetLongRestCalendarGate(
  timing: CharacterSheetLongRestStartTiming,
): CharacterSheetLongRestCalendarGate;
export declare function startLongRest<History extends SheetBuildHistory>(
  input: CharacterSheetLongRestStartInput<History>,
): Result.Result<CharacterSheetLongRestStart<History>, CharacterSheetIssue>;
export declare function finishLongRest<History extends SheetBuildHistory>(
  input: CharacterSheetLongRestCompletionInput<History>,
): Result.Result<
  CharacterSheetLongRestCompletion<History>,
  CharacterSheetIssue
>;
export declare function completeLongRest<History extends SheetBuildHistory>(
  input: CharacterSheetLongRestInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue>;
export declare function completeLongRestSpellSlotRecoveryResetWithRoute<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetLongRestInput<History>,
): CharacterSheetSpellSlotRecoveryRestRouteResult<History>;
export declare function completeLongRestWeaponMasteryReselectionWithRoute<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetLongRestInput<History> & {
    readonly weaponMasteryReselections: NonNullable<
      CharacterSheetLongRestInput<History>["weaponMasteryReselections"]
    >;
  },
): CharacterSheetWeaponMasteryReselectionRouteResult<History>;
export declare function interruptLongRest<History extends SheetBuildHistory>(
  input: CharacterSheetLongRestInterruptionInput<History>,
): Result.Result<
  CharacterSheetLongRestInterruptionOutcome<History>,
  CharacterSheetIssue
>;
export declare function completeMagicalCunningRite<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetMagicalCunningInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue>;
export declare function magicalCunningRecoveredPactSlots(input: {
  readonly pactSlots: CharacterSheetPactSlotState;
  readonly profile: CharacterSheetPactSlotRecoveryProfile;
}): ResourceCount;
export declare function pactSlotRecoveryProfileForBuild(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<CharacterSheetPactSlotRecoveryProfile, CharacterSheetIssue>;
export {};
