import {
  elapsedTimeTicksFromTimeSpanDuration,
  ElapsedTimeTicksSchema,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import { Result } from "effect";
import type { AttackOutcomeTrigger } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import { AttackOutcomeTriggerExecutionSchema } from "../attack-outcome-codecs.ts";
import { leveledSpellInvocationOptions } from "./profile.ts";
import { spellAdmissionActionCost } from "./profile.ts";

import type {
  BattleSpellExecutionSource,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-after-hit-restraint-turn-start-damage
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.AFTER_HIT_DAMAGE_RIDERS
//
// The afterHitSaveGatedCondition Spell Procedure Profile: a Bonus Action spell
// cast immediately after a qualifying weapon hit, forcing a Saving Throw before
// applying a Concentration condition with start-turn damage and an escape check.
//
// RAW anchors:
//   - .references/srd-5.2.1/spells.md "Ensnaring Strike":
//     Bonus Action immediately after hitting a creature with a weapon; Self;
//     Concentration up to 1 minute; target makes a Strength Saving Throw with
//     Advantage if Large or larger; failed save applies Restrained; Restrained
//     target takes Piercing damage at the start of each turn and can be freed
//     by a Strength (Athletics) check.
//   - SRD 5.2.1 Playing the Game "Saving Throws", "Making an Attack", and
//     "Damage Rolls".
//   - SRD 5.2.1 Rules Glossary "Concentration", "Restrained [Condition]",
//     and "Saving Throw".
//   - UBIQUITOUS_LANGUAGE.md: Rider, Bonus Action, Saving Throw, Restrained,
//     Concentration, Spell Slot, and Spell Invocation.
//
// What lives elsewhere:
//   - Its casting at the hit is a use among the hit's things
//     (attack-hit-effect-spells.ts), and its spends and effect are
//     attack-hit-effect-spell-casts.ts.
//   - The metamagic table entry remains Wave 9 migration work.

import { DamageTypeSchema, DiceExprSchema } from "@dnd/surface/surface/schema";
import type {
  DamageType,
  DiceAmount as SurfaceDiceAmount,
  EffectAtom,
  OngoingEffect,
  OngoingEffectMechanicsOperation,
  SpellMechanics,
} from "@dnd/surface/surface/types";
import { type AvailableBattleAct } from "../../battle-state-execution.ts";
import { castAfterHitSaveGatedCondition } from "./attack-hit-effect-spell-casts.ts";
import type {
  SpellAdmissionContext,
  SpellProcedureDeclaration,
} from "./profile.ts";
import { Schema } from "effect";
import {
  SpellRuleExecutionFactsSchema,
  spellProcedureExecutionSchema,
} from "./profile.ts";
import type {
  SpellMechanicsAdmissionSource,
  SpellProcedureAdmissionIssue,
  SpellProcedureMechanicsEvidence,
  SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import { spellConsumedMaterialEvidencePaths } from "./spell-mechanics-admission.ts";
import { supportedDamageAmountExpr } from "../spells-execution-facts.ts";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellOngoingAttachmentPath,
  spellOngoingInitialPhasePath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import { PositiveInteger } from "@dnd/shared/types";
import {
  AbilitySchema,
  DcSourceSchema,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
} from "../codec-building-blocks.ts";
import { CONDITIONS as ALL_CONDITIONS } from "@dnd/shared/types";
import {
  afterHitAdmissionIssue,
  afterHitAdmissionRejection,
  afterHitMechanicsIssue,
  afterHitOperationTimingIssues,
  afterHitRequiredFactIssues,
  afterHitSingleOperationCountIssues,
  afterHitSingleTargetAttachmentIssue,
  afterHitTriggerFiringOnlyFor,
  WEAPON_ON_A_CREATURE,
  oneMinuteConcentrationAfterHitIssues,
  type AfterHitMechanicsIssue,
} from "./after-hit-mechanics-admission.ts";

type AfterHitSaveGatedConditionInvocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: "afterHitSaveGatedCondition" }
>;
type AfterHitSaveGatedConditionMechanicsFacts =
  SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"] & {
    readonly trigger: AttackOutcomeTrigger;
    readonly ability: "str";
    readonly dc: { readonly kind: "caster_spell_save_dc" };
    readonly condition: "restrained";
    readonly turnStartDamageAmount: SurfaceDiceAmount;
    readonly turnStartDamageType: Extract<DamageType, "piercing">;
  };

export const AFTER_HIT_SAVE_GATED_CONDITION_FAILED_FACTS = [
  "level",
  "range",
  "duration",
  "attachment",
  "initialPhase",
  "saveGate",
  "escape",
  "operationCount",
  "operationTrigger",
  "operationOrder",
  "operationEffect",
] as const;
type AfterHitSaveGatedConditionFailedFact =
  (typeof AFTER_HIT_SAVE_GATED_CONDITION_FAILED_FACTS)[number];

type AfterHitSaveGatedConditionMechanicsIssue =
  AfterHitMechanicsIssue<AfterHitSaveGatedConditionFailedFact>;
type AfterHitSaveGatedConditionAdmissionIssue = SpellProcedureAdmissionIssue<
  "afterHitSaveGatedCondition",
  AfterHitSaveGatedConditionFailedFact
>;

function afterHitSaveGatedConditionMechanicsEvidence(
  mechanics: Extract<SpellMechanics, { readonly family: "ongoing_effect" }>,
  operationOrdinal: PositiveInteger,
): SpellProcedureMechanicsEvidence {
  return {
    consumed: [
      spellMechanicsHeaderPath("level"),
      spellMechanicsHeaderPath("school"),
      spellMechanicsHeaderPath("range"),
      spellMechanicsHeaderPath("components"),
      spellMechanicsHeaderPath("duration"),
      spellMechanicsHeaderPath("castingTime"),
      spellMechanicsHeaderPath("family"),
      spellDurationValuePath(),
      spellOngoingAttachmentPath(),
      spellOngoingInitialPhasePath(),
      spellOngoingOperationPath(operationOrdinal),
      spellOngoingOperationEffectPath(operationOrdinal),
      ...spellConsumedMaterialEvidencePaths(mechanics.components),
    ],
    unowned: [],
  };
}

function admitAfterHitSaveGatedCondition(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  facts: AfterHitSaveGatedConditionMechanicsFacts,
): readonly AfterHitSaveGatedConditionInvocation[] {
  const duration = facts.duration;
  if (duration.kind !== "concentration") return [];
  const ticks = elapsedTimeTicksFromTimeSpanDuration(duration.upTo);
  if (Result.isFailure(ticks)) return [];
  return leveledSpellInvocationOptions(spell, ctx).flatMap(
    (castOption): readonly AfterHitSaveGatedConditionInvocation[] => {
      if (Number(castOption.spellLevel) < facts.level) return [];
      const damageExpr = supportedDamageAmountExpr({
        amount: facts.turnStartDamageAmount,
        spellLevel: facts.level,
        slotLevel: castOption.spellLevel,
      });
      if (damageExpr === null) return [];
      return [
        {
          ...castOption.facts,
          procedure: "afterHitSaveGatedCondition",
          trigger: facts.trigger,

          actionCost: spellAdmissionActionCost(ctx, "bonusAction"),
          ability: facts.ability,
          dc: facts.dc,
          targeting: { kind: "singleCombatant" },
          effect: {
            kind: "fixed",
            condition: facts.condition,
            expiresAt: { kind: "concentration", durationTicks: ticks.success },
            escape: {
              kind: "abilityCheck",
              ability: "str",
              skill: "athletics",
              allowedActor: "targetOrCreatureWithinReach",
              successEnds: "spell",
            },
            turnStartDamage: {
              expr: damageExpr,
              damageType: facts.turnStartDamageType,
            },
            repeatSave: null,
          },
        },
      ];
    },
  );
}

type AfterHitSaveGatedConditionCandidate = {
  readonly mechanics: Extract<
    SpellMechanics,
    { readonly family: "ongoing_effect" }
  >;
  readonly initialPhase: Extract<
    NonNullable<
      Extract<
        SpellMechanics,
        { readonly family: "ongoing_effect" }
      >["initialPhase"]
    >,
    { readonly kind: "save_gate" }
  >;
  readonly operation: OngoingEffectMechanicsOperation & {
    readonly effect: Extract<OngoingEffect, { readonly kind: "damage" }>;
  };
  readonly operationIndex: number;
  readonly trigger: AttackOutcomeTrigger;
};

function isAfterHitDamageOperation(
  operation: OngoingEffectMechanicsOperation | undefined,
): operation is AfterHitSaveGatedConditionCandidate["operation"] {
  return operation?.effect.kind === "damage";
}

function afterHitSaveGatedConditionCandidate(
  source: SpellMechanicsAdmissionSource,
): AfterHitSaveGatedConditionCandidate | undefined {
  if (source.mechanics.family !== "ongoing_effect") return undefined;
  const trigger = afterHitTriggerFiringOnlyFor(
    source.mechanics.castingTime,
    WEAPON_ON_A_CREATURE,
  );
  if (trigger === undefined) return undefined;
  const initialPhase = source.mechanics.initialPhase;
  if (initialPhase?.kind !== "save_gate") return undefined;
  const operationIndex = source.mechanics.operations.findIndex(
    (candidate) => candidate.effect.kind === "damage",
  );
  const operation = source.mechanics.operations[operationIndex];
  if (!isAfterHitDamageOperation(operation)) return undefined;
  return {
    mechanics: source.mechanics,
    initialPhase,
    operation,
    operationIndex,
    trigger,
  };
}

function afterHitEscapeActionSupported(
  effect: EffectAtom | undefined,
): boolean {
  return (
    effect?.kind === "target_effect_escape_action" &&
    effect.actor === "target_or_creature_within_reach" &&
    effect.cost === "action" &&
    effect.method === "strength_athletics_against_spell_save_dc" &&
    effect.outcome === "end_current_spell"
  );
}

function afterHitSaveGateSupported(
  initialPhase: AfterHitSaveGatedConditionCandidate["initialPhase"],
  hasRestrainedEffect: boolean,
): boolean {
  const attachmentIssue = afterHitSingleTargetAttachmentIssue(
    initialPhase.attachment,
    "saveGate",
    spellOngoingInitialPhasePath(),
  );
  return (
    attachmentIssue === undefined &&
    initialPhase.ability === "str" &&
    initialPhase.dc.kind === "caster_spell_save_dc" &&
    hasRestrainedEffect &&
    initialPhase.onSuccess.kind === "end_current_effect"
  );
}

function afterHitPiercingDamageProjection(
  operation: AfterHitSaveGatedConditionCandidate["operation"],
) {
  return operation.effect.damageType === "piercing" &&
    operation.effect.amount !== undefined
    ? { amount: operation.effect.amount }
    : null;
}

function admitAfterHitSaveGatedConditionMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "afterHitSaveGatedCondition",
  AfterHitSaveGatedConditionMechanicsFacts,
  AfterHitSaveGatedConditionInvocation,
  AfterHitSaveGatedConditionAdmissionIssue
> {
  const candidate = afterHitSaveGatedConditionCandidate(source);
  if (candidate === undefined) return { tag: "notRepresented" };
  const { mechanics, initialPhase, operation, operationIndex } = candidate;
  const issues: AfterHitSaveGatedConditionMechanicsIssue[] = [
    ...afterHitRequiredFactIssues(
      mechanics.level === 1,
      "level",
      spellMechanicsHeaderPath("level"),
    ),
    ...afterHitRequiredFactIssues(
      mechanics.range.kind === "self",
      "range",
      spellMechanicsHeaderPath("range"),
    ),
    ...oneMinuteConcentrationAfterHitIssues(mechanics.duration, "duration"),
  ];
  const attachmentIssue = afterHitSingleTargetAttachmentIssue(
    mechanics.attachment,
    "attachment",
    spellOngoingAttachmentPath(),
  );
  if (attachmentIssue !== undefined) issues.push(attachmentIssue);
  const failedEffects =
    initialPhase.onFail.kind === "composite"
      ? initialPhase.onFail.effects
      : [initialPhase.onFail];
  const restrainedEffect = failedEffects.find(
    (effect) =>
      effect.kind === "apply_condition" && effect.condition === "restrained",
  );
  const escapeAction = failedEffects.find(
    (effect) => effect.kind === "target_effect_escape_action",
  );
  const saveGateSupported = afterHitSaveGateSupported(
    initialPhase,
    restrainedEffect?.kind === "apply_condition",
  );
  issues.push(
    ...afterHitRequiredFactIssues(
      failedEffects.length <= 2,
      "initialPhase",
      spellOngoingInitialPhasePath(),
    ),
    ...afterHitRequiredFactIssues(
      saveGateSupported,
      "saveGate",
      spellOngoingInitialPhasePath(),
    ),
    ...afterHitRequiredFactIssues(
      afterHitEscapeActionSupported(escapeAction),
      "escape",
      spellOngoingInitialPhasePath(),
    ),
  );
  issues.push(
    ...afterHitSingleOperationCountIssues(
      mechanics.operations.length,
      operationIndex,
      "operationCount",
    ),
    ...afterHitOperationTimingIssues({
      actualTrigger: operation.trigger.kind,
      expectedTrigger: "on_attached_turn_start",
      operationIndex,
      triggerFailedFact: "operationTrigger",
      orderFailedFact: "operationOrder",
    }),
  );
  const operationEffectProjection = afterHitPiercingDamageProjection(operation);
  issues.push(
    ...afterHitRequiredFactIssues(
      operationEffectProjection !== null,
      "operationEffect",
      spellOngoingOperationEffectPath(PositiveInteger(operationIndex + 1)),
    ),
  );
  const rejection = afterHitAdmissionRejection(
    "afterHitSaveGatedCondition",
    issues,
  );
  if (rejection !== undefined) return rejection;
  if (!saveGateSupported || operationEffectProjection === null) {
    return {
      tag: "unsupported",
      issues: [
        afterHitAdmissionIssue(
          "afterHitSaveGatedCondition",
          afterHitMechanicsIssue(
            "initialPhase",
            spellOngoingInitialPhasePath(),
          ),
        ),
      ],
    };
  }
  const facts: AfterHitSaveGatedConditionMechanicsFacts = {
    ...source.spellDefinitionRuleFacts,
    level: 1,
    trigger: candidate.trigger,
    ability: "str",
    dc: { kind: "caster_spell_save_dc" },
    condition: "restrained",
    turnStartDamageAmount: operationEffectProjection.amount,
    turnStartDamageType: "piercing",
  };
  const operationOrdinal = PositiveInteger(operationIndex + 1);
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: "afterHitSaveGatedCondition",
      facts,
      evidence: afterHitSaveGatedConditionMechanicsEvidence(
        mechanics,
        operationOrdinal,
      ),
      admit: (spell, ctx) => admitAfterHitSaveGatedCondition(spell, ctx, facts),
    },
  };
}

