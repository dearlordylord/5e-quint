import {
  advanceCharacterSheetClassLevel,
  type CharacterSheetClassLevelGainInput,
} from "@dnd/character-sheet-runtime";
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
): Result.Result<AvailableCharacterSession, string> {
  return advanceCharacterSheetClassLevel({
    ...input,
    unitLibrary: root.unitLibrary,
    statBlockCatalog: root.statBlockCatalog,
    supportProfile: root.characterCreationSupportProfile,
  }).pipe(
    Result.mapError((issue) => issue.message),
    Result.map((sheet) => availableSessionWithRitual(input.sheet, sheet)),
  );
}
