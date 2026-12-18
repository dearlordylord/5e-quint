import type { OriginAttachedPersistentAreaDamage } from "../procedure-execution/spell-procedure-execution.ts";
import { type DirectTargetCover } from "@dnd/shared-algebras/cover-algebra";
import { type AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import { type Condition, type ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { Ability, DamageType, DiceExpr } from "@dnd/surface/surface/types";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import {
  applyAvailableSpellDamageReduction,
  type SpellDamageReductionConsumption,
} from "./damage-helpers.ts";
import {
  applyBattleHitPointDamage,
  type SaveGatedConditionDamageRepeatSaveContext,
} from "./damage-apply.ts";
import { type SpellSaveTargetSelection } from "./saving-throw-cover.ts";
import {
  type BattleAttackDamageDisposition,
  type BattleCreatureState,
  type BattleDamageRelationshipDecisions,
  type BattleD20RollModifierSkillFilter,
  type BattleFill,
  type BattleHoleId,
  type BattleSpellTargetListRelationshipFact,
  type BattleSavingThrowRollModeProjection,
  type BattleSpellAttackRollHole,
  type BattleSpellAbilityChoiceHole,
  type BattleSpellDamageRollHole,
  type BattleAllocatedSpellDamageRollHole,
  type BattleDamageTypeChoiceHole,
  type BattleExecutableSpellInvocation,
  type BattleSpellConditionChoiceHole,
  type BattleSpellHealingRollHole,
  type BattleSpellSavingThrowOutcomeHole,
  type BattleSpellSkillChoiceHole,
  type BattleSpellTargetAbilityChoicesHole,
  type BattleTemporaryAbilityCheckRollModeActiveEffectCountHole,
  type BattleSpellTargetAllocation,
  type BattleSpellTargetListHole,
  type BattleState,
  type BattleTargetChoiceHole,
  type BattleTargetSpatialFact,
  type SaveDamageResult,
  type ResolvedSpellAttackDamagePayload,
  type SpellTargetDamageRider,
  type SpellTargeting,
  type SpellFailedSaveConditionChoiceEffect,
  type SupportedDamageSpellInvocation,
} from "../battle-state-execution.ts";
import type { SpellRuleExecutionFacts } from "../procedure-execution/spell-rule-facts.ts";
import { type UnitFeatureProcedureExecution } from "../character-execution-queries.ts";
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";
type RuntimeSpellProcedure = RuntimeSpellProcedureExecution;
type RuntimeDamageSpellProcedureOf<Procedure> = Procedure extends {
  readonly procedure: SupportedDamageSpellInvocation["procedure"];
}
  ? Procedure
  : never;
type RuntimeDamageSpellProcedureBase =
  RuntimeDamageSpellProcedureOf<RuntimeSpellProcedure>;
type ResolvedRuntimeSpellAttackDamageProcedure<Procedure> = Procedure extends {
  readonly procedure: "spellAttackDamage";
}
  ? Procedure & {
      readonly damage: ResolvedSpellAttackDamagePayload;
    }
  : never;
export type RuntimeDamageSpellProcedure =
  | Exclude<
      RuntimeDamageSpellProcedureBase,
      {
        readonly procedure: "spellAttackDamage";
      }
    >
  | ResolvedRuntimeSpellAttackDamageProcedure<RuntimeDamageSpellProcedureBase>;
type RuntimeExecutableDamageSpellProcedureOf<Procedure> =
  Procedure extends RuntimeDamageSpellProcedure
    ? Procedure & {
        readonly sourceProcedureRef: BattleProcedureExecutionRef;
      }
    : never;
export type RuntimeExecutableDamageSpellProcedure =
  RuntimeExecutableDamageSpellProcedureOf<RuntimeDamageSpellProcedure>;
type SelectedSpellAttackDamageProcedure<
  Invocation extends BattleExecutableSpellInvocation,
> = Invocation extends {
  readonly procedure: "spellAttackDamage";
}
  ? Invocation & {
      readonly damage: ResolvedSpellAttackDamagePayload;
    }
  : Invocation;
export type SelectedSpellAttackDamageProcedureResult<
  Invocation extends BattleExecutableSpellInvocation,
> =
  | {
      readonly tag: "ok";
      readonly invocation: SelectedSpellAttackDamageProcedure<Invocation>;
    }
  | {
      readonly tag: "needsHoles";
      readonly hole: BattleDamageTypeChoiceHole;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export declare function selectedSpellAttackDamageProcedure<
  Invocation extends BattleExecutableSpellInvocation,
>(
  invocation: Invocation,
  damageTypeChoice:
    | Extract<
        BattleFill,
        {
          readonly kind: "damageTypeChoice";
        }
      >
    | undefined,
): SelectedSpellAttackDamageProcedureResult<Invocation>;
type CarefulSpellProcedureFacts = {
  readonly procedure: RuntimeSpellProcedure["procedure"];
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly spellRuleFacts: Pick<SpellRuleExecutionFacts, "castingSource">;
};
type SpellObjectDamageInvocation =
  | Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "heldLightHurl" | "spellAttackSequence";
      }
    >
  | Extract<
      RuntimeDamageSpellProcedure,
      {
        readonly procedure: "saveGatedDamage" | "spellAttackDamage";
      }
    >;
export declare function spellAttackRollHole(
  state: BattleState,
  attackerId: CombatantId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure:
          | "attackBurstSaveDamage"
          | "heldLightHurl"
          | "spellCreatedHeldObjectAttack"
          | "spatialMeleeSpellAttackProxy"
          | "spellAttackDamage";
      }
    >
  >,
  rollMode?: AttackRollMode,
): BattleSpellAttackRollHole;
export declare function spellAttackSequencePartAttackRollHole(
  state: BattleState,
  attackerId: CombatantId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "spellAttackSequence";
      }
    >
  >,
  partIndex: number,
  rollMode?: AttackRollMode,
): BattleSpellAttackRollHole;
export declare function spellAttackSequencePartAttackRollHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "spellAttackSequence";
    }
  >,
  partIndex: number,
): BattleHoleId;
export declare function spellObjectAttackRollHole(
  state: BattleState,
  attackerId: CombatantId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "heldLightHurl" | "spellAttackDamage";
      }
    >
  >,
  rollMode?: AttackRollMode,
): BattleSpellAttackRollHole;
declare const SPELL_DAMAGE_TYPE_CHOICE_PROCEDURES: readonly [
  "chosenDamageResistance",
  "damageReduction",
  "grantedAreaSaveDamageAction",
  "selfTransformationMode",
  "spellAttackDamage",
  "spellHostedWeaponAttack",
];
export type SpellDamageTypeChoiceProcedure =
  | Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: (typeof SPELL_DAMAGE_TYPE_CHOICE_PROCEDURES)[number];
      }
    >
  | (Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "persistentAreaSaveDamage";
        readonly lifecycle: {
          readonly kind: "originAttached";
        };
      }
    > & {
      readonly damage: Extract<
        OriginAttachedPersistentAreaDamage,
        {
          readonly kind: "castingChoice";
        }
      >;
    });
