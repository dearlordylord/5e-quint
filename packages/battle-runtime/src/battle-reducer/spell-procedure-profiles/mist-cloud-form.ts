// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MIST_CLOUD_FORM
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-mist-cloud-form
//
// SRD 5.2.1, spells.md, "Gaseous Form": "A willing creature you touch
// shape-shifts, along with everything it's wearing and carrying, into a misty
// cloud for the duration. The spell ends on the target if it drops to 0 Hit
// Points or if it takes a Magic action to end the spell on itself."
//
// This profile owns the cast. `mist-cloud-form.ts` owns what the misty creature
// can't do, `mist-cloud-form-end.ts` the ways back, and
// `movement-speed-facts.ts` how it moves (ASSUMPTIONS A174).

import { optionalProperty } from "../../optional-property.ts";
import { movementFeet } from "@dnd/shared/types";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellMechanicsRootPath,
  spellOngoingAttachmentPath,
  spellOngoingInitialPhasePath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import { Schema } from "effect";

import { ConcentrationBattleActiveEffectExpirationSchema } from "../../active-effect/codecs.ts";
import { BattleEffectOccurrenceTemplateSchemaFields } from "../../active-effect/template-codec.ts";
import type {
  BattleState,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import { CombatantId } from "../../identity.ts";
import type { MistCloudFormEffectTemplates } from "../../procedure-execution/spell-execution-vocabulary.ts";
import { mapReadonlyNonEmptyArray } from "../../readonly-non-empty-array.ts";
import {
  activeEffectSourceRefsMatch,
  replaceAllocatedTargetSpellActiveEffects,
} from "../active-effect-replacement.ts";
import { ATTACK_TARGET_HOLE_ID } from "../battle-runtime-protocol.ts";
import {
  AbilitySchema,
  BattleConditionSchema,
  DamageTypeSchema,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
} from "../codec-building-blocks.ts";
import { breakBattleConcentration } from "../damage-apply.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { castEffectiveSpellLevel } from "../metamagic-support.ts";
import { spellSelectionResolution } from "../needs-holes-result.ts";
import { invalidResult } from "../result-helpers.ts";
import { combatantShapeShiftingSuppressed } from "../shape-shifting.ts";
import { resolveSpellActiveEffectCast } from "../spell-active-effect-resolution.ts";
import { actionSpellCastCandidatesForTargetHole } from "../spell-cast-candidate.ts";
import { targetListSpellUsesTargetListHole } from "../spells-discovery.ts";
import { spellTargetListSelection } from "../spells-resolve-target-selection.ts";
import {
  spellTargetHole,
  spellTargetListHole,
  spellTargetListHoleId,
} from "../spells-targeting.ts";
import {
  saveGatedConditionTargetingFromFacts,
  saveGateTargetCountFactsFromSelection,
  type SaveGateTargetCountFacts,
} from "./_save-gate-helpers.ts";
import {
  leveledSpellInvocationOptions,
  spellAdmissionActionCost,
  spellProcedureExecutionSchema,
  SpellRuleExecutionFactsSchema,
  type AdmittedSpellFacts,
  type SpellProcedureDeclaration,
  type SpellProcedureProfileResolveInput,
} from "./profile.ts";
import {
  admitSpellTargetAttachment,
  isSpellCanonicalDurationValue,
  spellConsumedMaterialEvidencePaths,
  spellDurationChildCoordinates,
  spellDurationChildPath,
  spellDurationTicksFromCanonicalValue,
  spellOngoingOperationOccurrences,
  spellOngoingOperationUnsupportedFacts,
  spellProcedureNonEmpty,
  spellTouchRangeFeet,
  type SpellMechanicsAdmissionSource,
  type SpellOngoingMechanics,
  type SpellOngoingOperationOccurrence,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";

const PROCEDURE = "mistCloudForm";
type Invocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: typeof PROCEDURE }
>;
type Issue = SpellProcedureAdmissionIssue<typeof PROCEDURE>;
type TransformTarget = Extract<
  SpellOngoingMechanics["operations"][number]["effect"],
  { readonly kind: "transform_target" }
>;
type MistCloud = Extract<
  TransformTarget["newForm"],
  { readonly kind: "spell_effect_mist_cloud" }
>;

function issue(
  failedFact: string,
  mechanicsPath: Issue["mechanicsPath"],
): Issue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: PROCEDURE,
    failedFact,
    mechanicsPath,
    message: `Unsupported mist cloud form mechanics fact: ${failedFact}.`,
  };
}

type MistCloudOperation = SpellOngoingOperationOccurrence & {
  readonly mistCloud: MistCloud;
  readonly revertTriggers: TransformTarget["revertTriggers"];
};

