import type { CharacterSheetId } from "@dnd/character-sheet-runtime";
import type { openClassLevelChoices } from "./character-session-class-level-gain.ts";
import { errorContent } from "./tool-content.ts";

/** The refusal of a Character Session operation: a message, and what it left open. */
export function characterSessionOperationInvalid(
  characterId: CharacterSheetId,
  message: string,
  openChoices?: ReturnType<typeof openClassLevelChoices>,
) {
  return errorContent("Character session operation failed.", {
    code: "CHARACTER_SESSION_OPERATION_INVALID",
    characterId,
    message,
    ...(openChoices === undefined ? {} : { openChoices }),
  });
}
