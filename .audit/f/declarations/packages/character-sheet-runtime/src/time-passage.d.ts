import type {
  CharacterSheetElapsedTimeResult,
  CharacterSheetTimePassedInput,
  SheetBuildHistory,
} from "./sheet-types.ts";
export declare function timePassed<History extends SheetBuildHistory>(
  input: CharacterSheetTimePassedInput<History>,
): CharacterSheetElapsedTimeResult<History>;
