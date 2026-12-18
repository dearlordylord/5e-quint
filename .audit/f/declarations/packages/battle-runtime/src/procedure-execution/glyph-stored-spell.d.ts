import { Brand } from "effect";
import type { SpellProcedureExecution } from "./spell-procedure-execution.ts";
import type { SpellRuleExecutionFacts } from "./spell-rule-facts.ts";
import type {
  LeveledSpellAccess,
  SpellSlotInvocationResource,
} from "./spell-invocation-vocabulary.ts";
export declare const GLYPH_STORED_AREA_ONGOING_PROCEDURES: readonly [
  "persistentAreaTrait",
  "magicalDarknessPointOrigin",
  "persistentAreaSaveDamage",
  "areaMovementDistanceDamage",
  "persistentAreaSaveConditionEscape",
  "directionalPersistentArea",
];
export type GlyphStoredAreaOngoingProcedure =
  (typeof GLYPH_STORED_AREA_ONGOING_PROCEDURES)[number];
export declare const GLYPH_STORED_AREA_CONTROL_PROCEDURES: readonly [
  "saveGatedAreaControl",
];
export type GlyphStoredAreaControlProcedure =
  (typeof GLYPH_STORED_AREA_CONTROL_PROCEDURES)[number];
export declare const GLYPH_STORED_SINGLE_CREATURE_ACTIVE_EFFECT_PROCEDURES: readonly [
  "scalarBuff",
  "rollModifier",
  "creatureSizeIncrease",
  "creatureSizeDecrease",
  "controlledVerticalSuspension",
  "directCondition",
  "compositeTargetBuffWithAftermath",
  "creatureTypeProtection",
  "conditionImmunityAndTurnStartTemporaryHitPoints",
];
export type GlyphStoredSingleCreatureActiveEffectProcedure =
  (typeof GLYPH_STORED_SINGLE_CREATURE_ACTIVE_EFFECT_PROCEDURES)[number];
export declare const GLYPH_STORED_SELF_TRANSFORMATION_PROCEDURES: readonly [
  "selfTransformationMode",
];
export type GlyphStoredSelfTransformationProcedure =
  (typeof GLYPH_STORED_SELF_TRANSFORMATION_PROCEDURES)[number];
declare const GLYPH_STORED_SPELL_PROCEDURES: readonly [
  "spellAttackDamage",
  "chainedSpellAttackDamage",
  "saveGatedDamage",
  "attackBurstSaveDamage",
  "saveGatedCondition",
  "persistentAreaSaveCondition",
  "spatialMeleeSpellAttackProxy",
  "persistentAreaTrait",
  "magicalDarknessPointOrigin",
  "persistentAreaSaveDamage",
  "areaMovementDistanceDamage",
  "persistentAreaSaveConditionEscape",
  "directionalPersistentArea",
  "saveGatedAreaControl",
  "scalarBuff",
  "rollModifier",
  "creatureSizeIncrease",
  "creatureSizeDecrease",
  "controlledVerticalSuspension",
  "directCondition",
  "compositeTargetBuffWithAftermath",
  "creatureTypeProtection",
  "conditionImmunityAndTurnStartTemporaryHitPoints",
  "selfTransformationMode",
];
type GlyphStoredSpellProcedure = (typeof GLYPH_STORED_SPELL_PROCEDURES)[number];
type PreparedSpellSlotExecution<Execution> =
  Execution extends SpellProcedureExecution
    ? Execution extends {
        readonly access: infer Access;
        readonly resource: infer Resource;
      }
      ? Extract<Access, LeveledSpellAccess> extends never
        ? never
        : Extract<Resource, SpellSlotInvocationResource> extends never
          ? never
          : Omit<Execution, "access" | "resource"> & {
              readonly access: Extract<Access, LeveledSpellAccess>;
              readonly resource: Extract<Resource, SpellSlotInvocationResource>;
            }
      : never
    : never;
/** A spell execution admitted for storage in a glyph Spell Effect. */
type GlyphStoredSpellProcedureExecutionFacts = Extract<
  PreparedSpellSlotExecution<SpellProcedureExecution>,
  {
    readonly procedure: GlyphStoredSpellProcedure;
    readonly spellRuleFacts: SpellRuleExecutionFacts;
  }
>;
export type GlyphStoredSpellProcedureExecution =
  GlyphStoredSpellProcedureExecutionFacts &
    Brand.Brand<"GlyphStoredSpellProcedureExecution">;
type GlyphStoredProcedureFor<
  Procedure extends GlyphStoredSpellProcedureExecution["procedure"],
> = Extract<
  GlyphStoredSpellProcedureExecution,
  {
    readonly procedure: Procedure;
  }
>;
type GlyphStoredProcedureWithConcentration<Execution> = Execution & {
  readonly spellRuleFacts: {
    readonly duration: {
      readonly kind: "concentration";
    };
  };
};
type GlyphStoredProcedureWithoutConcentration<Execution> = Execution & {
  readonly spellRuleFacts: {
    readonly duration: Exclude<
      SpellRuleExecutionFacts["duration"],
      {
        readonly kind: "concentration";
      }
    >;
  };
};
type SpellProcedureTargeting = SpellProcedureExecution extends infer Execution
  ? Execution extends {
      readonly targeting: infer Targeting;
    }
    ? Targeting
    : never
  : never;
type GlyphStoredSingleCreatureTargeting =
  | Extract<
      SpellProcedureTargeting,
      {
        readonly kind: "singleCombatant" | "singleCreatureOrObject";
      }
    >
  | (Extract<
      SpellProcedureTargeting,
      {
        readonly kind: "targetList";
      }
    > & {
      readonly minTargets: 1;
      readonly maxTargets: 1;
    });
