import {
  advanceCharacterSheetClassLevel,
  type CharacterSheetClassLevelGainInput,
  type CharacterSheetIssue,
} from "@dnd/character-sheet-runtime";
import type { CharacterBuildAdvancementIssue } from "@dnd/character-creation-runtime";
import { Result } from "effect";
import type { McpPlaySessionRoot } from "./composition-root.ts";
import { availableSessionWithRitual } from "./character-session-registry.ts";
import type { AvailableCharacterSession } from "./session-store.ts";

export function advanceCharacterSheetForOperation(
  root: McpPlaySessionRoot,
  input: Omit<
    CharacterSheetClassLevelGainInput,
    "unitLibrary" | "statBlockCatalog" | "supportProfile" | "sheet"
  > & {
    readonly sheet: AvailableCharacterSession;
  },
): Result.Result<
  AvailableCharacterSession,
  CharacterBuildAdvancementIssue | CharacterSheetIssue
> {
  return advanceCharacterSheetClassLevel({
    ...input,
    unitLibrary: root.unitLibrary,
    statBlockCatalog: root.statBlockCatalog,
    supportProfile: root.characterCreationSupportProfile,
  }).pipe(
    Result.map((sheet) => availableSessionWithRitual(input.sheet, sheet)),
  );
}