function discoverAfterHitSaveGatedConditionCastAct(): readonly AvailableBattleAct[] {
  return [];
}

const AfterHitSaveGatedConditionInvocationSchema =
  spellProcedureExecutionSchema(
    Schema.Struct({
      access: LeveledSpellAccessSchema,
      resource: LeveledSpellInvocationResourceSchema,
      procedure: Schema.Literal("afterHitSaveGatedCondition"),
      trigger: AttackOutcomeTriggerExecutionSchema,
      spellRuleFacts: SpellRuleExecutionFactsSchema,
      actionCost: Schema.Literal("bonusAction"),
      ability: AbilitySchema,
      dc: DcSourceSchema,
      targeting: Schema.Struct({ kind: Schema.Literal("singleCombatant") }),
      effect: Schema.Struct({
        kind: Schema.Literal("fixed"),
        condition: Schema.Literals(ALL_CONDITIONS),
        expiresAt: Schema.Struct({
          kind: Schema.Literal("concentration"),
          durationTicks: ElapsedTimeTicksSchema,
        }),
        escape: Schema.Struct({
          kind: Schema.Literal("abilityCheck"),
          ability: Schema.Literal("str"),
          skill: Schema.Literal("athletics"),
          allowedActor: Schema.Literal("targetOrCreatureWithinReach"),
          successEnds: Schema.Literal("spell"),
        }),
        turnStartDamage: Schema.Struct({
          expr: DiceExprSchema,
          damageType: DamageTypeSchema,
        }),
        repeatSave: Schema.Null,
      }),
    }),
  );
export const afterHitSaveGatedConditionProfile = {
  procedure: "afterHitSaveGatedCondition",
  executionSchema: AfterHitSaveGatedConditionInvocationSchema,
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "required",
  }),
  admitMechanics: admitAfterHitSaveGatedConditionMechanics,
  discoverCastAct: discoverAfterHitSaveGatedConditionCastAct,
  resolve: castAfterHitSaveGatedCondition,
} satisfies SpellProcedureDeclaration<
  "afterHitSaveGatedCondition",
  AfterHitSaveGatedConditionInvocation
>;
