import { type CharacterCreationSupportProfile } from "./support-gates.ts";
import type { CharacterProgression } from "./character-progression-types.ts";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";
/**
 * The public character-creation workflow currently composes characters only
 * through character level two. This is a workflow boundary, not a content or
 * spell-level truncation: retained records remain whole.
 */
export declare const CHARACTER_CREATION_WORKFLOW_HORIZON: {
  readonly maxCharacterLevel: import("@dnd/shared/game-facts").CharacterClassLevel;
};
export type CharacterCreationWorkflowHorizon =
  typeof CHARACTER_CREATION_WORKFLOW_HORIZON;
export type CharacterCreationWorkflowRoots = {
  readonly horizon: CharacterCreationWorkflowHorizon;
  readonly progressions: readonly CharacterProgression[];
  readonly unitIds: readonly UnitRecord["id"][];
};
export type CharacterCreationWorkflowRootIssue =
  | {
      readonly tag: "missingCharacterCreationWorkflowRoot";
      readonly unitId: UnitRecord["id"];
    }
  | {
      readonly tag: "characterCreationWorkflowRootKindMismatch";
      readonly unitId: UnitRecord["id"];
      readonly expectedKind: "class" | "background" | "species";
      readonly actualKind: UnitRecord["kind"];
    };
export type CharacterCreationWorkflowRootIssues = readonly [
  CharacterCreationWorkflowRootIssue,
  ...CharacterCreationWorkflowRootIssue[],
];
/**
 * Derive the progression paths that the production creation reducer can
 * discover inside the level-one/two workflow horizon. Filtering the existing
 * support profile's progression capabilities keeps this operation tied to the
 * one admission owner while retaining the first multiclass gains.
 */
export declare function characterCreationWorkflowProgressions(
  supportProfile?: CharacterCreationSupportProfile,
): readonly CharacterProgression[];
/**
 * Return every catalog record that production creation discovery can select or
 * consult at levels one and two. The operation intentionally asks the catalog
 * about mechanics/category families (spells, feats, equipment, and species
 * traits) instead of maintaining a second id allowlist.
 */
export declare function deriveCharacterCreationWorkflowRoots(input: {
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile?: CharacterCreationSupportProfile;
}): Result.Result<
  CharacterCreationWorkflowRoots,
  CharacterCreationWorkflowRootIssues
>;
