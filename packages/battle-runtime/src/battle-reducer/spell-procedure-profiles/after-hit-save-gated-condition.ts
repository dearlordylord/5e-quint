import type { AttackOutcomeTrigger } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import { AttackOutcomeTriggerExecutionSchema } from "../attack-outcome-codecs.ts";
import { leveledSpellInvocationOptions } from "./profile.ts";
import { spellAdmissionActionCost } from "./profile.ts";

import { optionalProperty } from "../../optional-property.ts";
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
// What stays in shared infrastructure:
//   - The attack-hit interrupt checkpoint and eligibility orchestration stay in
//     dispatcher.ts until the after-hit rider family migrates together.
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
import type { BattleInterruptTrigger } from "../../battle-interrupt-triggers.ts";
import {
  type AvailableBattleAct,
  type BattleCreatureState,
  type BattleFill,
  type BattleResolutionInputForSubject,
  type BattleResolutionResult,
  type BattleSpellSavingThrowOutcomeValue,
} from "../../battle-state-execution.ts";
import { snapshotBattle } from "../dispatcher.ts";
import type { BattleSubject } from "../../battle-subjects.ts";
import { type CombatantId } from "../../identity.ts";
import { afterHitSaveGatedConditionSavingThrowOutcomeHole } from "../after-hit-save-gated-condition-hole.ts";
import {
  maybeOpenInterruptWindow,
  maybeOpenPostCastReadySpellCastWindow,
  maybeOpenSpellCastInterruptWindowWithTriggeredSpellChoices,
} from "../interrupt-execution.ts";
import { spellReplayContinuation } from "../spell-reaction-continuation.ts";

import { needsHolesResult } from "../needs-holes-result.ts";
import { invalidResult } from "../result-helpers.ts";
import { spellCastInterruptFrame } from "../spell-cast-interrupt-frame.ts";
import {
  applyFailedSaveSpellConditionEffects,
  selectFailedSaveConditionEffect,
} from "../spells-active-effects.ts";
import { spellFillSet, type SpellFillSet } from "../spells-resolve-fill-set.ts";
import { spendSpellCastResources } from "../spells-resolve-resources.ts";
import { spellActTurnResourceAvailable } from "../spell-turn-resources.ts";
import type {
  SpellAdmissionContext,
  SpellProcedureDeclaration,
  SpellProcedureProfileResolveInput,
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
type AttackHitBonusActionSpellCommandSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "castAttackHitBonusActionSpell";
  }
>;
type AfterHitSaveGatedConditionBattleResolutionInput =
  BattleResolutionInputForSubject<AttackHitBonusActionSpellCommandSubject> & {
    readonly target: BattleCreatureState;
    readonly handledInterruptTrigger?: BattleInterruptTrigger;
  };
type AfterHitSaveGatedConditionFillSet = Extract<
  SpellFillSet,
  { readonly tag: "ok" }
>;
type AfterHitSaveGatedConditionResolveInput =
  SpellProcedureProfileResolveInput<AfterHitSaveGatedConditionInvocation>;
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
            expiresAt: "concentration",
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

function afterHitSaveFailedReactionWindow(
  input: AfterHitSaveGatedConditionResolveInput,
  savingThrowSucceeded: boolean,
): BattleResolutionResult | null {
  if (savingThrowSucceeded) return null;
  return maybeOpenInterruptWindow(
    input.input.state,
    {
      trigger: "saveFailed",
      targetId: input.input.target.combatantId,
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      continuation: spellReplayContinuation(input.input),
    },
    input.input.handledInterruptTrigger,
  );
}

function completeAfterHitSaveGatedCondition(
  input: AfterHitSaveGatedConditionResolveInput,
  failedTargets: readonly CombatantId[],
): BattleResolutionResult {
  const resourced = spendSpellCastResources({
    state: input.input.state,
    actorId: input.input.subject.casterId,
    invocation: input.invocation,
    errorState: input.input.state,
    startConcentration: failedTargets.length > 0,
  });
  if (resourced.tag === "invalid") return resourced;
  const selectedEffect = selectFailedSaveConditionEffect(
    input.invocation.effect,
    null,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (selectedEffect.tag !== "selected") {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Readied save-gate condition spell requires a fixed failed-save condition effect.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const effected = applyFailedSaveSpellConditionEffects(
    resourced.state,
    input.input.subject.casterId,
    failedTargets,
    input.invocation,
    selectedEffect.effect,
  );
  const reactionWindow = maybeOpenPostCastReadySpellCastWindow({
    state: effected,
    subject: input.input.subject,
    casterId: input.input.subject.casterId,
    sourceProcedureRef: input.invocation.sourceProcedureRef,
    spellProcedure: input.invocation.procedure,
    targetIds: [input.input.target.combatantId],
    ...optionalProperty(
      "handledInterruptTrigger",
      input.input.handledInterruptTrigger,
    ),
  });
  if (reactionWindow !== null) return reactionWindow;
  return {
    tag: "resolved",
    state: effected,
    snapshot: snapshotBattle(effected),
  };
}

function resolveAfterHitSaveGatedCondition(
  input: AfterHitSaveGatedConditionResolveInput,
): BattleResolutionResult {
  const fillValidation = afterHitSaveGatedConditionFillSet(
    input.input,
    input.invocation,
    input.input.target,
    input.fillSet,
  );
  if (fillValidation.tag === "invalid") {
    return fillValidation.result;
  }
  if (
    !spellActTurnResourceAvailable(
      input.input.state.currentTurnResources,
      input.input.subject.casterId,
      input.invocation,
    )
  ) {
    return invalidResult(
      input.input.state,
      "staleSubject",
      "Attack-hit Bonus Action spell is no longer available for this turn.",
    );
  }

  const spellCastFrame = spellCastInterruptFrame({
    casterId: input.input.subject.casterId,
    invocation: input.invocation,
    targetIds: [input.input.target.combatantId],
    reactionSpellTargetFacts: fillValidation.fillSet.reactionSpellTargetFacts,
    castingResource: { kind: "bonusAction" },
    continuation: spellReplayContinuation(input.input),
  });
  const spellCastReactionWindow =
    maybeOpenSpellCastInterruptWindowWithTriggeredSpellChoices(
      input.input.state,
      spellCastFrame,
      input.input.handledInterruptTrigger,
    );
  if (spellCastReactionWindow !== null) {
    return spellCastReactionWindow;
  }

  const savingThrowHole = afterHitSaveGatedConditionSavingThrowOutcomeHole(
    input.input.state,
    input.input.subject.casterId,
    input.input.target,
    input.invocation,
  );
  if (fillValidation.fillSet.savingThrowOutcomes === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      savingThrowHole,
    ]);
  }

  const savingThrowSucceeded =
    fillValidation.fillSet.savingThrowOutcomes.outcomes[0]!.succeeded;
  const saveFailedReactionWindow = afterHitSaveFailedReactionWindow(
    input,
    savingThrowSucceeded,
  );
  if (saveFailedReactionWindow !== null) return saveFailedReactionWindow;
  const failedTargets = savingThrowSucceeded
    ? []
    : [input.input.target.combatantId];
  return completeAfterHitSaveGatedCondition(input, failedTargets);
}

