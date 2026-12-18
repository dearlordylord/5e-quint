import type {
  BattleInputFrontier,
  BattleResolutionCheckpointBoundary,
  BattleState,
  BattleFill,
  GlyphDurableOccurrenceActiveEffect,
  BattleTargetSpatialFact,
  BattleSpellTargetSpatialFactRequest,
} from "./battle-state-execution.ts";
import type { BattleInterruptTrigger } from "./battle-interrupt-triggers.ts";
import type {
  BattleAreaId,
  BattleEffectExecutionRef,
  BattleSpellEffectOccurrenceId,
  BattleTablePositionId,
  CombatantId,
} from "./identity.ts";
export declare const GLYPH_STORED_SPELL_TARGET_SHAPES: readonly [
  "singleCreature",
  "area",
];
export declare const DURABLE_GLYPH_BASE_SPELL_LEVEL = 3;
export declare const GLYPH_STORED_SPELL_HOSTILE_PLACEMENT_SUBJECTS: readonly [
  "summoned_hostile_creatures",
  "harmful_objects",
  "traps",
];
export type GlyphStoredSpellReleaseProfile = {
  readonly kind: "glyphStoredSpellReleaseProfile";
  readonly storage: {
    readonly spellAccess: "prepared_spell";
    readonly castAsPartOfCreatingGlyph: true;
    readonly immediateEffect: "none";
    readonly baseMaxStoredSpellLevel: typeof DURABLE_GLYPH_BASE_SPELL_LEVEL;
    readonly upcastMaxStoredSpellLevel: "same_as_cast_slot_level";
    readonly targetShapes: typeof GLYPH_STORED_SPELL_TARGET_SHAPES;
  };
  readonly release: {
    readonly when: "glyph_triggered";
    readonly retargeting: {
      readonly singleCreatureSpellTarget: "triggering_creature";
      readonly areaSpellOrigin: "centered_on_triggering_creature";
    };
    readonly hostilePlacement: {
      readonly appliesTo: typeof GLYPH_STORED_SPELL_HOSTILE_PLACEMENT_SUBJECTS;
      readonly placement: "as_close_as_possible_to_triggering_creature";
      readonly attackTarget: "triggering_creature";
    };
    readonly concentration: {
      readonly ifStoredSpellRequiresConcentration: "lasts_full_duration";
      readonly owner: "duration";
    };
  };
};
export type GlyphTriggerOccurrenceWitness = {
  readonly kind: "tableWitnessedGlyphTriggerOccurrence";
  readonly effectRef: BattleEffectExecutionRef;
  readonly sourceEffectId: BattleSpellEffectOccurrenceId;
};
export type GlyphStoredSpellSingleCreatureRetargetingWitness = {
  readonly kind: "storedSpellTargetsTriggeringCreature";
  readonly targetId: CombatantId;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
};
export type GlyphStoredSpellAreaCenteringWitness = {
  readonly kind: "storedSpellAreaCenteredOnTriggeringCreature";
  readonly originAnchorId: CombatantId;
};
export type GlyphStoredSpellReleaseTargetingWitness =
  | GlyphStoredSpellSingleCreatureRetargetingWitness
  | GlyphStoredSpellAreaCenteringWitness;
export type GlyphStoredSpellHostilePlacementWitness =
  | {
      readonly kind: "storedSpellHostilePlacementNotApplicable";
    }
  | {
      readonly kind: "storedSpellHostilePlacement";
      readonly subject: "traps";
      readonly areaId: BattleAreaId;
      readonly placement: "as_close_as_possible_to_triggering_creature";
      readonly attackTargetId: CombatantId;
    }
  | {
      readonly kind: "storedSpellHostilePlacement";
      readonly subject: "harmful_objects";
      readonly positionId: BattleTablePositionId;
      readonly placement: "as_close_as_possible_to_triggering_creature";
      readonly attackTargetId: CombatantId;
    };
export type GlyphStoredSpellReleaseWitness = {
  readonly kind: "tableWitnessedGlyphStoredSpellRelease";
  readonly triggerOccurrence: GlyphTriggerOccurrenceWitness;
  readonly triggeringCreatureId: CombatantId;
  readonly targeting: GlyphStoredSpellReleaseTargetingWitness;
  readonly hostilePlacement: GlyphStoredSpellHostilePlacementWitness;
  readonly fills: readonly BattleFill[];
};
export type GlyphStoredSpellReleaseExecutionInput = {
  readonly state: BattleState;
  readonly profile: GlyphStoredSpellReleaseProfile;
  readonly witness: GlyphStoredSpellReleaseWitness;
  readonly handledInterruptTrigger?: BattleInterruptTrigger;
};
export type GlyphStoredSpellReleaseWitnessValidationFailure =
  | "sourceEffectMismatch"
  | "storedReleaseBranchMismatch"
  | "triggeringCreatureNotFound"
  | "storedSpellTargetShapeMismatch"
  | "storedSpellProcedureUnsupported"
  | "storedSpellConcentrationFullDurationUnsupported"
  | "triggerCreatureTargetMismatch"
  | "areaCenterMismatch"
  | "hostilePlacementRequired"
  | "hostilePlacementNotApplicable"
  | "hostilePlacementSubjectMismatch"
  | "hostilePlacementTargetMismatch"
  | "hostilePlacementAreaMismatch"
  | "hostilePlacementPositionMismatch"
  | "hostilePlacementReachMismatch"
  | "storedSpellResolutionInvalid";
export type ReleaseGlyphStoredSpellResult =
  | {
      readonly tag: "needsTargetSpatialFacts";
      readonly state: BattleState;
      readonly sourceEffectId: BattleSpellEffectOccurrenceId;
      readonly request: Required<
        Pick<
          BattleSpellTargetSpatialFactRequest,
          | "casterId"
          | "sourceProcedureRef"
          | "requiresEnemyProximityQualification"
        >
      >;
    }
  | {
      readonly tag: "released";
      readonly state: BattleState;
      readonly effect: GlyphDurableOccurrenceActiveEffect;
      readonly triggeringCreatureId: CombatantId;
      readonly storedProcedure: Extract<
        GlyphDurableOccurrenceActiveEffect["release"],
        {
          readonly kind: "spellGlyph";
        }
      >["storedProcedure"];
    }
  | {
      readonly tag: "notFound";
      readonly state: BattleState;
      readonly sourceEffectId: BattleSpellEffectOccurrenceId;
    }
  | {
      readonly tag: "ambiguousOccurrence";
      readonly state: BattleState;
      readonly sourceEffectId: BattleSpellEffectOccurrenceId;
    }
  | {
      readonly tag: "invalidWitness";
      readonly state: BattleState;
      readonly sourceEffectId: BattleSpellEffectOccurrenceId;
      readonly reason: GlyphStoredSpellReleaseWitnessValidationFailure;
      readonly message?: string;
    }
  | {
      readonly tag: "needsHoles";
      readonly state: BattleState;
      readonly sourceEffectId: BattleSpellEffectOccurrenceId;
      readonly frontier: BattleInputFrontier;
      readonly checkpointBoundary?: BattleResolutionCheckpointBoundary;
    };
