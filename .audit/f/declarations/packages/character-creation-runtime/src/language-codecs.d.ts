import { Result } from "effect";
import { type Language } from "@dnd/shared/game-facts";
import {
  type CreationChoiceOption,
  type CreationChoiceOptionId,
} from "./types.ts";
export type SurfaceLanguageIdIssue = {
  readonly tag: "unsupportedSurfaceLanguageId";
  readonly value: string;
};
export declare function languageFromSurfaceLanguageId(
  value: string,
): Result.Result<Language, SurfaceLanguageIdIssue>;
export type LanguageChoiceOptionIdIssue = {
  readonly tag: "unsupportedLanguageChoiceOptionId";
  readonly value: CreationChoiceOptionId;
};
export declare function languageFromCreationChoiceOptionId(
  value: CreationChoiceOptionId,
): Result.Result<Language, LanguageChoiceOptionIdIssue>;
export declare function characterCreationLanguageTableOptions(input: {
  readonly knownLanguages: ReadonlySet<Language>;
}): readonly CreationChoiceOption[];
