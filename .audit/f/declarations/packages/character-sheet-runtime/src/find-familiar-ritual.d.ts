import { Result, Schema } from "effect";
import { type PositiveElapsedTimeTicks } from "@dnd/shared/elapsed-time";
import {
  type CharacterSheet,
  type CharacterSheetIssue,
  type CharacterSheetRetainedCompanionCreationInput,
  type SheetBuildHistory,
} from "./sheet-types.ts";
declare const wizard: string & import("effect/Brand").Brand<"UnitId">;
export declare const RitualAttemptOrdinalSchema: Schema.brand<
  Schema.Number,
  "RitualAttemptOrdinal"
>;
export type RitualAttemptOrdinal = typeof RitualAttemptOrdinalSchema.Type;
export declare const FindFamiliarRitualProgressSchema: Schema.Struct<{
  readonly casterId: Schema.brand<Schema.Trimmed, "CharacterId">;
  readonly ordinal: Schema.brand<Schema.Number, "RitualAttemptOrdinal">;
  readonly elapsed: Schema.brand<Schema.Number, "ElapsedTimeTicks">;
  readonly requiredElapsedTicks: Schema.brand<
    Schema.brand<Schema.Number, "ElapsedTimeTicks">,
    "PositiveElapsedTimeTicks"
  >;
}>;
type RitualProgress = typeof FindFamiliarRitualProgressSchema.Type;
type RitualFamiliarEffect = Pick<
  CharacterSheetRetainedCompanionCreationInput,
  "companionId" | "selectedForm" | "creatureTypeOverrideChoiceId"
>;
type ActiveRitual = {
  readonly progress: RitualProgress;
  readonly sourceUnitId: typeof wizard;
  readonly effect: RitualFamiliarEffect;
};
export type RetainedFindFamiliarRitual = {
  readonly nextOrdinal: RitualAttemptOrdinal;
  readonly active?: ActiveRitual;
};
type ActiveFindFamiliarRitual = RetainedFindFamiliarRitual & {
  readonly active: ActiveRitual;
};
type RitualOwner<History extends SheetBuildHistory> = Pick<
  CharacterSheetRetainedCompanionCreationInput<History>,
  "sheet" | "unitLibrary" | "statBlockCatalog"
> & {
  readonly casting?: RetainedFindFamiliarRitual;
};
export declare function findFamiliarRitualGeneration(
  casting?: RetainedFindFamiliarRitual,
): RitualAttemptOrdinal;
type RitualStartTableFacts = {
  readonly readingSpellbookForSource: typeof wizard;
  readonly concentrationEstablished: true;
  readonly verbalAndSomaticComponentsAvailable: true;
  readonly burningIncenseValueGp: number;
};
type RitualInterval = {
  readonly expected: RitualProgress;
  readonly ticks: PositiveElapsedTimeTicks;
  readonly readingSpellbookForSource: typeof wizard;
  readonly keptConcentration: true;
  readonly tookRequiredMagicActions: true;
  readonly suppliedVerbalAndSomaticComponents: true;
  readonly burningIncenseValueGp: number;
} & (
  | {
      readonly kind: "continuousCasting";
    }
  | {
      readonly kind: "completion";
      readonly tableConsumedBurningIncense: true;
      readonly placement?: {
        readonly unoccupied: true;
        readonly feetFromCaster: number;
      };
    }
);
export declare function reconcileFindFamiliarRitualConcentration(
  sheet: CharacterSheet<SheetBuildHistory>,
  casting: RetainedFindFamiliarRitual,
): RetainedFindFamiliarRitual;
export declare function characterSheetFindFamiliarRitualContract(
  owner: Pick<RitualOwner<SheetBuildHistory>, "sheet" | "unitLibrary">,
):
  | Result.Failure<
      {
        spellId: string & import("effect/Brand").Brand<"UnitId">;
        spellcastingSourceUnitId: string &
          import("effect/Brand").Brand<"UnitId">;
        requiredElapsedTicks: number &
          import("effect/Brand").Brand<"ElapsedTimeTicks"> &
          import("effect/Brand").Brand<"PositiveElapsedTimeTicks">;
      },
      {
        readonly tag: "characterSheetIssue";
        readonly message: string;
      }
    >
  | Result.Success<
      {
        spellId: string & import("effect/Brand").Brand<"UnitId">;
        spellcastingSourceUnitId: string &
          import("effect/Brand").Brand<"UnitId">;
        requiredElapsedTicks: number &
          import("effect/Brand").Brand<"ElapsedTimeTicks"> &
          import("effect/Brand").Brand<"PositiveElapsedTimeTicks">;
      },
      {
        readonly tag: "characterSheetIssue";
        readonly message: string;
      }
    >;
export type FindFamiliarRitualIssue =
  | CharacterSheetIssue
  | {
      readonly tag: "staleRitualProgress" | "staleRitualGeneration";
      readonly message: string;
    };
export declare function startFindFamiliarRitual<
  History extends SheetBuildHistory,
>(
  owner: RitualOwner<History>,
  input: {
    readonly expectedGeneration: RitualAttemptOrdinal;
    readonly effect: RitualFamiliarEffect;
    readonly table: RitualStartTableFacts;
  },
): Result.Result<ActiveFindFamiliarRitual, FindFamiliarRitualIssue>;
type RitualAdvance<History extends SheetBuildHistory> =
  | {
      readonly tag: "interrupted";
      readonly cause: "casterIncapacitated";
      readonly casting: RetainedFindFamiliarRitual;
    }
  | {
      readonly tag: "casting";
      readonly casting: ActiveFindFamiliarRitual;
    }
  | {
      readonly tag: "settled";
      readonly casting: RetainedFindFamiliarRitual;
      readonly sheet: CharacterSheet<History>;
      readonly companionId: RitualFamiliarEffect["companionId"];
    };
export declare function advanceFindFamiliarRitual<
  History extends SheetBuildHistory,
>(
  owner: RitualOwner<History>,
  interval: RitualInterval,
): Result.Result<RitualAdvance<History>, FindFamiliarRitualIssue>;
export declare function interruptFindFamiliarRitual<
  History extends SheetBuildHistory,
>(
  owner: RitualOwner<History>,
  input: {
    readonly expected: RitualProgress;
    readonly cause:
      | "concentrationBroken"
      | "stoppedReadingSpellbook"
      | "stoppedCasting";
  },
): Result.Result<RetainedFindFamiliarRitual, FindFamiliarRitualIssue>;
export declare function restoreFindFamiliarRitual<
  History extends SheetBuildHistory,
>(
  owner: RitualOwner<History>,
  retained: RetainedFindFamiliarRitual,
): Result.Result<RetainedFindFamiliarRitual, CharacterSheetIssue>;
export {};