/** Whether the spell's caster picks a damage type at casting. */
export declare function offersSpellDamageTypeChoice(
  invocation: RuntimeSpellProcedure,
): invocation is SpellDamageTypeChoiceProcedure;
export declare function spellDamageTypeChoiceHole(
  invocation: BattleExecutableSpellInvocation<
    | SpellDamageTypeChoiceProcedure
    | Extract<
        RuntimeSpellProcedure,
        {
          readonly procedure: "chainedSpellAttackDamage";
        }
      >
  >,
): BattleDamageTypeChoiceHole;
export type SaveGatedConditionChoiceInvocation = Extract<
  RuntimeSpellProcedure,
  {
    readonly procedure: "saveGatedCondition";
  }
> & {
  readonly effect: SpellFailedSaveConditionChoiceEffect;
};
export type SpellConditionChoiceInvocation =
  | SaveGatedConditionChoiceInvocation
  | Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "directConditionRemoval";
      }
    >;
export declare function saveGatedConditionHasConditionChoice(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "saveGatedCondition";
    }
  >,
): invocation is SaveGatedConditionChoiceInvocation;
export declare function spellInvocationHasConditionChoice(
  invocation: RuntimeSpellProcedure,
): invocation is SpellConditionChoiceInvocation;
export declare function spellConditionChoices(
  invocation: SpellConditionChoiceInvocation,
): readonly [Condition, ...Condition[]];
export declare function spellConditionChoiceHole(
  invocation: BattleExecutableSpellInvocation<SpellConditionChoiceInvocation>,
): BattleSpellConditionChoiceHole;
export declare function spellConditionChoiceHoleId(
  invocation: SpellConditionChoiceInvocation,
): BattleHoleId;
export declare function chainedSpellTargetHole(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "chainedSpellAttackDamage";
      }
    >
  >;
  readonly stepIndex: number;
  readonly targeted: readonly CombatantId[];
}): BattleTargetChoiceHole;
export declare function chainedSpellAttackRollHole(
  state: BattleState,
  attackerId: CombatantId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "chainedSpellAttackDamage";
      }
    >
  >,
  stepIndex: number,
  rollMode?: AttackRollMode,
): BattleSpellAttackRollHole;
export declare function chainedSpellDamageRollHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "chainedSpellAttackDamage";
      }
    >
  >,
  damageType: DamageType,
  step: {
    readonly stepIndex: number;
    readonly critical: boolean;
  },
): BattleSpellDamageRollHole;
export declare function chainedSpellTargetHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "chainedSpellAttackDamage";
    }
  >,
  stepIndex: number,
): BattleHoleId;
export declare function chainedSpellAttackRollHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "chainedSpellAttackDamage";
    }
  >,
  stepIndex: number,
): BattleHoleId;
export declare function chainedSpellDamageRollHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "chainedSpellAttackDamage";
    }
  >,
  stepIndex: number,
  critical: boolean,
): BattleHoleId;
export declare function chainedSpellTargetProtocolId(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "chainedSpellAttackDamage";
    }
  >,
  stepIndex: number,
): string;
export declare function chainedSpellAttackRollProtocolId(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "chainedSpellAttackDamage";
    }
  >,
  stepIndex: number,
): string;
export declare function chainedSpellDamageRollProtocolId(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "chainedSpellAttackDamage";
    }
  >,
  stepIndex: number,
  critical: boolean,
): string;
export declare function chainedSpellDamageExpression(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "chainedSpellAttackDamage";
    }
  >,
  damageType: DamageType,
  critical: boolean,
): string;
export declare function chainedSpellLeapTargetAdmission(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "chainedSpellAttackDamage";
      }
    >
  >,
  previousTargetId: CombatantId | undefined,
  targetId: CombatantId,
  facts: readonly BattleTargetSpatialFact[],
): {
  readonly cover: DirectTargetCover;
} | null;
export declare function chainedSpellLeapTargetIsLegal(
  ...args: Parameters<typeof chainedSpellLeapTargetAdmission>
): boolean;
/** The invocation of a chained Spell Attack whose orb leaps between targets. */
export type ChainedSpellLeapInvocation = BattleExecutableSpellInvocation<
  Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "chainedSpellAttackDamage";
    }
  >
