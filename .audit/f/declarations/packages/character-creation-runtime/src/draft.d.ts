import {
  type CharacterDraft,
  type CharacterDraftId,
  type UnitCatalog,
} from "./types.ts";
import { Result } from "effect";
export type CharacterDraftParseIssue = {
  readonly tag: "invalidCharacterDraft";
  readonly path: string;
  readonly message: string;
};
type ParseResult<T> = Result.Result<T, CharacterDraftParseIssue>;
export declare function parseCharacterDraft(
  value: unknown,
): ParseResult<CharacterDraft>;
export declare function createCharacterDraft(input: {
  readonly unitLibrary?: UnitCatalog;
  readonly draftId?: CharacterDraftId;
}): CharacterDraft;
export {};