function afterHitFillSetHasTargetOrRollFills(
  fillSet: AfterHitSaveGatedConditionFillSet,
): boolean {
  return (
    fillSet.targetId !== undefined ||
    fillSet.targetList !== undefined ||
    fillSet.targetAllocation !== undefined ||
    fillSet.attackRoll !== undefined ||
    fillSet.damageRoll !== undefined ||
    fillSet.attackBurstDamageRoll !== undefined ||
    fillSet.healingRoll !== undefined
  );
}

function afterHitFillSetHasLifecycleFills(
  fillSet: AfterHitSaveGatedConditionFillSet,
): boolean {
  return (
    fillSet.concentrationSavingThrows.length > 0 ||
    fillSet.damageDispositions.length > 0 ||
    fillSet.spellDamageReductionRolls.length > 0
  );
}

function afterHitSaveGatedConditionFillSet(
  input: AfterHitSaveGatedConditionBattleResolutionInput,
  invocation: AfterHitSaveGatedConditionResolveInput["invocation"],
  target: BattleCreatureState,
  fills: readonly BattleFill[],
):
  | {
      readonly tag: "ok";
      readonly fillSet: AfterHitSaveGatedConditionFillSet;
    }
  | {
      readonly tag: "invalid";
      readonly result: Extract<
        BattleResolutionResult,
        { readonly tag: "invalid" }
      >;
    } {
  const fillSet = spellFillSet(
    fills,
    invocation,
    input.subject.procedureRef,
    input.subject.actorId,
    input.state,
  );
  /* v8 ignore start -- @preserve -- Malformed fill set: the discovered after-hit spell subject forwards only fills for its own typed holes, so generic spell-fill parser rejection is defensive. */
  if (fillSet.tag === "invalid") {
    return {
      tag: "invalid",
      result: invalidResult(input.state, "invalidFill", fillSet.message),
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed fill set: this procedure discovers only a single Saving Throw outcome hole; targeting, attack, damage, healing, and lifecycle fills contradict that contract. */
  if (
    afterHitFillSetHasTargetOrRollFills(fillSet) ||
    afterHitFillSetHasLifecycleFills(fillSet)
  ) {
    return {
      tag: "invalid",
      result: invalidResult(
        input.state,
        "invalidFill",
        "Attack-hit save-gated condition spells only use Saving Throw outcome fills.",
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  if (fillSet.savingThrowOutcomes === undefined) {
    return { tag: "ok", fillSet };
  }
  const validation = validateAfterHitSaveGatedConditionSavingThrowOutcome(
    fillSet.savingThrowOutcomes,
    target.combatantId,
  );
  /* v8 ignore start -- @preserve -- Malformed saving-throw witness: discovery fixes the triggering hit target and does not request area facts; the admitted outcome path remains measured. */
  return validation === null
    ? { tag: "ok", fillSet }
    : {
        tag: "invalid",
        result: invalidResult(input.state, "invalidFill", validation),
      };
  /* v8 ignore stop -- @preserve */
}

/* v8 ignore start -- @preserve -- Malformed saving-throw validator: the after-hit hole adapter fixes single-target cardinality, identity, and absence of area facts before resolution. */
function validateAfterHitSaveGatedConditionSavingThrowOutcome(
  value: BattleSpellSavingThrowOutcomeValue,
  targetId: CombatantId,
): string | null {
  if ("area" in value) {
    return "Single-target save-gate spell outcomes must not include area facts.";
  }
  return value.outcomes.length === 1 && value.outcomes[0]?.targetId === targetId
    ? null
    : "Single-target save-gate spell Saving Throw outcome must match the triggering hit target.";
}
/* v8 ignore stop -- @preserve */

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
        expiresAt: Schema.Literal("concentration"),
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
  resolve: resolveAfterHitSaveGatedCondition,
} satisfies SpellProcedureDeclaration<
  "afterHitSaveGatedCondition",
  AfterHitSaveGatedConditionInvocation
>;
