import {
  createFreshCharacterSheetWithStatBlockCatalog as constructFreshCharacterSheet,
  type FreshCharacterSheetConstructionInput,
} from "./fresh-character-sheet-construction-core.ts";

export function createFreshCharacterSheetWithStatBlockCatalog(
  input: FreshCharacterSheetConstructionInput,
) {
  return constructFreshCharacterSheet(input);
}

export type { FreshCharacterSheetConstructionInput };
export { freshCharacterSheetProjection } from "./fresh-character-sheet.ts";
export { characterSheetId, type CharacterSheetId } from "./sheet-types.ts";
