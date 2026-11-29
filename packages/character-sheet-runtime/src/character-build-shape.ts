import type { CharacterBuildProjection } from "@dnd/character-creation-runtime/consumer-protocol";

import type {
  NonSpellcastingCharacterBuild,
  SheetBuildHistory,
  SpellcastingCharacterBuild,
} from "./sheet-types.ts";

export function characterBuildHasBookOfShadows(
  build: CharacterBuildProjection,
): boolean {
  return (
    build.spellcasting?.sources.some(
      (source) => source.bookOfShadows !== undefined,
    ) ?? false
  );
}

export function isSpellcastingBuild<History extends SheetBuildHistory>(
  build: CharacterBuildProjection & { readonly development: History },
): build is SpellcastingCharacterBuild<History> {
  return build.spellcasting !== undefined;
}

export function isNonSpellcastingBuild<History extends SheetBuildHistory>(
  build: CharacterBuildProjection & { readonly development: History },
): build is NonSpellcastingCharacterBuild<History> {
  return build.spellcasting === undefined;
}