/** The operation that turns the spell's targets into misty clouds, if any. */
function mistCloudOperation(
  mechanics: SpellOngoingMechanics,
): MistCloudOperation | undefined {
  return spellOngoingOperationOccurrences(mechanics).flatMap(
    ({ operation, ordinal }): readonly MistCloudOperation[] =>
      operation.effect.kind === "transform_target" &&
      operation.effect.newForm.kind === "spell_effect_mist_cloud"
        ? [
            {
              operation,
              ordinal,
              mistCloud: operation.effect.newForm,
              revertTriggers: operation.effect.revertTriggers,
            },
          ]
        : [],
  )[0];
}

/** The three ways back that the runtime owns, and no others. */
function revertsAsTheRuntimeDoes(
  triggers: TransformTarget["revertTriggers"],
): boolean {
  const reverts: readonly ((
    trigger: TransformTarget["revertTriggers"][number],
  ) => boolean)[] = [
    ({ kind }) => kind === "zero_hp",
    ({ kind }) => kind === "spell_ends",
    (trigger) =>
      trigger.kind === "dismissed_by_target" &&
      trigger.action === "magic_action",
  ];
  return (
    triggers.length === reverts.length &&
    reverts.every((reverted) => triggers.some(reverted))
  );
}

function operationIssues(
  mechanics: SpellOngoingMechanics,
  { operation, ordinal, revertTriggers }: MistCloudOperation,
): readonly Issue[] {
  return [
    ...(operation.trigger.kind === "passive" &&
    spellOngoingOperationUnsupportedFacts(operation).length === 0
      ? []
      : [issue("passiveOperation", spellOngoingOperationPath(ordinal))]),
    ...(revertsAsTheRuntimeDoes(revertTriggers)
      ? []
      : [issue("revertTriggers", spellOngoingOperationEffectPath(ordinal))]),
    ...spellOngoingOperationOccurrences(mechanics)
      .filter((other) => other.ordinal !== ordinal)
      .map((other) =>
        issue("operation", spellOngoingOperationPath(other.ordinal)),
      ),
  ];
}

function headerIssues(mechanics: SpellOngoingMechanics): readonly Issue[] {
  return [
    ...(mechanics.castingTime.kind === "action"
      ? []
      : [issue("castingTime", spellMechanicsHeaderPath("castingTime"))]),
    ...(mechanics.range.kind === "touch"
      ? []
      : [issue("range", spellMechanicsHeaderPath("range"))]),
    ...(mechanics.initialPhase === undefined
      ? []
      : [issue("initialPhase", spellOngoingInitialPhasePath())]),
    ...(mechanics.authoredConditionalMechanics === undefined
      ? []
      : [issue("authoredConditionalMechanics", spellMechanicsRootPath())]),
    ...spellDurationChildCoordinates(mechanics.duration).map((child) =>
      issue("durationModifier", spellDurationChildPath(child)),
    ),
  ];
}

function willingTargetCount(
  attachment: SpellOngoingMechanics["attachment"],
  level: number,
): SaveGateTargetCountFacts | undefined {
  const result = admitSpellTargetAttachment(attachment, [
    "mode",
    "count",
    "targetKinds",
    "disposition",
  ]);
  if (result.tag !== "admitted") return undefined;
  const { selection } = result.attachment.value;
  return "disposition" in selection &&
    selection.disposition === "willing" &&
    selection.targetKinds?.length === 1 &&
    selection.targetKinds[0] === "creature"
    ? (saveGateTargetCountFactsFromSelection(selection, level) ?? undefined)
    : undefined;
}

function concentrationDurationTicks(
  duration: SpellOngoingMechanics["duration"],
) {
  return duration.kind === "concentration" &&
    isSpellCanonicalDurationValue(duration.upTo)
    ? spellDurationTicksFromCanonicalValue(duration.upTo)
    : undefined;
}

type Facts = SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"] & {
  readonly durationTicks: ReturnType<
    typeof spellDurationTicksFromCanonicalValue
  >;
  readonly mistCloud: MistCloud;
  readonly targetCount: SaveGateTargetCountFacts;
};

function admitMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  typeof PROCEDURE,
  Facts,
  Invocation,
  Issue