declare const GLYPH_STORED_AREA_TARGETING_KINDS: readonly [
  "pointOriginSphere",
  "pointOriginSphereDiameter",
  "pointOriginCylinder",
  "pointOriginCubeExcludingCaster",
  "pointOriginCube",
  "pointOriginGroundSquare",
  "selfOriginCube",
  "selfOriginCone",
  "selfOriginLine",
  "selfOriginEmanation",
  "primaryTargetOriginEmanation",
];
type GlyphStoredAreaTargetingKind =
  (typeof GLYPH_STORED_AREA_TARGETING_KINDS)[number];
type GlyphStoredAreaTargeting = Extract<
  SpellProcedureTargeting,
  {
    readonly kind: GlyphStoredAreaTargetingKind;
  }
>;
type GlyphStoredProcedureWithTargeting<Execution, Targeting> = Execution & {
  readonly targeting: Targeting;
};
type GlyphStoredConcentrationSingleCreatureProcedure<
  Procedure extends GlyphStoredSpellProcedureExecution["procedure"],
> = GlyphStoredProcedureWithTargeting<
  GlyphStoredProcedureWithConcentration<GlyphStoredProcedureFor<Procedure>>,
  GlyphStoredSingleCreatureTargeting
>;
type GlyphStoredConcentrationAreaProcedure<
  Procedure extends GlyphStoredSpellProcedureExecution["procedure"],
> = GlyphStoredProcedureWithTargeting<
  GlyphStoredProcedureWithConcentration<GlyphStoredProcedureFor<Procedure>>,
  GlyphStoredAreaTargeting
>;
type GlyphStoredNonConcentrationAreaProcedure<
  Procedure extends GlyphStoredSpellProcedureExecution["procedure"],
> = GlyphStoredProcedureWithTargeting<
  GlyphStoredProcedureWithoutConcentration<GlyphStoredProcedureFor<Procedure>>,
  GlyphStoredAreaTargeting
>;
type GlyphStoredNonConcentrationSingleCreatureSaveDamageProcedure =
  GlyphStoredProcedureWithTargeting<
    GlyphStoredProcedureWithoutConcentration<
      GlyphStoredProcedureFor<"saveGatedDamage">
    >,
    GlyphStoredSingleCreatureTargeting
  >;
type GlyphStoredNonConcentrationAreaSaveDamageProcedure =
  GlyphStoredProcedureWithTargeting<
    GlyphStoredProcedureWithoutConcentration<
      GlyphStoredProcedureFor<"saveGatedDamage">
    >,
    GlyphStoredAreaTargeting
  >;
type GlyphStoredOrdinaryProcedure = GlyphStoredProcedureFor<
  "spellAttackDamage" | "chainedSpellAttackDamage" | "attackBurstSaveDamage"
>;
type GlyphStoredOrdinaryTriggeringCreatureProcedure =
  | GlyphStoredNonConcentrationSingleCreatureSaveDamageProcedure
  | GlyphStoredProcedureWithConcentration<
      GlyphStoredProcedureFor<"spatialMeleeSpellAttackProxy">
    >
  | GlyphStoredProcedureWithoutConcentration<GlyphStoredOrdinaryProcedure>;
export type GlyphStoredSpellRelease =
  | {
      readonly kind: "spellGlyph";
      readonly executionKind: "areaOngoing";
      readonly storedProcedure: GlyphStoredConcentrationAreaProcedure<GlyphStoredAreaOngoingProcedure>;
    }
  | {
      readonly kind: "spellGlyph";
      readonly executionKind: "areaControl";
      readonly storedProcedure: GlyphStoredConcentrationAreaProcedure<GlyphStoredAreaControlProcedure>;
    }
  | {
      readonly kind: "spellGlyph";
      readonly executionKind: "persistentAreaSaveCondition";
      readonly storedProcedure: GlyphStoredNonConcentrationAreaProcedure<"persistentAreaSaveCondition">;
    }
  | {
      readonly kind: "spellGlyph";
      readonly executionKind: "saveGatedCondition";
      readonly storedProcedure: GlyphStoredConcentrationSingleCreatureProcedure<"saveGatedCondition">;
    }
  | {
      readonly kind: "spellGlyph";
      readonly executionKind: "fullDurationSaveGatedDamage";
      readonly storedProcedure: GlyphStoredConcentrationSingleCreatureProcedure<"saveGatedDamage">;
    }
  | {
      readonly kind: "spellGlyph";
      readonly executionKind: "ordinaryArea";
      readonly storedProcedure: GlyphStoredNonConcentrationAreaSaveDamageProcedure;
    }
  | {
      readonly kind: "spellGlyph";
      readonly executionKind: "ordinaryTriggeringCreature";
      readonly storedProcedure: GlyphStoredOrdinaryTriggeringCreatureProcedure;
    }
  | {
      readonly kind: "spellGlyph";
      readonly executionKind: "singleCreatureActiveEffect";
      readonly storedProcedure: GlyphStoredConcentrationSingleCreatureProcedure<GlyphStoredSingleCreatureActiveEffectProcedure>;
    }
  | {
      readonly kind: "spellGlyph";
      readonly executionKind: "selfTransformation";
      readonly storedProcedure: GlyphStoredProcedureWithConcentration<
        GlyphStoredProcedureFor<GlyphStoredSelfTransformationProcedure>
      >;
    };
export declare function glyphStoredSpellProcedureExecution(
  execution: SpellProcedureExecution,
): GlyphStoredSpellProcedureExecution | null;
export declare function glyphStoredSpellRelease(
  execution: SpellProcedureExecution,
): GlyphStoredSpellRelease | null;
export {};
