import type { ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { SpellDamageCastingFacts } from "../procedure-execution/spell-invocation-casting-facts.ts";
import {
  type AbilityModifier,
  type AttackBonus,
  type MovementFeet,
} from "@dnd/shared/types";
import { type Attachment, type DamageType } from "@dnd/surface/surface/types";
import type { BattleSpellAdmissionSource } from "../battle-state-execution.ts";
import type { SpellDefinitionRuleFacts } from "../procedure-execution/spell-rule-facts.ts";
import { type SpellProcedureMechanicsEvidence } from "./spell-procedure-profiles/spell-mechanics-admission.ts";
import { type SpellMechanicsBranchPath } from "@dnd/surface/surface/spell-mechanics-path";
import {
  type SpellActivationPhase,
  type SpellAttackDamageTargeting,
  type SpellAttackHitEffect,
  type SpellAttackKind,
  type SpellObjectHitEffect,
  type SpellPostDamageRider,
  type SpellTargeting,
  type SupportedSpellInvocation,
} from "../battle-state-execution.ts";
import { singleTargetSpellRangeFeet } from "./spells-execution-facts.ts";
export type SpellAttackDamageInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "spellAttackDamage";
  }
>;
export type SpellAttackSequenceInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "spellAttackSequence";
  }
>;
export type AttackBurstSaveDamageInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "attackBurstSaveDamage";
  }
>;
type SpellMechanicsSource = Pick<BattleSpellAdmissionSource, "mechanics">;
type SpellAttackDamageEffect = Extract<
  SpellAttackHitEffect,
  {
    readonly kind: "damage";
  }
>;
export type SpellAttackDamageMechanicsDamageType =
  | {
      readonly kind: "fixed";
      readonly damageType: DamageType;
    }
  | {
      readonly kind: "choice";
      readonly damageTypes: readonly [DamageType, ...DamageType[]];
      readonly maxAdditionalDiceSource: "spellcasting_ability_modifier";
    };
/**
 * Mechanics-only facts retained by the spellAttackDamage owner. Dice amounts
 * remain Surface facts because their final expression depends on cast-time
 * slot or character level; no authored record identity or cast context lives
 * in this projection.
 */
export type SpellAttackDamageMechanicsFacts = SpellDefinitionRuleFacts & {
  readonly targeting: SpellAttackDamageTargeting;
  readonly rangeFeet: MovementFeet;
  readonly attackKind: SpellAttackKind;
  readonly missDamage: SpellAttackDamageInvocation["missDamage"];
  readonly damageAmount: SpellAttackDamageEffect["amount"];
  readonly damageType: SpellAttackDamageMechanicsDamageType;
  readonly laterDamage: {
    readonly amount: SpellAttackDamageEffect["amount"];
    readonly damageType: DamageType;
  } | null;
  readonly postDamageRiders: readonly SpellPostDamageRider[];
  readonly objectHitEffect: SpellObjectHitEffect;
  readonly repeatSiphonDurationTicks?: ElapsedTimeTicks;
};
export declare const SPELL_ATTACK_DAMAGE_FAILED_FACTS: readonly [
  "header",
  "range",
  "duration",
  "material",
  "castingTime",
  "activationPhase",
  "phaseCount",
  "attachment",
  "attackKind",
  "hitDamage",
  "missDamage",
  "laterDamage",
  "damageType",
  "objectHitEffect",
  "postDamageRiders",
  "damageAmount",
  "laterDamageAmount",
];
export type SpellAttackDamageFailedFact =
  (typeof SPELL_ATTACK_DAMAGE_FAILED_FACTS)[number];
export type SpellAttackDamageMechanicsIssue = {
  readonly failedFact: SpellAttackDamageFailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
  readonly message: string;
};
export type SpellAttackDamageMechanicsProjection = Omit<
  SpellAttackDamageMechanicsFacts,
  keyof SpellDefinitionRuleFacts
>;
type SpellAttackDamagePhase = Extract<
  SpellActivationPhase,
  {
    readonly kind: "attack_roll";
  }
>;
export type SpellAttackDamageMechanicsInspection =
  | {
      readonly tag: "notRepresented";
    }
  | {
      readonly tag: "supported";
      readonly facts: SpellAttackDamageMechanicsProjection;
      readonly evidence: SpellProcedureMechanicsEvidence;
    }
  | {
      readonly tag: "unsupported";
      readonly issues: readonly [
        SpellAttackDamageMechanicsIssue,
        ...SpellAttackDamageMechanicsIssue[],
      ];
    };
export declare function supportedSpellAttackKind(
  attackKind: string,
): attackKind is SpellAttackKind;
export declare function inspectSpellAttackDamageMechanics(
  source: SpellMechanicsSource,
): SpellAttackDamageMechanicsInspection;
export declare function supportedSpellPostDamageRiders(
  spell: SpellMechanicsSource,
  phase: SpellAttackDamagePhase,
  effects: readonly SpellAttackHitEffect[],
): readonly SpellPostDamageRider[] | null;
export declare function isInvisibleTargetBenefitDenialRiderShape(
  spell: SpellMechanicsSource,
  phase: Extract<
    SpellActivationPhase,
    {
      readonly kind: "attack_roll";
    }
  >,
): boolean;
export declare function isDimLightEmissionRiderShape(
  spell: SpellMechanicsSource,
  phase: Extract<
    SpellActivationPhase,
    {
      readonly kind: "attack_roll";
    }
  >,
): boolean;
export declare function isHitPointRegainPreventionRiderShape(
  spell: SpellMechanicsSource,
  phase: Extract<
    SpellActivationPhase,
    {
      readonly kind: "attack_roll";
    }
  >,
): boolean;
export declare function isPoisonedConditionRiderShape(
  spell: SpellMechanicsSource,
  phase: Extract<
    SpellActivationPhase,
    {
      readonly kind: "attack_roll";
    }
  >,
): boolean;
export declare function isOpportunityAttackPreventionRiderShape(
  spell: SpellMechanicsSource,
  phase: Extract<
    SpellActivationPhase,
    {
      readonly kind: "attack_roll";
    }
  >,
): boolean;
export declare function isNextAttackAdvantageRiderShape(
  spell: SpellMechanicsSource,
  phase: Extract<
    SpellActivationPhase,
    {
      readonly kind: "attack_roll";
    }
  >,
): boolean;
export declare function isBouncingAttackContinuationLimitSetShape(
  limits: readonly {
    readonly kind: string;
  }[],
): boolean;
type SpellAttackDamageInvocationInput = {
  readonly facts: SpellAttackDamageMechanicsFacts;
  readonly spellcastingAbilityModifier: AbilityModifier;
  readonly attackBonus: AttackBonus;
} & SpellDamageCastingFacts<SpellAttackDamageInvocation["spell"]>;
export declare function spellAttackDamageInvocationsFromFacts(
  input: SpellAttackDamageInvocationInput,
): readonly SpellAttackDamageInvocation[];
export declare function spellAttackDamageTargeting(
  attachment: Attachment,
): SpellAttackDamageTargeting | null;
export declare function singleSpellAttackDamageRangeFeet(
  targeting: SpellAttackDamageTargeting | null,
  range: BattleSpellAdmissionSource["mechanics"]["range"],
): ReturnType<typeof singleTargetSpellRangeFeet>;
export declare function primaryTargetOriginEmanationTargeting(
  attachment: Attachment,
): Extract<
  SpellTargeting,
  {
    readonly kind: "primaryTargetOriginEmanation";
  }
> | null;
export {};
