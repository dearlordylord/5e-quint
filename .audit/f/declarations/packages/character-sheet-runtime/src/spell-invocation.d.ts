import {
  type CharacterBuildProjection,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";
import {
  type CharacterSheetBookOfShadowsRitualInvocation,
  type CharacterSheetIssue,
  type CharacterSheetSpellInvocation,
  type CharacterSheetSpellInvocationInput,
  type CharacterSheetSpellbookRitualAccess,
  type CharacterSheetSpellbookRitualAccessInput,
  type CharacterSheetSpellbookRitualInvocationProjection,
} from "./sheet-types.ts";
export declare function characterSheetSpellInvocation(
  input: CharacterSheetSpellInvocationInput,
): Result.Result<CharacterSheetSpellInvocation, CharacterSheetIssue>;
export declare function characterSheetSpellbookRitualAccess(
  input: CharacterSheetSpellbookRitualAccessInput,
): Result.Result<CharacterSheetSpellbookRitualAccess, CharacterSheetIssue>;
export declare function characterSheetSpellbookRitualAccessesForBuild(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly CharacterSheetSpellbookRitualAccess[],
  CharacterSheetIssue
>;
export declare function characterSheetSpellbookRitualInvocationProjection(
  input: CharacterSheetSpellInvocationInput,
): CharacterSheetSpellbookRitualInvocationProjection;
export declare function characterBuildHasSpellbookSpell(input: {
  readonly build: CharacterBuildProjection;
  readonly spellId: UnitRecord["id"];
}): boolean;
export declare function characterSheetBookOfShadowsRitualInvocation(
  input: CharacterSheetSpellInvocationInput,
  selectedSourceUnitId?: UnitRecord["id"],
): Result.Result<
  CharacterSheetBookOfShadowsRitualInvocation,
  CharacterSheetIssue
> | null;
