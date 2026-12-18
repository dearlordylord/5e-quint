import { type MagicInitiateSpellAccessSourceFacts } from "@dnd/surface/surface/character-creation-readers";
import { type UnitCatalog } from "@dnd/surface/surface/unit-catalog-core";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";
import type {
  CharacterBuild,
  CharacterBuildMagicInitiateSpellAccess,
} from "./types.ts";
export type CharacterBuildMagicInitiateSpellAccessIssue = {
  readonly index?: number;
  readonly message: string;
};
type MagicInitiateSpellAccessBuildContext = Pick<
  CharacterBuild,
  "background" | "species" | "features"
>;
export type MagicInitiateAbility =
  MagicInitiateSpellAccessSourceFacts["spellcastingAbilityOptions"][number];
export declare function parseCharacterBuildMagicInitiateSpellAccesses(input: {
  readonly value: unknown;
  readonly build: MagicInitiateSpellAccessBuildContext;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly CharacterBuildMagicInitiateSpellAccess[],
  readonly [
    CharacterBuildMagicInitiateSpellAccessIssue,
    ...CharacterBuildMagicInitiateSpellAccessIssue[],
  ]
>;
/**
 * Projects the selected origin feats that are actually owned through the
 * selected species' origin-feat grant source. Stored builds retain the
 * selected feature and its source, but the species Surface facts remain the
 * authority for whether that source can grant an origin feat.
 */
export declare function characterBuildSpeciesOriginFeatUnitIds(input: {
  readonly species: CharacterBuild["species"];
  readonly features: CharacterBuild["features"];
  readonly unitLibrary: UnitCatalog;
}): readonly UnitRecord["id"][];
export {};
