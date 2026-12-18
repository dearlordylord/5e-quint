import { PositiveInteger } from "@dnd/shared/types";
import {
  type MechanicsGraphPathNode,
  type UnitMechanicsPath,
} from "./mechanics-graph-path.ts";
export declare const SPELL_MECHANICS_HEADER_FACTS: readonly [
  "level",
  "school",
  "range",
  "components",
  "duration",
  "castingTime",
  "family",
];
export type SpellMechanicsHeaderFact =
  (typeof SPELL_MECHANICS_HEADER_FACTS)[number];
export declare const SPELL_MECHANICS_HEADER_FACT_ORDINALS: {
  readonly level: number &
    import("effect/Brand").Brand<"Integer"> &
    import("effect/Brand").Brand<"PositiveInteger">;
  readonly school: number &
    import("effect/Brand").Brand<"Integer"> &
    import("effect/Brand").Brand<"PositiveInteger">;
  readonly range: number &
    import("effect/Brand").Brand<"Integer"> &
    import("effect/Brand").Brand<"PositiveInteger">;
  readonly components: number &
    import("effect/Brand").Brand<"Integer"> &
    import("effect/Brand").Brand<"PositiveInteger">;
  readonly duration: number &
    import("effect/Brand").Brand<"Integer"> &
    import("effect/Brand").Brand<"PositiveInteger">;
  readonly castingTime: number &
    import("effect/Brand").Brand<"Integer"> &
    import("effect/Brand").Brand<"PositiveInteger">;
  readonly family: number &
    import("effect/Brand").Brand<"Integer"> &
    import("effect/Brand").Brand<"PositiveInteger">;
};
export declare const SPELL_MATERIAL_COMPONENT_BRANCHES: readonly [
  "cost",
  "consumption",
];
export type SpellMaterialComponentBranch =
  (typeof SPELL_MATERIAL_COMPONENT_BRANCHES)[number];
export declare const SPELL_MATERIAL_COMPONENT_BRANCH_COORDINATES: {
  readonly cost: {
    readonly role: "resource";
    readonly ordinal: number &
      import("effect/Brand").Brand<"Integer"> &
      import("effect/Brand").Brand<"PositiveInteger">;
  };
  readonly consumption: {
    readonly role: "effect";
    readonly ordinal: number &
      import("effect/Brand").Brand<"Integer"> &
      import("effect/Brand").Brand<"PositiveInteger">;
  };
};
export declare const SPELL_DURATION_BRANCHES: readonly [
  "value",
  "extension",
  "ending",
];
export type SpellDurationBranch = (typeof SPELL_DURATION_BRANCHES)[number];
export declare const SPELL_DURATION_BRANCH_COORDINATES: {
  readonly value: {
    readonly role: "generalFact";
    readonly firstOrdinal: number &
      import("effect/Brand").Brand<"Integer"> &
      import("effect/Brand").Brand<"PositiveInteger">;
  };
  readonly extension: {
    readonly role: "extension";
    readonly firstOrdinal: number &
      import("effect/Brand").Brand<"Integer"> &
      import("effect/Brand").Brand<"PositiveInteger">;
  };
  readonly ending: {
    readonly role: "effect";
    readonly firstOrdinal: number &
      import("effect/Brand").Brand<"Integer"> &
      import("effect/Brand").Brand<"PositiveInteger">;
  };
};
declare const RECORD_MECHANICS_NODE: {
  readonly kind: "singleton";
  readonly role: "recordMechanics";
};
export type SpellMechanicsBranchPath = Omit<UnitMechanicsPath, "nodes"> & {
  readonly nodes: readonly [
    typeof RECORD_MECHANICS_NODE,
    MechanicsGraphPathNode,
    ...MechanicsGraphPathNode[],
  ];
};
/**
 * The root coordinate for a spell's authored mechanics graph. This coordinate
 * alone does not certify that any represented mechanics branch was consumed.
 */
