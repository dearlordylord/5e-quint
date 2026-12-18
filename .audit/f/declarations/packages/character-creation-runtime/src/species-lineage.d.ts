import { Result } from "effect";
import {
  type SpeciesLineageOption,
  type SpeciesTraitSpellGrant,
  type SpeciesTraitSpellGrantSelection,
  type UnitRecord,
} from "@dnd/surface/surface/types";
import type {
  CharacterBuildProjection,
  CharacterBuildSpeciesLineageSpellcastingAbility,
  UnitCatalog,
} from "./types.ts";
export type CharacterBuildSpeciesLineageOption = SpeciesLineageOption;
export type CharacterBuildSpeciesLineageTraitProjection = {
  readonly traitUnitId: UnitRecord["id"];
  readonly spellcastingAbility: CharacterBuildSpeciesLineageSpellcastingAbility;
  readonly option: CharacterBuildSpeciesLineageOption;
};
export type CharacterBuildSpeciesLineageTraitProjectionIssue = {
  readonly tag: "speciesLineageTraitProjectionIssue";
  readonly message: string;
};
export declare function characterBuildSpeciesLineageTraitProjection(input: {
  readonly build: Pick<
    CharacterBuildProjection,
    "species" | "speciesChoiceFacts"
  >;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterBuildSpeciesLineageTraitProjection | undefined,
  CharacterBuildSpeciesLineageTraitProjectionIssue
>;
/**
 * A spell a character knows or always has prepared from a species trait, cast
 * with the spellcasting ability chosen for the species lineage.
 */
export type CharacterBuildSpeciesTraitSpellGrant = {
  readonly sourceUnitId: UnitRecord["id"];
  readonly spellId: UnitRecord["id"];
  readonly spellcastingAbility: CharacterBuildSpeciesLineageSpellcastingAbility;
  readonly preparation: "learnedCantrip" | "alwaysPrepared";
  readonly freeCasts?: SpeciesTraitSpellGrant["freeCasts"];
};
/**
 * A species trait's Spell Access in a build: the trait, which of its spells
 * the build selected, the spellcasting ability chosen for the lineage, and
 * the spells it grants at the build's character level.
 */
export type CharacterBuildSpeciesTraitSpellAccess = {
  readonly sourceUnitId: UnitRecord["id"];
  readonly grantSelection: SpeciesTraitSpellGrantSelection;
  readonly spellcastingAbility: CharacterBuildSpeciesLineageSpellcastingAbility;
  readonly grants: readonly CharacterBuildSpeciesTraitSpellGrant[];
};
/**
 * The Spell Accesses of a build's species traits at its character level: the
 * selected lineage option's level 1 spells and the character-level spells it
 * has reached, plus the spells of traits that use the lineage's spellcasting
 * ability (SRD 5.2.1 character-origins.md: Elven Lineage, Fiendish Legacy,
 * Gnomish Lineage and Otherworldly Presence).
 */
export declare function characterBuildSpeciesTraitSpellAccesses(input: {
  readonly build: Pick<
    CharacterBuildProjection,
    "species" | "speciesChoiceFacts" | "progression"
  >;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly CharacterBuildSpeciesTraitSpellAccess[],
  CharacterBuildSpeciesLineageTraitProjectionIssue
>;
/**
 * The spells a build's species traits grant at its character level, one row
 * per spell of each species trait Spell Access.
 */
export declare function characterBuildSpeciesTraitSpellGrants(input: {
  readonly build: Pick<
    CharacterBuildProjection,
    "species" | "speciesChoiceFacts" | "progression"
  >;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly CharacterBuildSpeciesTraitSpellGrant[],
  CharacterBuildSpeciesLineageTraitProjectionIssue
>;