>;
export declare function spellDamageTypes(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure:
        | "heldLightHurl"
        | "spellCreatedHeldObjectAttack"
        | "spellAttackSequence"
        | "spatialMeleeSpellAttackProxy"
        | "spellAttackDamage";
    }
  >,
): readonly DamageType[];
export declare function spellDamageHole(
  invocation: RuntimeExecutableDamageSpellProcedure,
  critical?: boolean,
  spellTargetDamageRiders?: readonly SpellTargetDamageRider[],
): BattleSpellDamageRollHole;
export declare function spellAttackSequencePartDamageHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "spellAttackSequence";
      }
    >
  >,
  partIndex: number,
  critical?: boolean,
  spellTargetDamageRiders?: readonly SpellTargetDamageRider[],
): BattleSpellDamageRollHole;
export declare function spellAttackSequencePartDamageHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "spellAttackSequence";
    }
  >,
  partIndex: number,
  critical: boolean,
): BattleHoleId;
export declare function spellBurstDamageHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "attackBurstSaveDamage";
      }
    >
  >,
): BattleSpellDamageRollHole;
export declare function spellHealingRollHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "directHitPointRestoration";
      }
    >
  >,
): BattleSpellHealingRollHole;
export declare function spellScalarBuffRollHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "scalarBuff";
      }
    >
  >,
): BattleSpellHealingRollHole;
export declare function spellRollModifierSkillChoiceHoleId(
  invocation: RuntimeSpellProcedure,
): BattleHoleId;
export declare function spellRollModifierSkillChoiceHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "rollModifier";
      }
    >
  >,
  skillFilter: Extract<
    BattleD20RollModifierSkillFilter,
    {
      readonly kind: "choice";
    }
  >,
): BattleSpellSkillChoiceHole;
export declare function spellRollModifierAbilityChoiceHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "rollModifier";
    }
  >,
): BattleHoleId;
export declare function spellRollModifierAbilityChoiceHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "rollModifier";
      }
    >
  >,
): BattleSpellAbilityChoiceHole;
export declare function rollModifierUsesTargetAbilityChoices(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "rollModifier";
    }
  >,
): boolean;
export declare function spellRollModifierTargetAbilityChoicesHoleId(
  invocation: RuntimeSpellProcedure,
): BattleHoleId;
export declare function spellRollModifierTargetAbilityChoicesHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "rollModifier";
      }
    >
  >,
): BattleSpellTargetAbilityChoicesHole;
export declare function spellAbilityChoiceHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    | {
        readonly procedure: "markedDamageRider";
        readonly action: "cast";
      }
    | {
        readonly procedure: "saveGatedDamage";
      }
  >,
): BattleHoleId;
export declare function spellAbilityChoiceHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      | {
          readonly procedure: "markedDamageRider";
          readonly action: "cast";
        }
      | {
          readonly procedure: "saveGatedDamage";
        }
    >
  >,
): BattleSpellAbilityChoiceHole;
export declare function temporaryAbilityCheckRollModeActiveEffectCountHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "temporaryAbilityCheckRollMode";
      }
    >
  >,
): BattleTemporaryAbilityCheckRollModeActiveEffectCountHole;
export declare function spellSavingThrowOutcomeHoleId(
  invocation: RuntimeSpellProcedure,
): BattleHoleId;
/**
 * The save-affecting Metamagic its caster selected for one cast: Careful
 * Spell's protected targets (none without Careful Spell) and Heightened
 * Spell's target. A cast can use both when it may use two Metamagic options.
 */