export declare function spellMechanicsRootPath(): UnitMechanicsPath;
export declare function spellMechanicsHeaderPath(
  fact: SpellMechanicsHeaderFact,
): SpellMechanicsBranchPath;
export declare function spellMaterialComponentPath(
  branch: SpellMaterialComponentBranch,
): SpellMechanicsBranchPath;
export declare function spellDurationValuePath(): SpellMechanicsBranchPath;
export declare function spellDurationExtensionPath(
  ordinal: PositiveInteger,
): SpellMechanicsBranchPath;
export declare function spellDurationEndingPath(
  ordinal: PositiveInteger,
): SpellMechanicsBranchPath;
export declare function spellActivationPhasePath(
  phaseOrdinal: PositiveInteger,
): SpellMechanicsBranchPath;
export declare function spellActivationAttachmentPath(
  phaseOrdinal: PositiveInteger,
): SpellMechanicsBranchPath;
export declare function spellActivationRepeatPath(
  phaseOrdinal: PositiveInteger,
  repeatOrdinal: PositiveInteger,
): SpellMechanicsBranchPath;
export declare function spellActivationEffectPath(
  phaseOrdinal: PositiveInteger,
  effectOrdinal: PositiveInteger,
): SpellMechanicsBranchPath;
export declare function spellOngoingAttachmentPath(): SpellMechanicsBranchPath;
/** Canonical root resource coordinate for an ongoing effect's concurrency limit. */
export declare function spellOngoingConcurrentEffectLimitPath(): SpellMechanicsBranchPath;
export declare function spellOngoingInitialPhasePath(): SpellMechanicsBranchPath;
export declare function spellOngoingOperationPath(
  operationOrdinal: PositiveInteger,
): SpellMechanicsBranchPath;
/**
 * Canonical coordinate for a modal ongoing-effect's collective mode choice.
 * Individual options intentionally have no coordinates: the Surface tracer
 * emits them as one collective choice node.
 */
export declare function spellOngoingModeChoicePath(): SpellMechanicsBranchPath;
export declare function spellOngoingOperationEffectPath(
  operationOrdinal: PositiveInteger,
): SpellMechanicsBranchPath;
/** A protection capability nested under its owning creature-type effect. */
export declare function spellCreatureTypeScopedProtectionPath(
  creatureTypeEffectPath: SpellMechanicsBranchPath,
  protectionOrdinal: PositiveInteger,
): SpellMechanicsBranchPath;
/** An outcome nested under its shared relevant-effect protection scope. */
export declare function spellRelevantEffectProtectionOutcomePath(
  relevantEffectProtectionPath: SpellMechanicsBranchPath,
  outcomeOrdinal: PositiveInteger,
): SpellMechanicsBranchPath;
export declare function spellOngoingSpecialFunctionPath(
  creatureTypeWardPath: SpellMechanicsBranchPath,
  specialFunctionOrdinal: PositiveInteger,
): SpellMechanicsBranchPath;
export declare function spellOngoingSpecialFunctionTargetPath(
  creatureTypeWardPath: SpellMechanicsBranchPath,
  specialFunctionOrdinal: PositiveInteger,
): SpellMechanicsBranchPath;
export declare function spellOngoingSpecialFunctionResolutionPath(
  creatureTypeWardPath: SpellMechanicsBranchPath,
  specialFunctionOrdinal: PositiveInteger,
): SpellMechanicsBranchPath;
export declare function spellOngoingSpecialFunctionResultPath(
  creatureTypeWardPath: SpellMechanicsBranchPath,
  specialFunctionOrdinal: PositiveInteger,
): SpellMechanicsBranchPath;
export declare function spellOngoingSpecialFunctionSpellEndingPath(
  creatureTypeWardPath: SpellMechanicsBranchPath,
  specialFunctionOrdinal: PositiveInteger,
): SpellMechanicsBranchPath;
/** Canonical coordinate for each root-authored ongoing conditional mechanic. */
export declare function spellOngoingAuthoredConditionalMechanicPath(
  ordinal: PositiveInteger,
): SpellMechanicsBranchPath;
export declare function spellTemplatedSpawnCapacityPath(): SpellMechanicsBranchPath;
export declare function spellTemplatedSpawnStatBlockPath(): SpellMechanicsBranchPath;
export declare function spellTemplatedSpawnSizeTierPath(
  tierOrdinal: PositiveInteger,
): SpellMechanicsBranchPath;
export declare function spellTemplatedSpawnControlPath(): SpellMechanicsBranchPath;
export declare function spellTemplatedSpawnReversionPath(): SpellMechanicsBranchPath;
export declare function spellSpawnedCreaturePath(): SpellMechanicsBranchPath;
export declare function spellSpawnedCreatureControlPath(): SpellMechanicsBranchPath;
export declare function spellSpawnedCreatureDismissalPath(): SpellMechanicsBranchPath;
export declare function spellGlyphOccurrencePath(): SpellMechanicsBranchPath;
export declare function spellGlyphTriggerPath(): SpellMechanicsBranchPath;
export declare function spellGlyphReleasePath(): SpellMechanicsBranchPath;
export declare function spellGlyphExplosiveReleasePath(): SpellMechanicsBranchPath;
export declare function spellGlyphStoredReleasePath(): SpellMechanicsBranchPath;
export {};