> {
  const { mechanics } = source;
  if (mechanics.family !== "ongoing_effect") return { tag: "notRepresented" };
  const mist = mistCloudOperation(mechanics);
  if (mist === undefined) return { tag: "notRepresented" };

  const validationIssues = [
    ...headerIssues(mechanics),
    ...operationIssues(mechanics, mist),
  ];
  const durationTicks = concentrationDurationTicks(mechanics.duration);
  if (durationTicks === undefined) {
    return {
      tag: "unsupported",
      issues: [
        issue("duration", spellDurationValuePath()),
        ...validationIssues,
      ],
    };
  }
  const targetCount = willingTargetCount(mechanics.attachment, mechanics.level);
  if (targetCount === undefined) {
    return {
      tag: "unsupported",
      issues: [
        issue("attachment", spellOngoingAttachmentPath()),
        ...validationIssues,
      ],
    };
  }
  const unsupported = spellProcedureNonEmpty(validationIssues);
  if (unsupported !== undefined)
    return { tag: "unsupported", issues: unsupported };

  const facts = {
    ...source.spellDefinitionRuleFacts,
    durationTicks,
    mistCloud: mist.mistCloud,
    targetCount,
  };
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: PROCEDURE,
      facts,
      evidence: {
        consumed: [
          spellMechanicsHeaderPath("family"),
          spellMechanicsHeaderPath("level"),
          spellMechanicsHeaderPath("school"),
          spellMechanicsHeaderPath("castingTime"),
          spellMechanicsHeaderPath("range"),
          spellMechanicsHeaderPath("components"),
          spellMechanicsHeaderPath("duration"),
          spellDurationValuePath(),
          spellOngoingAttachmentPath(),
          spellOngoingOperationPath(mist.ordinal),
          spellOngoingOperationEffectPath(mist.ordinal),
          ...spellConsumedMaterialEvidencePaths(mechanics.components),
        ],
        unowned: [],
      },
      admit: (spell, ctx) =>
        leveledSpellInvocationOptions(spell, ctx).flatMap(
          (slot): readonly Invocation[] =>
            Number(slot.spellLevel) < facts.level
              ? []
              : [
                  {
                    ...slot.facts,
                    procedure: PROCEDURE,
                    actionCost: spellAdmissionActionCost(ctx, "magicAction"),
                    targeting: {
                      ...saveGatedConditionTargetingFromFacts(
                        { kind: "targetList", count: facts.targetCount },
                        slot.spellLevel,
                      ),
                      requiredTargetDisposition: "willing",
                    },
                    rangeFeet: spellTouchRangeFeet(),
                    activeEffects: effectTemplates(
                      facts.mistCloud,
                      ctx.actor.combatantId,
                      facts.durationTicks,
                    ),
                  },
                ],
        ),
    },
  };
}

function effectTemplates(
  { movement, passive }: MistCloud,
  casterId: CombatantId,
  durationTicks: Facts["durationTicks"],
): MistCloudFormEffectTemplates {
  const source = {
    sourceCombatantId: casterId,
    expiresAt: {
      kind: "concentration" as const,
      combatantId: casterId,
      durationTicks,
    },
  };
  return {
    form: { ...source, kind: "mistCloudForm" },
    flySpeed: {
      ...source,
      kind: "specialSpeedGrant",
      speedKind: movement.speedKind,
      speed: { kind: "fixed", speedFeet: movementFeet(movement.feet) },
      hover: movement.hover,
    },
    damageResistances: mapReadonlyNonEmptyArray(
      passive.damageResistances,
      (damageType) => ({ ...source, kind: "damageResistance", damageType }),
    ),
    conditionImmunities: mapReadonlyNonEmptyArray(
      passive.conditionImmunities,
      (condition) => ({ ...source, kind: "conditionImmunity", condition }),
    ),
    savingThrowAdvantages: mapReadonlyNonEmptyArray(
      passive.savingThrowAdvantage,
      (ability) => ({
        ...source,
        kind: "savingThrowRollMode",
        ability,
        mode: "advantage",
      }),
    ),
  };
}

function resolve(input: SpellProcedureProfileResolveInput<Invocation>) {
  const { state, subject, fills } = input.input;
  const { actorId, invocation, fillSet } = input;
  if (
    !fillsBelongToSpellCastHoles(fills, [
      ATTACK_TARGET_HOLE_ID,
      spellTargetListHoleId(invocation),
    ])
  )
    return invalidResult(
      state,
      "invalidFill",
      "Mist cloud form spells use target fills only.",
    );
  const selection = spellSelectionResolution(
    state,
    subject,
    spellTargetListSelection({
      state,
      actorId,
      invocation,
      fillSet,
      singleTargetListMessage:
        "Single-target mist cloud form spells require one target choice.",
      invalidSingleTargetMessage:
        "A mist cloud form spell's target must be a willing creature within reach of a touch.",
      multiTargetChoiceMessage:
        "Multi-target mist cloud form spells require a target list.",
    }),
  );
  if (selection.tag === "resolution") return selection.result;

  const { targetIds } = selection.selection;
  // The caster's own Moonbeam ends as the cast starts, so it keeps nobody from
  // shape-shifting.
  const afterPriorConcentration = breakBattleConcentration(state, actorId);
  if (
    targetIds.some((targetId) =>
      combatantShapeShiftingSuppressed(afterPriorConcentration, targetId),
    )
  )
    return invalidResult(
      state,
      "invalidFill",
      "A creature that can't shape-shift can't take a misty form.",
    );
  return resolveSpellActiveEffectCast({
    resolution: input,
    targetIds,
    castingResource: { kind: "magicAction" },
    ...optionalProperty("metamagicApplications", input.metamagicApplications),
    applyEffect: (resourced) =>
      targetIds.reduce(
        (next, targetId) => withActiveEffects(next, input, targetId),
        resourced,
      ),
  });
}

