import {
  type MovementFeet,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type {
  DamageType,
  GlyphWardingExplosiveRuneBranch,
} from "@dnd/surface/surface/types";
import {
  DURABLE_GLYPH_BASE_SPELL_LEVEL,
  type GlyphStoredSpellReleaseProfile,
  type GlyphStoredSpellReleaseWitness,
  type ReleaseGlyphStoredSpellResult,
  type GlyphTriggerOccurrenceWitness,
} from "../glyph-durable-occurrence-execution-types.ts";
export type {
  GlyphStoredSpellAreaCenteringWitness,
  GlyphStoredSpellHostilePlacementWitness,
  GlyphStoredSpellReleaseProfile,
  GlyphStoredSpellReleaseTargetingWitness,
  GlyphStoredSpellReleaseWitness,
  GlyphStoredSpellSingleCreatureRetargetingWitness,
  GlyphTriggerOccurrenceWitness,
} from "../glyph-durable-occurrence-execution-types.ts";
import type {
  BattleAttackDamageDispositionHole,
  BattleConcentrationSavingThrowHole,
  BattleFill,
  BattleGlyphExplosiveRuneDamageRollHole,
  BattleGlyphExplosiveRuneSavingThrowOutcomeHole,
  BattleSaveGatedConditionRepeatSavingThrowOutcomeHole,
  BattleSpellDamageReductionRollHole,
  BattleState,
  GlyphDurableOccurrenceActiveEffect,
  GlyphDurableOccurrenceAnchor,
  GlyphStoredSpellInvocationCandidate,
} from "../battle-state-execution.ts";
import type { BattleEffectOccurrenceIdentity } from "../active-effect/types.ts";
import { type SpellProcedureExecutionRegistry } from "./spell-procedure-profiles/execution-registry.ts";
import type { SpellProcedureExecution } from "../character-execution.ts";
import type {
  BattleAreaId,
  BattleEffectExecutionRef,
  BattleProcedureExecutionRef,
  BattleSpellEffectOccurrenceId,
  BattleTablePositionId,
  CombatantId,
} from "../identity.ts";
import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import type {
  SpellMechanicsAdmissionSource,
  SpellProcedureAdmissionIssue,
  StaticSpellMechanicsInspection,
} from "./spell-procedure-profiles/spell-mechanics-admission.ts";
import { type BattleSpellEffectLevel } from "./spells-effective-level.ts";
declare const GLYPH_EXPLOSIVE_RUNE_BASE_DAMAGE_DICE = 5;
declare const GLYPH_EXPLOSIVE_RUNE_DAMAGE_DIE_SIZE = 8;
declare const GLYPH_EXPLOSIVE_RUNE_DAMAGE_TYPES: readonly [
  "acid",
  "cold",
  "fire",
  "lightning",
  "thunder",
];
type GlyphDurableOccurrenceStoredSpellReleaseCandidate = {
  readonly kind: "spellGlyph";
  readonly storedInvocation: GlyphStoredSpellInvocationCandidate;
};
type GlyphDurableOccurrenceCompletedInscriptionRelease =
  | Extract<
      GlyphDurableOccurrenceActiveEffect["release"],
      {
        readonly kind: "explosiveRune";
      }
    >
  | GlyphDurableOccurrenceStoredSpellReleaseCandidate;
type GlyphExplosiveRuneConcentrationSavingThrowFill = Extract<
  BattleFill,
  {
    readonly kind: "concentrationSavingThrow";
  }
>;
type GlyphExplosiveRuneDamageDispositionFill = Extract<
  BattleFill,
  {
    readonly kind: "attackDamageDisposition";
  }
>;
type GlyphExplosiveRuneSaveGatedConditionWithRepeatRepeatSaveFill = Extract<
  BattleFill,
  {
    readonly kind: "savingThrowOutcome";
  }
>;
type GlyphExplosiveRuneSavingThrowOutcomeFill = Extract<
  BattleFill,
  {
    readonly kind: "savingThrowOutcome";
  }
>;
type GlyphExplosiveRuneSpellDamageReductionRollFill = Extract<
  BattleFill,
  {
    readonly kind: "rolledDice";
  }
>;
type GlyphExplosiveRuneDamageResolutionHole =
  | BattleGlyphExplosiveRuneDamageRollHole
  | BattleSpellDamageReductionRollHole
  | BattleConcentrationSavingThrowHole
  | BattleAttackDamageDispositionHole
  | BattleSaveGatedConditionRepeatSavingThrowOutcomeHole;
type GlyphExplosiveRuneReleaseHole =
  | BattleGlyphExplosiveRuneSavingThrowOutcomeHole
  | GlyphExplosiveRuneDamageResolutionHole;
export type GlyphDurableOccurrenceProfile = {
  readonly kind: "glyphDurableOccurrenceProfile";
  readonly minimumSpellLevel: BattleSpellEffectLevel;
  readonly creationBoundary: {
    readonly kind: "completedOneHourInscription";
    readonly castingHours: 1;
  };
  readonly maxCoveredDiameterFeet: MovementFeet;
  readonly notice: GlyphDurableOccurrenceActiveEffect["notice"];
  readonly trigger: GlyphDurableOccurrenceActiveEffect["trigger"];
  readonly movementInvalidation: GlyphDurableOccurrenceActiveEffect["movementInvalidation"];
  readonly release: {
    readonly explosiveRune: GlyphExplosiveRuneReleaseProfile;
    readonly spellGlyph: GlyphStoredSpellReleaseProfile;
  };
};
export type GlyphExplosiveRuneReleaseProfile = {
  readonly kind: "glyphExplosiveRuneReleaseProfile";
  readonly area: {
    readonly kind: "sphere";
    readonly radiusFeet: MovementFeet;
    readonly origin: "glyph";
    readonly membership: "table_witnessed_area_membership";
  };
  readonly save: {
    readonly ability: "dex";
    readonly dc: GlyphWardingExplosiveRuneBranch["save"]["dc"];
    readonly successDamage: "half";
  };
  readonly damage: {
    readonly damageTypes: typeof GLYPH_EXPLOSIVE_RUNE_DAMAGE_TYPES;
    readonly dice: {
      readonly baseDice: typeof GLYPH_EXPLOSIVE_RUNE_BASE_DAMAGE_DICE;
      readonly dieSize: typeof GLYPH_EXPLOSIVE_RUNE_DAMAGE_DIE_SIZE;
      readonly perSlotAboveBaseDice: 1;
      readonly baseLevel: typeof DURABLE_GLYPH_BASE_SPELL_LEVEL;
    };
  };
};
export type GlyphExplosiveRuneDamageRollHole =
  BattleGlyphExplosiveRuneDamageRollHole;
export type CompletedGlyphInscriptionWitness = {
  readonly kind: "completedGlyphInscription";
  readonly sourceEffectId: BattleSpellEffectOccurrenceId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly sourceCombatantId: CombatantId;
  readonly sourceSpellLevel: BattleSpellEffectLevel;
  readonly release: GlyphDurableOccurrenceCompletedInscriptionRelease;
  readonly anchor: GlyphDurableOccurrenceAnchor;
  readonly coveredAreaId: BattleAreaId;
  readonly castLocationId: BattleTablePositionId;
};
export type GlyphExplosiveRuneAreaMembership =
  | {
      readonly kind: "noCreaturesInArea";
      readonly affectedTargetIds: readonly [];
    }
  | {
      readonly kind: "creaturesInArea";
      readonly affectedTargetIds: readonly [CombatantId, ...CombatantId[]];
      readonly savingThrowOutcomes: readonly GlyphExplosiveRuneSavingThrowOutcomeFill[];
      readonly damageRoll?: Extract<
        BattleFill,
        {
          readonly kind: "rolledDice";
        }
      >;
      readonly spellDamageReductionRolls: readonly GlyphExplosiveRuneSpellDamageReductionRollFill[];
      readonly concentrationSavingThrows: readonly GlyphExplosiveRuneConcentrationSavingThrowFill[];
      readonly damageDispositions: readonly GlyphExplosiveRuneDamageDispositionFill[];
      readonly saveGatedConditionWithRepeatDamageRepeatSaves: readonly GlyphExplosiveRuneSaveGatedConditionWithRepeatRepeatSaveFill[];
    };
export type GlyphExplosiveRuneReleaseWitness = {
  readonly kind: "tableWitnessedGlyphExplosiveRuneRelease";
  readonly triggerOccurrence: GlyphTriggerOccurrenceWitness;
  readonly coveredAreaId: BattleAreaId;
  readonly areaMembership: GlyphExplosiveRuneAreaMembership;
};
export type GlyphMovementInvalidationWitness = {
  readonly kind: "tableWitnessedGlyphMovementInvalidation";
  readonly effectRef: BattleEffectExecutionRef;
  readonly sourceEffectId: BattleSpellEffectOccurrenceId;
  readonly movedSubject: "inscribed_surface_or_object";
  readonly castLocationId: BattleTablePositionId;
  readonly distanceFrom: "cast_location";
  readonly distanceFeet: MovementFeet;
};
export type GlyphDurableOccurrenceEndWitness =
  | GlyphTriggerOccurrenceWitness
  | GlyphMovementInvalidationWitness;
export type GlyphDurableOccurrenceTemplate = Omit<
  GlyphDurableOccurrenceActiveEffect,
  "effectRef"
> & {
  readonly effectRef?: never;
};
export type StoredGlyphDurableOccurrenceEffect =
  GlyphDurableOccurrenceActiveEffect & BattleEffectOccurrenceIdentity;
export type GlyphDurableOccurrenceEffectFromCompletedInscriptionResult =
  | {
      readonly tag: "created";
      readonly effect: GlyphDurableOccurrenceTemplate;
    }
  | {
      readonly tag: "sourceSpellLevelBelowMinimum";
      readonly sourceSpellLevel: BattleSpellEffectLevel;
      readonly minimumSpellLevel: BattleSpellEffectLevel;
    }
  | {
      readonly tag: "unsupportedExplosiveRuneDamageType";
      readonly damageType: DamageType;
      readonly supportedDamageTypes: typeof GLYPH_EXPLOSIVE_RUNE_DAMAGE_TYPES;
    }
  | {
      readonly tag: "storedSpellLevelAboveGlyphSlot";
      readonly storedSpellLevel: BattleSpellEffectLevel;
      readonly sourceSpellLevel: BattleSpellEffectLevel;
    }
  | {
      readonly tag: "storedSpellTargetShapeUnsupported";
      readonly storedInvocation: GlyphStoredSpellInvocationCandidate;
    }
  | {
      readonly tag: "storedSpellProcedureUnsupported";
      readonly storedInvocation: GlyphStoredSpellInvocationCandidate;
    }
  | {
      readonly tag: "storedSpellConcentrationFullDurationUnsupported";
      readonly storedInvocation: GlyphStoredSpellInvocationCandidate;
    };
export type AddGlyphDurableOccurrenceResult =
  | {
      readonly tag: "added";
      readonly state: BattleState;
      readonly effect: StoredGlyphDurableOccurrenceEffect;
    }
  | {
      readonly tag: "sourceCombatantNotFound";
      readonly state: BattleState;
      readonly sourceCombatantId: CombatantId;
    }
  | {
      readonly tag: "duplicateOccurrence";
      readonly state: BattleState;
      readonly sourceEffectId: BattleSpellEffectOccurrenceId;
    };
export type EndGlyphDurableOccurrenceResult =
  | {
      readonly tag: "ended";
      readonly state: BattleState;
      readonly effect: GlyphDurableOccurrenceActiveEffect;
      readonly reason: "triggered" | "movementInvalidation";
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
      readonly reason:
        | "sourceEffectMismatch"
        | "castLocationMismatch"
        | "movementNotBeyondThreshold"
        | "releaseRequired";
    };
export type ReleaseGlyphExplosiveRuneResult =
  | {
      readonly tag: "released";
      readonly state: BattleState;
      readonly effect: GlyphDurableOccurrenceActiveEffect;
      readonly affectedTargetIds: readonly CombatantId[];
      readonly damageRollTotal: number;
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
      readonly reason: GlyphExplosiveRuneReleaseWitnessValidationFailure;
    }
  | {
      readonly tag: "needsHoles";
      readonly state: BattleState;
      readonly sourceEffectId: BattleSpellEffectOccurrenceId;
      readonly holes: ReadonlyNonEmptyArray<GlyphExplosiveRuneReleaseHole>;
    };
type GlyphExplosiveRuneReleaseWitnessValidationFailure =
  | "sourceEffectMismatch"
  | "releaseBranchMismatch"
  | "coveredAreaMismatch"
  | "duplicateAffectedTarget"
  | "affectedTargetNotFound"
  | "spellSaveDcUnavailable"
  | "storedReleaseDamageTypeUnsupported"
  | "savingThrowOutcomeMismatch"
  | "damageRollMismatch"
  | "spellDamageReductionMismatch"
  | "concentrationSavingThrowMismatch"
  | "damageDispositionMismatch"
  | "saveGatedConditionWithRepeatDamageRepeatSaveMismatch";
export type GlyphDurableOccurrenceMechanicsFacts = {
  readonly profile: GlyphDurableOccurrenceProfile;
};
export declare const GLYPH_DURABLE_OCCURRENCE_FAILED_FACTS: readonly [
  "level",
  "castingTime",
  "range",
  "materialCost",
  "materialConsumption",
  "components",
  "duration",
  "occurrence",
  "trigger",
  "explosiveRuneRelease",
  "storedSpellRelease",
];
type GlyphDurableOccurrenceFailedFact =
  (typeof GLYPH_DURABLE_OCCURRENCE_FAILED_FACTS)[number];
export type GlyphDurableOccurrenceAdmissionIssue = SpellProcedureAdmissionIssue<
  "glyphDurableOccurrence",
  GlyphDurableOccurrenceFailedFact
>;
export declare function admitGlyphDurableOccurrenceMechanics(
  source: SpellMechanicsAdmissionSource,
): StaticSpellMechanicsInspection<
  "glyphDurableOccurrence",
  GlyphDurableOccurrenceMechanicsFacts,
  GlyphDurableOccurrenceAdmissionIssue
>;
export declare const glyphDurableOccurrenceAdmission: {
  admitMechanics: typeof admitGlyphDurableOccurrenceMechanics;
};
export declare function glyphDurableOccurrenceEffectFromCompletedInscriptionWithProjection(input: {
  readonly profile: GlyphDurableOccurrenceProfile;
  readonly witness: CompletedGlyphInscriptionWitness;
  readonly projectStoredInvocation: (
    invocation: GlyphStoredSpellInvocationCandidate,
  ) => SpellProcedureExecution | undefined;
}): GlyphDurableOccurrenceEffectFromCompletedInscriptionResult;
export declare function glyphExplosiveRuneDamageRollHole(input: {
  readonly profile: GlyphExplosiveRuneReleaseProfile;
  readonly effect: StoredGlyphDurableOccurrenceEffect;
}): GlyphExplosiveRuneDamageRollHole;
export declare function glyphExplosiveRuneSavingThrowOutcomeHole(input: {
  readonly state: BattleState;
  readonly effect: StoredGlyphDurableOccurrenceEffect;
  readonly targetIds: readonly [CombatantId, ...CombatantId[]];
}): BattleGlyphExplosiveRuneSavingThrowOutcomeHole | null;
export declare function releaseGlyphExplosiveRune(input: {
  readonly state: BattleState;
  readonly profile: GlyphExplosiveRuneReleaseProfile;
  readonly witness: GlyphExplosiveRuneReleaseWitness;
}): ReleaseGlyphExplosiveRuneResult;
export declare function releaseGlyphStoredSpell(input: {
  readonly state: BattleState;
  readonly profile: GlyphStoredSpellReleaseProfile;
  readonly witness: GlyphStoredSpellReleaseWitness;
  readonly executionRegistry: SpellProcedureExecutionRegistry;
  readonly handledInterruptTrigger?: BattleInterruptTrigger;
}): ReleaseGlyphStoredSpellResult;
export declare function addGlyphDurableOccurrence(input: {
  readonly state: BattleState;
  readonly effect: GlyphDurableOccurrenceTemplate;
}): AddGlyphDurableOccurrenceResult;
export declare function endGlyphDurableOccurrence(input: {
  readonly state: BattleState;
  readonly witness: GlyphDurableOccurrenceEndWitness;
}): EndGlyphDurableOccurrenceResult;