export type SaveMetamagicSelections = {
  readonly carefulSpellProtectedTargetIds:
    | readonly []
    | ReadonlyNonEmptyArray<CombatantId>;
  readonly heightenedSpellTargetId: CombatantId | undefined;
};
/** A cast with no save-affecting Metamagic, or a save no Metamagic reaches. */
export declare const NO_SAVE_METAMAGIC_SELECTIONS: SaveMetamagicSelections;
export declare function spellSavingThrowOutcomeHole(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure:
          | "attackBurstSaveDamage"
          | "abilityD20TestRollModeSaveGate"
          | "afterHitSaveGatedCondition"
          | "rollModifier"
          | "creatureSizeIncrease"
          | "creatureSizeDecrease"
          | "controlledVerticalSuspension"
          | "saveGatedDamage"
          | "saveGatedCondition"
          | "saveGatedConditionImmunity"
          | "saveGatedAttackRollAdvantage"
          | "spellCastInterruptionReaction"
          | "stagedSaveCondition"
          | "saveGatedConditionWithRepeat"
          | "saveGatedAreaControl"
          | "saveGatedTurnConstraintBundle"
          | "compelledNextTurnBehavior"
          | "persistentAreaSaveCondition"
          | "directionalPersistentArea";
      }
    >
  >,
  context: {
    /** The cast's save-affecting Metamagic, which every route states. */
    readonly metamagicSelections: SaveMetamagicSelections;
    readonly relationshipFacts?: readonly BattleSpellTargetListRelationshipFact[];
    /**
     * Complete target evidence for canonical admission, including disposition.
     * Omit it where the save's effect doesn't originate at the caster.
     */
    readonly targetSelection?: SpellSaveTargetSelection | undefined;
    /** Advantage or Disadvantage that only this spell's procedure gives. */
    readonly procedureRollModes?: readonly BattleSavingThrowRollModeProjection[];
  },
): BattleSpellSavingThrowOutcomeHole;
export declare function carefulSpellProtectedTargetsHoleId(invocation: {
  readonly procedure: RuntimeSpellProcedure["procedure"];
}): BattleHoleId;
export declare function carefulSpellProtectedTargetsHole(
  state: BattleState,
  actorId: CombatantId,
  invocation: CarefulSpellProcedureFacts,
): BattleSpellTargetListHole;
export declare function heightenedSpellTargetChoiceHoleId(
  sourceProcedureRef: BattleProcedureExecutionRef,
): BattleHoleId;
export declare function isHeightenedSpellTargetChoiceHoleId(
  candidate: BattleHoleId,
): boolean;
export declare function heightenedSpellTargetChoiceHole(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<RuntimeSpellProcedure>,
): BattleTargetChoiceHole;
export declare function spellSavingThrowAbility(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure:
        | "attackBurstSaveDamage"
        | "abilityD20TestRollModeSaveGate"
        | "afterHitSaveGatedCondition"
        | "rollModifier"
        | "saveGatedDamage"
        | "creatureSizeIncrease"
        | "creatureSizeDecrease"
        | "controlledVerticalSuspension"
        | "saveGatedCondition"
        | "saveGatedConditionImmunity"
        | "saveGatedAttackRollAdvantage"
        | "spellCastInterruptionReaction"
        | "stagedSaveCondition"
        | "saveGatedConditionWithRepeat"
        | "saveGatedAreaControl"
        | "compelledNextTurnBehavior"
        | "persistentAreaSaveCondition"
        | "directionalPersistentArea"
        | "saveGatedTurnConstraintBundle";
    }
  >,
): Ability;
export declare function spellSavingThrowTargeting(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure:
        | "attackBurstSaveDamage"
        | "abilityD20TestRollModeSaveGate"
        | "afterHitSaveGatedCondition"
        | "saveGatedDamage"
        | "creatureSizeIncrease"
        | "creatureSizeDecrease"
        | "controlledVerticalSuspension"
        | "saveGatedCondition"
        | "saveGatedConditionImmunity"
        | "saveGatedAttackRollAdvantage"
        | "spellCastInterruptionReaction"
        | "stagedSaveCondition"
        | "saveGatedConditionWithRepeat"
        | "saveGatedAreaControl"
        | "compelledNextTurnBehavior"
        | "persistentAreaSaveCondition"
        | "directionalPersistentArea"
        | "saveGatedTurnConstraintBundle";
    }
  >,
): SpellTargeting;
export declare function spellAreaTargetingLabel(
  targeting: Exclude<
    SpellTargeting,
    {
      readonly kind: "singleCombatant" | "singleCreatureOrObject";
    }
  >,
): string;
export declare function validateSpellDamageFill(
  fill: Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >,
  invocation: RuntimeDamageSpellProcedure,
  critical: boolean,
  spellTargetDamageRiders?: readonly SpellTargetDamageRider[],
): string | null;
export declare function validateSpellAttackSequencePartDamageFill(
  fill: Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >,
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "spellAttackSequence";
    }
  >,
  partIndex: number,
  critical: boolean,
  spellTargetDamageRiders?: readonly SpellTargetDamageRider[],
): string | null;
export declare function validateSpellHealingFill(
  fill: Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >,
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "directHitPointRestoration";
    }
  >,
): string | null;
export declare function validateScalarBuffTemporaryHitPointsFill(
  fill: Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >,
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "scalarBuff";
    }
  >,
): string | null;
export declare function validateSpellBurstDamageFill(
  fill: Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >,
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "attackBurstSaveDamage";
    }
  >,
): string | null;
export declare const ALLOCATED_SPELL_DAMAGE_CHOICE_REJECTION_PRIORITY: readonly [
  {
    readonly field: "attackDamageDieFloorChoice";
    readonly message: "Attack damage die floor choices are not available for this damage-roll owner.";
  },
  {
    readonly field: "attackDamageAbilityModifierChoice";
    readonly message: "Attack damage ability modifier choices are not available for this damage-roll owner.";
  },
  {
    readonly field: "spellDamageReroll";
    readonly message: "Empowered Spell damage rerolls are not available for this damage-roll owner.";
  },
];
export declare function validatePreparedSlotSpellDamageGroups(
  fill: Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >,
  request: BattleAllocatedSpellDamageRollHole["allocatedDamageDice"],
): string | null;
export declare function allocatedSpellDamageDice(
  allocations: readonly BattleSpellTargetAllocation[],
  damage: Pick<DiceExpr, "dieSize">,
): BattleAllocatedSpellDamageRollHole["allocatedDamageDice"];
type ResolvedSpellDamageContext = {
  readonly concentrationSavingThrow?:
    | Extract<
        BattleFill,
        {
          readonly kind: "concentrationSavingThrow";
        }
      >
    | undefined;
  readonly linkedDefenseResistanceDamageShareConcentrationSavingThrows?:
    | readonly Extract<
        BattleFill,
        {
          readonly kind: "concentrationSavingThrow";
        }
      >[]
    | undefined;
  readonly saveGatedConditionDamageRepeatSave: SaveGatedConditionDamageRepeatSaveContext;
  readonly damageDisposition?: BattleAttackDamageDisposition | undefined;
  readonly damageSourceId?: CombatantId | undefined;
  readonly spatialFacts: readonly BattleTargetSpatialFact[];
  readonly relationshipDecisions?: BattleDamageRelationshipDecisions;
};
type SpellDamageContext = ResolvedSpellDamageContext & {
  readonly saveDamageResult?: SaveDamageResult | undefined;
  readonly spellTargetDamageRiders?:
    | readonly SpellTargetDamageRider[]
    | undefined;
  readonly spellDamageReductionRoll?:
    | Extract<
        BattleFill,
        {
          readonly kind: "rolledDice";
        }
      >
    | undefined;
  readonly spellDamageReductionRollHoleForReduction?:
    | Parameters<typeof applyAvailableSpellDamageReduction>[3]
    | undefined;
  readonly sourceDamageRollPenaltyRoll?:
    | Extract<
        BattleFill,
        {
          readonly kind: "rolledDice";
        }
      >
    | undefined;
  readonly sourcePenaltyDamageByType?:
    | ReadonlyMap<DamageType, number>
    | undefined;
};
type ResolvedSpellDamage = {
  readonly targetId: BattleCreatureState["combatantId"];
  readonly damageAmount: number;
  readonly spellDamageReductionConsumption: SpellDamageReductionConsumption;
};
export declare function applyResolvedSpellDamage(
  state: BattleState,
  resolved: ResolvedSpellDamage,
  critical: boolean,
  context: ResolvedSpellDamageContext,
): BattleState;
export declare function resolvedSpellDamageApplication(
  state: BattleState,
  resolved: ResolvedSpellDamage,
  critical: boolean,
  context: ResolvedSpellDamageContext,
): Parameters<typeof applyBattleHitPointDamage>[0];
export declare function applyLinkedSpellSelfHealing(
  state: BattleState,
  healing: {
    readonly casterId: CombatantId;
    readonly dealtDamage: number;
  },
): BattleState;
export declare function applySpellDamage(
  state: BattleState,
  targetId: CombatantId,
  invocation: RuntimeDamageSpellProcedure,
  damageRoll: Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >,
  critical: boolean,
  context: SpellDamageContext,
): BattleState;
export declare function spellDamageApplication(
  state: BattleState,
  targetId: CombatantId,
  invocation: RuntimeDamageSpellProcedure,
  damageRoll: Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >,
  critical: boolean,
  context: SpellDamageContext,
): Parameters<typeof applyBattleHitPointDamage>[0] | undefined;
type PreparedSlotSpellDamageContext = ResolvedSpellDamageContext;
export declare function applyPreparedSlotSpellDamage(
  state: BattleState,
  targetId: CombatantId,
  damageAmount: number,
  context: PreparedSlotSpellDamageContext,
): BattleState;
export declare function spellDamageByTypeForTarget(
  _target: BattleCreatureState,
  invocation: RuntimeDamageSpellProcedure,
  damageRoll: Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >,
  saveDamageResult?: SaveDamageResult,
  spellTargetDamageRiders?: readonly SpellTargetDamageRider[],
  critical?: boolean,
): ReadonlyMap<DamageType, number>;
export declare function spellBurstDamageByTypeForTarget(
  _target: BattleCreatureState,
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "attackBurstSaveDamage";
    }
  >,
  damageRoll: Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >,
  saveDamageResult: SaveDamageResult,
): ReadonlyMap<DamageType, number>;
export declare function damageAmountByTypeAfterSaveDamageResult(
  damageByType: ReadonlyMap<DamageType, number>,
  saveDamageResult: SaveDamageResult,
): ReadonlyMap<DamageType, number>;
export declare function spellObjectDamageByType(
  invocation: SpellObjectDamageInvocation,
  damageRoll: Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >,
): ReadonlyMap<DamageType, number>;
export declare function spellObjectRolledDamage(
  invocation: SpellObjectDamageInvocation,
  damageRoll: Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >,
): number;
export declare function repeatedDamageAllocationNegatedForTarget(
  target: BattleCreatureState,
): boolean;
export declare function saveGateDamageResultForOutcome(
  state: BattleState,
  targetId: CombatantId,
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "saveGatedDamage";
    }
  >,
  savingThrowSucceeded: boolean,
  carefulSpellProtectedTargetIds?: readonly CombatantId[],
): SaveDamageResult;
export declare function saveDamageReplacementForInvocation(
  state: BattleState,
  target: BattleCreatureState | undefined,
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "saveGatedDamage";
    }
  >,
): Extract<
  UnitFeatureProcedureExecution,
  {
    readonly kind: "saveDamageReplacement";
  }
> | null;
export declare function applySaveDamageResult(
  amount: number,
  saveDamageResult: SaveDamageResult,
): number;
export {};
