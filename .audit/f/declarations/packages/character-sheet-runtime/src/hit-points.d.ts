import {
  type CharacterBuildProjection,
  type CharacterBuildProjectionIssue,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { type FilledHoleValue } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { ElapsedTimeTicks } from "@dnd/shared/elapsed-time";
import {
  type Hp as HpType,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import { Result } from "effect";
import {
  type CharacterSheet,
  type CharacterSheetElapsedTimeResult,
  type CharacterSheetHitPointMaximumProjection,
  type CharacterSheetHitPointRecoveryOverflow,
  type CharacterSheetHitPoints,
  type CharacterSheetHitPointsInput,
  type CharacterSheetInput,
  type SheetBuildHistory,
  type CharacterSheetIssue,
} from "./sheet-types.ts";
/**
 * Character Sheet HP projection failures retain the original Character Build
 * leaves for battle admission. The ordinary Sheet API continues to expose a
 * presentation-only Character Sheet issue for callers that do not need those
 * structured causes.
 */
export type CharacterSheetHitPointMaximumProjectionIssue =
  | CharacterSheetIssue
  | ReadonlyNonEmptyArray<CharacterBuildProjectionIssue>;
export declare function characterSheetHitPoints(
  input: CharacterSheetHitPointsInput,
): Result.Result<CharacterSheetHitPoints, CharacterSheetIssue>;
export declare function characterSheetCurrentHp(
  sheet: CharacterSheet<SheetBuildHistory>,
): HpType;
export declare function characterSheetTempHp(
  sheet: CharacterSheet<SheetBuildHistory>,
): HpType;
export declare function characterSheetNormalHitPointMaximum(input: {
  readonly sheet: {
    readonly build: CharacterBuildProjection;
  };
  readonly unitLibrary: UnitCatalog;
}): Result.Result<HpType, CharacterSheetIssue>;
export declare function characterSheetHitPointMaximum(input: {
  readonly sheet: Pick<CharacterSheet, "hitPointMaximumReduction"> & {
    readonly build: CharacterBuildProjection;
  };
  readonly unitLibrary: UnitCatalog;
}): Result.Result<HpType, CharacterSheetIssue>;
export declare function characterSheetHitPointMaximumProjection(input: {
  readonly sheet: Pick<CharacterSheet, "hitPointMaximumReduction"> & {
    readonly build: CharacterBuildProjection;
  };
  readonly unitLibrary: UnitCatalog;
}): Result.Result<CharacterSheetHitPointMaximumProjection, CharacterSheetIssue>;
/**
 * Project a Character Sheet HP maximum while retaining every independent
 * Character Build projection cause. This is the structured companion to
 * characterSheetHitPointMaximumProjection's presentation-only failure.
 */
export declare function characterSheetHitPointMaximumProjectionWithIssues(input: {
  readonly sheet: Pick<CharacterSheet, "hitPointMaximumReduction"> & {
    readonly build: CharacterBuildProjection;
  };
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterSheetHitPointMaximumProjection,
  CharacterSheetHitPointMaximumProjectionIssue
>;
export declare function characterSheetHitPointsCurrentHp(
  hitPoints: CharacterSheetHitPoints,
): HpType;
export declare function characterSheetHitPointCapacity(
  input: Pick<
    CharacterSheetInput<SheetBuildHistory>,
    "build" | "unitLibrary" | "currentHp" | "hitPointMaximumReduction"
  >,
): Result.Result<
  {
    readonly currentHp: HpType;
    readonly hitPointMaximum: HpType;
  },
  CharacterSheetIssue
>;
export declare function recoverCharacterSheetHitPoints<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly healing: HpType;
  readonly overflow: CharacterSheetHitPointRecoveryOverflow;
  readonly deadCharacterMessage: string;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue>;
export declare function passStableRecoveryTime<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly ticks: ElapsedTimeTicks;
  readonly fills: readonly FilledHoleValue[];
}): CharacterSheetElapsedTimeResult<History>;
export declare function invalidElapsedTimeResult<
  History extends SheetBuildHistory,
>(
  sheet: CharacterSheet<History>,
  message: string,
): CharacterSheetElapsedTimeResult<History>;
export declare function parseHp(
  value: unknown,
): Result.Result<HpType, CharacterSheetIssue>;