function withActiveEffects(
  state: BattleState,
  {
    actorId,
    invocation,
    metamagicApplications,
  }: Pick<
    SpellProcedureProfileResolveInput<Invocation>,
    "actorId" | "invocation" | "metamagicApplications"
  >,
  targetId: CombatantId,
): BattleState {
  const { sourceProcedureRef, activeEffects } = invocation;
  const source = { sourceProcedureRef, sourceCombatantId: actorId };
  return replaceAllocatedTargetSpellActiveEffects(
    state,
    targetId,
    (effect) =>
      "sourceProcedureRef" in effect &&
      activeEffectSourceRefsMatch(effect, sourceProcedureRef, actorId),
    [
      {
        ...activeEffects.form,
        ...source,
        sourceSpellLevel: castEffectiveSpellLevel(
          invocation,
          metamagicApplications,
        ),
      },
      { ...activeEffects.flySpeed, ...source },
      ...activeEffects.damageResistances.map((effect) => ({
        ...effect,
        ...source,
      })),
      ...activeEffects.conditionImmunities.map((effect) => ({
        ...effect,
        ...source,
      })),
      ...activeEffects.savingThrowAdvantages.map((effect) => ({
        ...effect,
        ...source,
      })),
    ],
  );
}

const ActiveEffectSourceSchemaFields = {
  ...BattleEffectOccurrenceTemplateSchemaFields,
  sourceCombatantId: CombatantId,
  expiresAt: ConcentrationBattleActiveEffectExpirationSchema,
};

export const mistCloudFormProfile: SpellProcedureDeclaration<
  typeof PROCEDURE,
  Invocation,
  AdmittedSpellFacts<typeof admitMechanics>
> = {
  procedure: PROCEDURE,
  executionSchema: spellProcedureExecutionSchema(
    Schema.Struct({
      access: LeveledSpellAccessSchema,
      resource: LeveledSpellInvocationResourceSchema,
      procedure: Schema.Literal(PROCEDURE),
      spellRuleFacts: SpellRuleExecutionFactsSchema,
      actionCost: Schema.Literals(["magicAction", "bonusAction"]),
      targeting: Schema.Struct({
        kind: Schema.Literal("targetList"),
        minTargets: Schema.Literal(1),
        maxTargets: Schema.Finite,
        requiredTargetDisposition: Schema.Literal("willing"),
      }),
      activeEffects: Schema.Struct({
        form: Schema.Struct({
          ...ActiveEffectSourceSchemaFields,
          kind: Schema.Literal("mistCloudForm"),
        }),
        flySpeed: Schema.Struct({
          ...ActiveEffectSourceSchemaFields,
          kind: Schema.Literal("specialSpeedGrant"),
          speedKind: Schema.Literal("fly"),
          speed: Schema.Struct({
            kind: Schema.Literal("fixed"),
            speedFeet: MovementFeet,
          }),
          hover: Schema.Literal(true),
        }),
        damageResistances: Schema.NonEmptyArray(
          Schema.Struct({
            ...ActiveEffectSourceSchemaFields,
            kind: Schema.Literal("damageResistance"),
            damageType: DamageTypeSchema,
          }),
        ),
        conditionImmunities: Schema.NonEmptyArray(
          Schema.Struct({
            ...ActiveEffectSourceSchemaFields,
            kind: Schema.Literal("conditionImmunity"),
            condition: BattleConditionSchema,
          }),
        ),
        savingThrowAdvantages: Schema.NonEmptyArray(
          Schema.Struct({
            ...ActiveEffectSourceSchemaFields,
            kind: Schema.Literal("savingThrowRollMode"),
            ability: AbilitySchema,
            mode: Schema.Literal("advantage"),
          }),
        ),
      }),
      rangeFeet: MovementFeet,
    }),
  ),
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "unused",
  }),
  admitMechanics,
  discoverCastAct: (state, actorId, invocation) =>
    actionSpellCastCandidatesForTargetHole(
      actorId,
      invocation.sourceProcedureRef,
      targetListSpellUsesTargetListHole(invocation)
        ? spellTargetListHole(state, actorId, invocation)
        : spellTargetHole(state, actorId, invocation),
    ),
  resolve,
};
